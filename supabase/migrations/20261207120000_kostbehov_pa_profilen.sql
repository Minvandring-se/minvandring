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

-- En rad per deltagare vars profilkostbehov är dolda i en tur. Försvinner med deltagaren. orsak är 'eget' när personen
-- själv har valt att dölja dem, och 'tillagd' när någon annan lade till personen i turen (dolj_profilkost_tillagd).
-- Bara 'tillagd' tas bort automatiskt, när personen själv öppnar turen (visa_profilkost_i_tur).
create table public.profilkost_dold (
  deltagare_id uuid primary key references public.deltagare (id) on delete cascade,
  orsak text not null default 'eget' constraint profilkost_dold_orsak check (orsak in ('eget', 'tillagd'))
);

revoke all on public.profilkostbehov, public.profilkost_dold from public, anon, authenticated;
grant select, insert, update, delete on public.profilkostbehov to authenticated;
grant select, insert, delete on public.profilkost_dold to authenticated;
grant update (orsak) on public.profilkost_dold to authenticated;
alter table public.profilkostbehov enable row level security;
alter table public.profilkost_dold enable row level security;

create policy "egna kostbehov på profilen" on public.profilkostbehov for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Personen ser och tar bort sina egna rader. Själv sätter man bara 'eget', så att 'tillagd' alltid kommer från databasen.
create policy "ser sina egna dolda" on public.profilkost_dold for select to authenticated
  using (exists (select 1 from public.deltagare d where d.id = deltagare_id and d.user_id = (select auth.uid())));
create policy "visar sina egna" on public.profilkost_dold for delete to authenticated
  using (exists (select 1 from public.deltagare d where d.id = deltagare_id and d.user_id = (select auth.uid())));
create policy "döljer bara sina egna" on public.profilkost_dold for insert to authenticated
  with check (orsak = 'eget' and exists (select 1 from public.deltagare d where d.id = deltagare_id and d.user_id = (select auth.uid())));
create policy "döljer själv" on public.profilkost_dold for update to authenticated
  using (exists (select 1 from public.deltagare d where d.id = deltagare_id and d.user_id = (select auth.uid())))
  with check (orsak = 'eget' and exists (select 1 from public.deltagare d where d.id = deltagare_id and d.user_id = (select auth.uid())));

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
-- dolda i turen tills personen själv öppnar den, så att ingen kan läsa en väns kostbehov genom att lägga till hen i en
-- tur. Den som går med själv (ga_med, också när hen tar över en person utan konto) visar dem direkt.
create function public.dolj_profilkost_tillagd() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null and new.user_id is distinct from auth.uid() then
    insert into public.profilkost_dold (deltagare_id, orsak) values (new.id, 'tillagd') on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.dolj_profilkost_tillagd() from public, anon, authenticated;

-- Bara insert: den enda ändring av user_id som släpps igenom är att man själv tar över en person utan konto (ga_med),
-- och den ska aldrig dölja något. Så kan inte heller en ägare dölja någons kostbehov igen med en update.
create trigger dolj_profilkost_tillagd after insert on public.deltagare
  for each row execute function public.dolj_profilkost_tillagd();

-- Befintliga deltagare med konto: databasen vet inte vem som gick med själv och vem som lades till av en vän, så alla
-- räknas som tillagda. Ingen har kostbehov på profilen än, och raden tas bort tyst första gången personen öppnar turen.
insert into public.profilkost_dold (deltagare_id, orsak)
select d.id, 'tillagd' from public.deltagare d
where d.user_id is not null and d.typ = 'person'
on conflict do nothing;

-- Anropas när personen själv öppnar turen. Tar bort döljningen som kom av att någon annan lade till personen, men
-- aldrig ett eget val. Svarar sant när profilens kostbehov just började visas, så att appen kan säga det.
create function public.visa_profilkost_i_tur(tur uuid) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  visad boolean;
begin
  with borta as (
    delete from public.profilkost_dold h
    using public.deltagare d
    where h.deltagare_id = d.id and d.tur_id = tur and d.user_id = auth.uid() and h.orsak = 'tillagd'
    returning 1
  )
  select exists (select 1 from borta) into visad;
  return visad
    and exists (select 1 from public.profilkostbehov p where p.user_id = auth.uid())
    and not exists (select 1 from public.kostbehov k join public.deltagare d on d.id = k.deltagare_id where d.tur_id = tur and d.user_id = auth.uid());
end;
$$;

revoke all on function public.visa_profilkost_i_tur(uuid) from public, anon;
grant execute on function public.visa_profilkost_i_tur(uuid) to authenticated;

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
