-- Fellistan: fel som användarna råkar ut för, så att vi får veta om dem. Appen rapporterar med rapportera_fel, och en
-- gång om dagen mejlar Edge Function skicka-mejl det som är nytt till oss.
--
-- Listan säger aldrig vem felet gällde. Den har ingen användare, tur, text eller adressparameter, bara sorten, felkoden,
-- platsen i koden eller tabellen, sidan utan id, appens version och tiden. Samma fel samma dag är en rad med ett antal.
-- Raderna tas bort efter 30 dagar. Ingen når tabellen från appen. Vi läser den i Supabase (Table Editor) och i mejlet.

create table public.appfel (
  id bigint generated always as identity primary key,
  dag date not null default current_date,
  -- sida: sidan gick inte att visa. skript: ett annat fel i appen. databas: ett anrop till databasen nekades eller
  -- misslyckades. server: en Edge Function svarade med ett fel.
  typ text not null check (typ in ('sida', 'skript', 'databas', 'server')),
  kod text not null check (kod ~ '^[A-Za-z0-9_]{1,60}$'),
  plats text not null check (plats ~ '^[A-Za-z0-9_./: -]{1,120}$'),
  sida text not null check (sida ~ '^/[a-z:/-]{0,120}$'),
  version text not null check (version ~ '^[a-z0-9]{1,12}$'),
  antal integer not null default 1,
  -- Hur många av dem som redan har mejlats, så att nya samma dag kommer med nästa gång.
  mejlat integer not null default 0,
  forst timestamptz not null default now(),
  senast timestamptz not null default now(),
  unique (dag, typ, kod, plats, sida, version)
);

alter table public.appfel enable row level security;
-- Inga policyer och inga rättigheter: bara funktionerna nedan når tabellen.
revoke all on public.appfel from public, anon, authenticated;

-- ─── Rapportera ──────────────────────────────────────────────────────────────
-- Bara inloggade. Ett värde med fel form sparas inte. Högst 200 olika fel per dag och 10 000 av samma, så att ingen
-- kan fylla databasen. Svarar likadant oavsett, eftersom användaren inte ska märka något.
create function public.rapportera_fel(typ text, kod text, plats text, sida text, version text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    return;
  end if;
  update public.appfel f set antal = f.antal + 1, senast = now()
   where f.dag = current_date and f.typ = rapportera_fel.typ and f.kod = rapportera_fel.kod and f.plats = rapportera_fel.plats
     and f.sida = rapportera_fel.sida and f.version = rapportera_fel.version and f.antal < 10000;
  if found or (select count(*) from public.appfel f where f.dag = current_date) >= 200 then
    return;
  end if;
  insert into public.appfel (typ, kod, plats, sida, version)
  values (rapportera_fel.typ, rapportera_fel.kod, rapportera_fel.plats, rapportera_fel.sida, rapportera_fel.version)
  on conflict do nothing;
exception when check_violation or not_null_violation then
  return;
end;
$$;
revoke execute on function public.rapportera_fel(text, text, text, text, text) from public, anon;
grant execute on function public.rapportera_fel(text, text, text, text, text) to authenticated;

-- ─── Mejlet ──────────────────────────────────────────────────────────────────
-- Felen som inte har mejlats, vanligast först. nya är de som har kommit sedan förra mejlet. Bara service_role.
create function public.fellista()
returns table (id bigint, typ text, kod text, plats text, sida text, version text, antal integer, nya integer, senast timestamptz)
language sql stable security definer set search_path = '' as $$
  select f.id, f.typ, f.kod, f.plats, f.sida, f.version, f.antal, f.antal - f.mejlat, f.senast
    from public.appfel f where f.antal > f.mejlat
   order by f.antal - f.mejlat desc, f.id;
$$;

-- Markerar en rad som mejlad upp till antalet som stod i mejlet. Fel som kommer under tiden följer med nästa gång.
create function public.fellista_mejlad(rad bigint, till integer) returns void
language sql security definer set search_path = '' as $$
  update public.appfel set mejlat = greatest(mejlat, least(antal, till)) where id = rad;
$$;

revoke execute on function public.fellista() from public, anon, authenticated;
revoke execute on function public.fellista_mejlad(bigint, integer) from public, anon, authenticated;
grant execute on function public.fellista() to service_role;
grant execute on function public.fellista_mejlad(bigint, integer) to service_role;

-- Varje dag: tar bort rader äldre än 30 dagar och ber skicka-mejl att mejla listan när något är nytt. Adressen och
-- hemligheten är samma i Vault som för mejlen om notiser. Saknas de städas bara listan.
create function public.kor_fellista() returns void
language plpgsql security definer set search_path = '' as $$
declare
  adress text;
  hemlighet text;
begin
  delete from public.appfel where dag < current_date - 30;
  if not exists (select 1 from public.appfel where antal > mejlat) then
    return;
  end if;
  select decrypted_secret into adress from vault.decrypted_secrets where name = 'skicka_mejl_url';
  select decrypted_secret into hemlighet from vault.decrypted_secrets where name = 'cron_hemlighet';
  if adress is null or hemlighet is null then
    return;
  end if;
  perform net.http_post(
    url := adress,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || hemlighet),
    body := '{"fellista": true}'::jsonb
  );
end;
$$;
revoke execute on function public.kor_fellista() from public, anon, authenticated;

do $$
begin
  if to_regnamespace('cron') is not null then
    perform cron.schedule('fellista', '30 5 * * *', 'select public.kor_fellista()');
  end if;
end;
$$;
