-- Alla delar: var och en som äter en rad i matplanen bär sin egen del av den (matfliken PR 2d). Det gäller det som är
-- i portioner: rätter och påsar i måltiderna, och Snacks och fika (Hela turen) per person och dag. Då har raden ingen
-- bärare för hela raden, och varje ätare bär och köper sin del. Snacks och fika för hela gruppen (delas, som kaffe och
-- kryddor) delas inte upp och har alltid en bärare för hela raden.
alter table public.maltider
  add column alla_delar boolean not null default false,
  add constraint maltider_alla_delar_utan_barare check (not (alla_delar and bars_av is not null)),
  add constraint maltider_alla_delar_inte_delas check (not (alla_delar and delas));

comment on column public.maltider.alla_delar is
  'Var och en som äter raden bär sin egen del. Då är bars_av tom. Aldrig på en rad för hela gruppen (delas).';

-- ─── Ta en rad ───────────────────────────────────────────────────────────────
-- Samma som i 20261124210000_vem_ater_och_bar.sql, men en rad där alla bär sin del går inte att ta åt sig själv:
-- då svarar funktionen false, som när någon annan bär raden. slapp_ratt ändras inte, eftersom en sådan rad inte har
-- någon bärare att släppa.
create or replace function public.ta_ratt(rad uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  mig uuid;
begin
  select d.id into mig
    from public.maltider m
    join public.deltagare d on d.tur_id = m.tur_id and d.user_id = auth.uid()
    where m.id = rad;
  if mig is null then
    raise exception 'Inte med i turen' using errcode = '42501';
  end if;
  update public.maltider set bars_av = mig
    where id = rad and not alla_delar and (bars_av is null or bars_av = mig);
  return found;
end;
$$;

-- create or replace behåller rättigheterna, men de skrivs ut igen så att de syns här.
revoke all on function public.ta_ratt(uuid) from public, anon;
grant execute on function public.ta_ratt(uuid) to authenticated;

-- ─── Kopiera en tur ──────────────────────────────────────────────────────────
-- Samma som i 20261207140000_maltider_hela_turen.sql, med alla_delar i maltider. Bäraren följer som förut inte med,
-- men en rad där alla bär sin del gör det också i kopian.
create or replace function public.kopiera_tur(kalla uuid, nytt_namn text, ny_avresa date default null) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  namnet text := btrim(nytt_namn);
  gammal public.turer;
  ny uuid := gen_random_uuid();
  jag_forut uuid;
  jag uuid;
  varukarta jsonb := '{}';
  rattkarta jsonb := '{}';
  r record;
  nytt_id uuid;
begin
  if namnet is null or namnet = '' then
    raise exception 'Turen behöver ett namn';
  end if;
  select d.id into jag_forut from public.deltagare d where d.tur_id = kalla and d.user_id = auth.uid();
  if jag_forut is null then
    raise exception 'Du är inte med i turen';
  end if;
  select * into gammal from public.turer t where t.id = kalla;

  insert into public.turer (id, namn, destination, startpunkt, avresa, hemkomst, dagar, reservdagar)
  values (
    ny, namnet, gammal.destination, gammal.startpunkt, ny_avresa,
    case when ny_avresa is not null and gammal.avresa is not null and gammal.hemkomst is not null
      then ny_avresa + (gammal.hemkomst - gammal.avresa) end,
    gammal.dagar, gammal.reservdagar
  );
  -- Triggern skapa_deltagare har lagt in den inloggade som ägare.
  select d.id into jag from public.deltagare d where d.tur_id = ny and d.user_id = auth.uid();

  insert into public.etapper (tur_id, dag, fran, till, km, natt, boende, notering, linje)
  select ny, e.dag, e.fran, e.till, e.km, e.natt, e.boende, e.notering, e.linje
    from public.etapper e where e.tur_id = kalla;

  for r in select * from public.packrader p
    where p.tur_id = kalla and (p.alla or p.gemensam or p.bars_av is null or p.bars_av = jag_forut)
  loop
    insert into public.packrader
      (tur_id, kategori, underkategori, namn, antal, vikt_g, bars_av, alla, typ, med, notering, sortering, produkt_id,
       gemensam, dubblett_ok, storlek)
    values
      (ny, r.kategori, r.underkategori, r.namn, r.antal, r.vikt_g,
       case when r.bars_av = jag_forut and not r.gemensam then jag end,
       r.alla, r.typ, r.med, r.notering, r.sortering, r.produkt_id, r.gemensam, r.dubblett_ok, r.storlek)
    returning id into nytt_id;
    if r.alla then
      insert into public.packstatus (packrad_id, deltagare_id, tur_id, namn, vikt_g, produkt_id)
      select nytt_id, jag, ny, s.namn, s.vikt_g, s.produkt_id
        from public.packstatus s
        where s.packrad_id = r.id and s.deltagare_id = jag_forut
          and (s.namn is not null or s.produkt_id is not null or s.vikt_g is not null);
    end if;
  end loop;

  for r in select * from public.varor v where v.tur_id = kalla loop
    insert into public.varor
      (tur_id, namn, kategori, kcal_per_100g, protein_per_100g, extra_g, varifran, notering, avdelning, varukatalog_id)
    values
      (ny, r.namn, r.kategori, r.kcal_per_100g, r.protein_per_100g, r.extra_g, r.varifran, r.notering, r.avdelning,
       r.varukatalog_id)
    returning id into nytt_id;
    varukarta := varukarta || jsonb_build_object(r.id::text, nytt_id);
  end loop;

  for r in select * from public.ratter x where x.tur_id = kalla loop
    insert into public.ratter (tur_id, namn, kokas, matprodukt_id)
    values (ny, r.namn, r.kokas, r.matprodukt_id)
    returning id into nytt_id;
    rattkarta := rattkarta || jsonb_build_object(r.id::text, nytt_id);
  end loop;

  insert into public.ingredienser (tur_id, ratt_id, vara_id, gram_per_portion, mangd, enhet)
  select ny, (rattkarta ->> i.ratt_id::text)::uuid, (varukarta ->> i.vara_id::text)::uuid, i.gram_per_portion, i.mangd,
         i.enhet
    from public.ingredienser i where i.tur_id = kalla;

  insert into public.maltider (tur_id, dag, reservdag, maltid, ratt_id, sortering, delas, alla_delar)
  select ny, m.dag, m.reservdag, m.maltid, (rattkarta ->> m.ratt_id::text)::uuid, m.sortering, m.delas, m.alla_delar
    from public.maltider m where m.tur_id = kalla;

  insert into public.uppgifter (tur_id, text, sortering)
  select ny, u.text, u.sortering from public.uppgifter u where u.tur_id = kalla;

  return ny;
end;
$$;

revoke execute on function public.kopiera_tur(uuid, text, date) from public, anon;
grant execute on function public.kopiera_tur(uuid, text, date) to authenticated;
