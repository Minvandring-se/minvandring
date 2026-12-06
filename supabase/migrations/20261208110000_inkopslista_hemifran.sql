-- Inköpslistan 4b: varor för hand och Hemifrån med namn.
--
-- 1. inkop_klart.hemifran: personen i turen som tar med varan eller påsen hemifrån. En bock med hemifran räknas som
--    klar, och listan visar "Ebba tar med hemifrån". Bocken hör fortfarande till köparen (deltagare_id), så
--    rättigheterna är desamma som förut: ägare och redigerare åt alla, var och en, även en läsare, på sina egna rader.
-- 2. inkopsvaror: det man lägger till i inköpslistan för hand, till exempel batterier eller tändstickor. Ägare och
--    redigerare lägger till, ändrar och tar bort. Köparen, även en läsare, bockar av sin egen vara med
--    public.bocka_inkopsvara. Varorna följer inte med när en tur kopieras.
--
-- Inga rader tas bort och inga kolumner tas bort.

-- ─── Hemifrån med namn ───────────────────────────────────────────────────────
-- Personen måste vara med i samma tur. Tas personen bort försvinner bocken, så att raden blir att köpa igen.
alter table public.inkop_klart
  add column hemifran uuid,
  add constraint inkop_klart_hemifran_samma_tur foreign key (hemifran, tur_id)
    references public.deltagare (id, tur_id) on delete cascade;

create index inkop_klart_hemifran on public.inkop_klart (hemifran, tur_id) where hemifran is not null;

-- Bara personer tar med något hemifrån. Samma trigger som förut (20261125210001_konto_och_matregler.sql), med
-- hemifran tillagd.
create or replace function public.bara_personer_koper() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.deltagare d where d.id = new.deltagare_id and d.typ = 'person') then
    raise exception 'Bara personer kan bocka av det de köper' using errcode = '23514';
  end if;
  if new.ratt_id is not null and not exists (select 1 from public.ratter r where r.id = new.ratt_id and r.matprodukt_id is not null) then
    raise exception 'Bara påsar bockas av som rätt. Egna rätter bockas av per vara' using errcode = '23514';
  end if;
  if new.hemifran is not null and not exists (select 1 from public.deltagare d where d.id = new.hemifran and d.typ = 'person') then
    raise exception 'Bara personer kan ta med något hemifrån' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- bocka_inkop med vem som tar med hemifrån. Den gamla funktionen tas bort, så att ett anrop med sex argument (en
-- äldre app i webbläsaren) går till den nya, med hemifran tom.
drop function public.bocka_inkop(uuid, uuid, uuid, uuid, boolean, text);

create function public.bocka_inkop(t uuid, deltagare uuid, vara uuid, ratt uuid, klart boolean, ny_mangd text, hemifran uuid default null) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if (vara is null) = (ratt is null) then
    raise exception 'Ange antingen en vara eller en påse';
  end if;
  delete from public.inkop_klart k
    where k.tur_id = t and k.deltagare_id = deltagare
      and (k.vara_id = vara or k.ratt_id = ratt);
  if klart then
    insert into public.inkop_klart (tur_id, deltagare_id, vara_id, ratt_id, mangd, hemifran)
      values (t, deltagare, vara, ratt, ny_mangd, hemifran);
  end if;
end;
$$;

revoke all on function public.bocka_inkop(uuid, uuid, uuid, uuid, boolean, text, uuid) from public, anon;
grant execute on function public.bocka_inkop(uuid, uuid, uuid, uuid, boolean, text, uuid) to authenticated;

-- ─── Varor för hand ──────────────────────────────────────────────────────────
-- Avdelningarna är desamma som för varor (src/moduler/mat/logik/handla.ts), och ett test kontrollerar det.
create table public.inkopsvaror (
  id uuid primary key default gen_random_uuid(),
  tur_id uuid not null references public.turer (id) on delete cascade,
  namn text not null check (namn = btrim(namn) and namn <> '' and char_length(namn) <= 80),
  -- Mängden som fritext, till exempel "2 askar" eller "4 st". Tom: ingen mängd.
  mangd text check (mangd = btrim(mangd) and mangd <> '' and char_length(mangd) <= 40),
  avdelning text not null default 'ovrigt' check (avdelning in (
    'frukt_gront', 'brod', 'mejeri', 'kott_fisk', 'torrvaror', 'kryddor_konserver', 'fryst', 'snacks', 'dryck', 'friluft', 'ovrigt'
  )),
  -- Personen som köper. Tom: ingen köper än.
  kopare uuid,
  klar boolean not null default false,
  -- Personen som tar med varan hemifrån. Varan räknas då som klar.
  hemifran uuid,
  skapad timestamptz not null default now(),
  constraint inkopsvaror_kopare_samma_tur foreign key (kopare, tur_id)
    references public.deltagare (id, tur_id) on delete set null (kopare),
  constraint inkopsvaror_hemifran_samma_tur foreign key (hemifran, tur_id)
    references public.deltagare (id, tur_id) on delete set null (hemifran)
);

create index inkopsvaror_tur on public.inkopsvaror (tur_id);
create index inkopsvaror_kopare on public.inkopsvaror (kopare, tur_id) where kopare is not null;
create index inkopsvaror_hemifran on public.inkopsvaror (hemifran, tur_id) where hemifran is not null;

-- Högst 200 varor för hand per tur, och bara personer köper eller tar med hemifrån.
create function public.skydda_inkopsvara() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Låset på turen gör att två samtidiga tillägg inte kan gå förbi gränsen.
  if tg_op = 'INSERT' then
    perform 1 from public.turer t where t.id = new.tur_id for update;
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.inkopsvaror v where v.tur_id = new.tur_id) >= 200 then
    raise exception 'En tur kan ha högst 200 varor för hand' using errcode = '23514';
  end if;
  if new.kopare is not null and not exists (select 1 from public.deltagare d where d.id = new.kopare and d.typ = 'person') then
    raise exception 'Bara personer kan köpa' using errcode = '23514';
  end if;
  if new.hemifran is not null and not exists (select 1 from public.deltagare d where d.id = new.hemifran and d.typ = 'person') then
    raise exception 'Bara personer kan ta med något hemifrån' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger skydda_inkopsvara before insert or update of kopare, hemifran on public.inkopsvaror
  for each row execute function public.skydda_inkopsvara();

revoke all on function public.skydda_inkopsvara() from public, anon, authenticated;

-- Blir en person en hund slutar den att köpa och att ta med hemifrån. hund_ater_inte tar redan bort personens egna
-- bockar.
create function public.hund_handlar_inte() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.typ <> 'person' and old.typ = 'person' then
    delete from public.inkop_klart where hemifran = new.id;
    update public.inkopsvaror set kopare = null where kopare = new.id;
    update public.inkopsvaror set hemifran = null where hemifran = new.id;
  end if;
  return new;
end;
$$;

create trigger hund_handlar_inte after update of typ on public.deltagare
  for each row execute function public.hund_handlar_inte();

revoke all on function public.hund_handlar_inte() from public, anon, authenticated;

-- Medlemmar läser. Ägare och redigerare lägger till, ändrar och tar bort. En vara flyttas aldrig till en annan tur,
-- så bara kolumnerna i listan går att ändra.
revoke all on public.inkopsvaror from public, anon, authenticated;
grant select, insert, delete on public.inkopsvaror to authenticated;
grant update (namn, mangd, avdelning, kopare, klar, hemifran) on public.inkopsvaror to authenticated;

alter table public.inkopsvaror enable row level security;

create policy "medlemmar ser" on public.inkopsvaror for select to authenticated
  using (public.ar_medlem(tur_id));
create policy "owner och editor lägger till" on public.inkopsvaror for insert to authenticated
  with check (public.kan_andra(tur_id));
create policy "owner och editor ändrar" on public.inkopsvaror for update to authenticated
  using (public.kan_andra(tur_id)) with check (public.kan_andra(tur_id));
create policy "owner och editor tar bort" on public.inkopsvaror for delete to authenticated
  using (public.kan_andra(tur_id));

-- Köparen, även en läsare, bockar av sin egen vara eller säger vem som tar med den hemifrån. Bara klar och hemifran
-- ändras. Personen som tar med den måste vara med i samma tur (främmande nyckeln). Ger false när varan inte är
-- den inloggades.
create function public.bocka_inkopsvara(v uuid, ar_klar boolean, hemifran_av uuid default null) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.inkopsvaror i set klar = ar_klar, hemifran = hemifran_av
    from public.deltagare d
    where i.id = v and d.id = i.kopare and d.tur_id = i.tur_id and d.user_id = auth.uid();
  return found;
end;
$$;

revoke execute on function public.bocka_inkopsvara(uuid, boolean, uuid) from public, anon;
grant execute on function public.bocka_inkopsvara(uuid, boolean, uuid) to authenticated;
