-- Alltid med: egna saker som följer med på varje tur, till exempel mediciner och glasögon. Bara ägaren ser dem, även
-- i delade turer. De kopieras aldrig till packrader, som syns för alla. Andra i turen ser bara summan av vikten.

create table public.alltid_med (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  namn text not null constraint alltid_med_namn check (char_length(btrim(namn)) between 1 and 60),
  typ text not null default 'ovrigt' constraint alltid_med_typ check (typ in ('medicin', 'ovrigt')),
  vikt_g integer constraint alltid_med_vikt check (vikt_g between 0 and 100000),
  skapad timestamptz not null default now(),
  unique (id, user_id)
);

-- Bocken per tur. Bara ägaren, och bara i en tur där hen är deltagare.
create table public.alltid_med_packad (
  sak_id uuid not null,
  deltagare_id uuid not null references public.deltagare (id) on delete cascade,
  user_id uuid not null default auth.uid(),
  primary key (sak_id, deltagare_id),
  foreign key (sak_id, user_id) references public.alltid_med (id, user_id) on delete cascade
);

create index alltid_med_user on public.alltid_med (user_id);
create index alltid_med_packad_deltagare on public.alltid_med_packad (deltagare_id);

revoke all on public.alltid_med, public.alltid_med_packad from public, anon, authenticated;
grant select, insert, update (namn, typ, vikt_g), delete on public.alltid_med to authenticated;
grant select, insert, delete on public.alltid_med_packad to authenticated;
alter table public.alltid_med enable row level security;
alter table public.alltid_med_packad enable row level security;

create policy "egna saker" on public.alltid_med for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "egna bockar" on public.alltid_med_packad for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
    and exists (select 1 from public.deltagare d where d.id = deltagare_id and d.user_id = (select auth.uid())));

-- Högst 50 saker per person. Låset gör att två insättningar samtidigt inte kan passera taket.
create function public.skydda_alltid_med() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('alltid_med:' || new.user_id::text, 0));
  if (select count(*) from public.alltid_med a where a.user_id = new.user_id) >= 50 then
    raise exception 'Högst 50 saker i Alltid med';
  end if;
  return new;
end;
$$;
revoke execute on function public.skydda_alltid_med() from public, anon, authenticated;
create trigger skydda_alltid_med before insert on public.alltid_med
  for each row execute function public.skydda_alltid_med();

-- Summan per person i turen, utan namn, typ eller antal. Bara för medlemmar.
create function public.privat_vikt_i_tur(tur uuid)
returns table (deltagare_id uuid, vikt_g bigint)
language sql stable security definer set search_path = '' as $$
  select d.id, sum(a.vikt_g)
  from public.deltagare d
  join public.alltid_med a on a.user_id = d.user_id
  where d.tur_id = tur and d.typ = 'person' and a.vikt_g is not null and public.ar_medlem(tur)
  group by d.id
  having sum(a.vikt_g) > 0;
$$;

revoke all on function public.privat_vikt_i_tur(uuid) from public, anon;
grant execute on function public.privat_vikt_i_tur(uuid) to authenticated;
