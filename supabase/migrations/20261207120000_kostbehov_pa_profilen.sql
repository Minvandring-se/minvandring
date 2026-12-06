-- Kostbehov på profilen: fylls i och godkänns en gång och följer med in i varje tur. Turens egen rad i kostbehov går
-- före, och man kan dölja profilens i en tur. Andra läser dem bara genom kostbehov_i_tur, aldrig direkt.

-- ─── Tabellerna ──────────────────────────────────────────────────────────────
-- Uppgifter om hälsa, som bygger på personens samtycke. Att ta bort raden är att återkalla samtycket.
create table public.profilkostbehov (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  vegetarisk boolean not null default false,
  vegansk boolean not null default false,
  utan public.tal_inte_lista not null default '{}',
  -- Sätts av databasen vid varje ändring (skydda_profilkostbehov).
  samtycke_tid timestamptz not null default now()
);

-- En rad per deltagare som har dolt profilens kostbehov i en tur. Försvinner med deltagaren.
create table public.profilkost_dold (
  deltagare_id uuid primary key references public.deltagare (id) on delete cascade
);

revoke all on public.profilkostbehov, public.profilkost_dold from public, anon, authenticated;
grant select, insert, update, delete on public.profilkostbehov to authenticated;
grant select, insert, delete on public.profilkost_dold to authenticated;
alter table public.profilkostbehov enable row level security;
alter table public.profilkost_dold enable row level security;

create policy "egna kostbehov på profilen" on public.profilkostbehov for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "döljer bara sina egna" on public.profilkost_dold for all to authenticated
  using (exists (select 1 from public.deltagare d where d.id = deltagare_id and d.user_id = (select auth.uid())))
  with check (exists (select 1 from public.deltagare d where d.id = deltagare_id and d.user_id = (select auth.uid())));

-- Raden går inte att flytta till någon annan, och tiden för samtycket sätts av databasen.
create function public.skydda_profilkostbehov() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.user_id <> old.user_id then
    raise exception 'Kostbehov går inte att flytta';
  end if;
  new.samtycke_tid := now();
  return new;
end;
$$;
revoke execute on function public.skydda_profilkostbehov() from public, anon, authenticated;

create trigger skydda_profilkostbehov before insert or update on public.profilkostbehov
  for each row execute function public.skydda_profilkostbehov();

-- ─── Tillagd av någon annan ──────────────────────────────────────────────────
-- Den som läggs till i en tur av någon annan (lagg_till_vanner) har inte själv valt turen. Profilens kostbehov är då
-- dolda i turen tills personen själv väljer Visa från profilen, så att ingen kan läsa en väns kostbehov genom att
-- lägga till hen i en tur. Den som går med själv (ga_med, också när hen tar över en person utan konto) visar dem direkt.
create function public.dolj_profilkost_tillagd() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null and new.user_id is distinct from auth.uid() then
    insert into public.profilkost_dold (deltagare_id) values (new.id) on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.dolj_profilkost_tillagd() from public, anon, authenticated;

create trigger dolj_profilkost_tillagd after insert or update of user_id on public.deltagare
  for each row execute function public.dolj_profilkost_tillagd();

-- ─── Turens kostbehov ────────────────────────────────────────────────────────
-- Per deltagare: turens egen rad, annars profilens om den inte är dold i turen. Bara för medlemmar i turen, så att
-- profilens kostbehov bara syns för dem man delar en tur med.
create function public.kostbehov_i_tur(tur uuid)
returns table (deltagare_id uuid, vegetarisk boolean, vegansk boolean, utan text[], samtycke_tid timestamptz, fran_profil boolean)
language sql stable security definer set search_path = '' as $$
  select k.deltagare_id, k.vegetarisk, k.vegansk, k.utan::text[], k.samtycke_tid, false
  from public.kostbehov k
  join public.deltagare d on d.id = k.deltagare_id
  where d.tur_id = tur and public.ar_medlem(tur)
  union all
  select d.id, p.vegetarisk, p.vegansk, p.utan::text[], p.samtycke_tid, true
  from public.deltagare d
  join public.profilkostbehov p on p.user_id = d.user_id
  where d.tur_id = tur and d.typ = 'person' and public.ar_medlem(tur)
    and not exists (select 1 from public.kostbehov k where k.deltagare_id = d.id)
    and not exists (select 1 from public.profilkost_dold h where h.deltagare_id = d.id);
$$;

revoke all on function public.kostbehov_i_tur(uuid) from public, anon;
grant execute on function public.kostbehov_i_tur(uuid) to authenticated;
