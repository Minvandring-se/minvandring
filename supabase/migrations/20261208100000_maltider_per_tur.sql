-- Snacks och fika per person för hela turen (matfliken): ett tredje läge för mängden i Hela turen, bredvid per person
-- och vandringsdag och för hela gruppen (delas). Mängden räknas gånger ätarna men inte gånger dagarna, som en påse
-- nötter per person. Bara Hela turen har läget, och aldrig samtidigt som delas. Alla delar går att välja, som för per
-- person och dag, eftersom mängden är i portioner.
alter table public.maltider
  add column per_tur boolean not null default false,
  add constraint maltider_per_tur_bara_turen check (not per_tur or maltid = 'turen'),
  add constraint maltider_per_tur_inte_delas check (not (per_tur and delas));

comment on column public.maltider.per_tur is
  'Hela turen: mängden gäller per person för hela turen, inte per vandringsdag. Aldrig samtidigt som delas.';

-- ─── Egen rätt ───────────────────────────────────────────────────────────────
-- Samma som i 20261207140000_maltider_hela_turen.sql, med for_turen sist: true sparar raden i Hela turen med mängden
-- per person för hela turen (per_tur), i samma transaktion.
drop function public.spara_egen_ratt(uuid, uuid, text, jsonb, int, text, int, boolean, boolean);

create function public.spara_egen_ratt(
  t uuid,
  r uuid,
  ratt_namn text,
  rader jsonb,
  dag_nr int default null,
  maltid_typ text default null,
  plats int default 0,
  reserv boolean default false,
  delad boolean default false,
  for_turen boolean default false
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  ratten uuid := r;
  nytt_namn text := btrim(ratt_namn);
  rad record;
  varan uuid;
  gram int;
  mangd numeric;
begin
  if nytt_namn is null or nytt_namn = '' or char_length(nytt_namn) > 80 then
    raise exception 'Rätten behöver ett namn på högst 80 tecken';
  end if;
  if jsonb_typeof(rader) is distinct from 'array' then
    raise exception 'Ingredienserna ska vara en lista';
  end if;

  if ratten is null then
    insert into public.ratter (tur_id, namn) values (t, nytt_namn) returning id into ratten;
  else
    -- RLS släpper bara fram rätten för owner och editor. Påsar ur katalogen ändras inte här.
    update public.ratter set namn = nytt_namn where id = ratten and tur_id = t and matprodukt_id is null;
    if not found then
      raise exception 'Rätten gick inte att ändra';
    end if;
    delete from public.ingredienser where ratt_id = ratten;
  end if;

  for rad in
    select e.nr, btrim(e.el ->> 'vara') as vara, (e.el ->> 'mangd')::numeric as mangd, e.el ->> 'enhet' as enhet,
           (e.el ->> 'gram')::int as gram, (e.el ->> 'kcal')::int as kcal, (e.el ->> 'protein')::numeric as protein,
           e.el ? 'kcal' as har_kcal, e.el ? 'protein' as har_protein,
           (e.el ->> 'varukatalog')::uuid as varukatalog, e.el ? 'varukatalog' as har_varukatalog
    from jsonb_array_elements(rader) with ordinality as e(el, nr)
    order by e.nr
  loop
    if rad.vara is null or rad.vara = '' or char_length(rad.vara) > 80 then
      raise exception 'Ingrediens %: namnet saknas eller är för långt', rad.nr;
    end if;
    if (rad.mangd is null) <> (rad.enhet is null) then
      raise exception 'Ingrediens %: mängd och enhet anges tillsammans', rad.nr;
    end if;
    -- Mängden sparas med två decimaler, så gram räknas från den avrundade mängden.
    mangd := round(rad.mangd, 2);
    if mangd is not null and mangd not between 0.01 and 10000 then
      raise exception 'Ingrediens %: mängden ska vara mellan 0,01 och 10000', rad.nr;
    end if;
    gram := case rad.enhet when 'g' then round(mangd) when 'kg' then round(mangd * 1000) else rad.gram end;
    if gram is not null and gram not between 1 and 5000 then
      raise exception 'Ingrediens %: gram per portion ska vara mellan 1 och 5000', rad.nr;
    end if;
    if rad.kcal not between 0 and 900 then
      raise exception 'Ingrediens %: kcal per 100 g ska vara mellan 0 och 900', rad.nr;
    end if;
    if rad.protein not between 0 and 100 then
      raise exception 'Ingrediens %: protein per 100 g ska vara mellan 0 och 100', rad.nr;
    end if;

    select v.id into varan from public.varor v
      where v.tur_id = t and lower(v.namn) = lower(rad.vara)
      order by v.id limit 1;
    if varan is null then
      insert into public.varor (tur_id, namn, kcal_per_100g, protein_per_100g, varukatalog_id)
        values (t, rad.vara, rad.kcal, rad.protein, rad.varukatalog)
        returning id into varan;
    elsif rad.har_kcal or rad.har_protein or rad.har_varukatalog then
      update public.varor
        set kcal_per_100g = case when rad.har_kcal then rad.kcal else kcal_per_100g end,
            protein_per_100g = case when rad.har_protein then rad.protein else protein_per_100g end,
            varukatalog_id = case when rad.har_varukatalog then rad.varukatalog else varukatalog_id end
        where id = varan;
    end if;

    -- Samma vara två gånger stoppas, som i formuläret och i receptrader.
    if exists (select 1 from public.ingredienser i where i.ratt_id = ratten and i.vara_id = varan) then
      raise exception 'Ingrediens %: % står två gånger', rad.nr, rad.vara;
    end if;
    -- Enhetens check stoppar okända enheter.
    insert into public.ingredienser (tur_id, ratt_id, vara_id, gram_per_portion, mangd, enhet)
      values (t, ratten, varan, gram, mangd, rad.enhet);
  end loop;

  if dag_nr is not null or maltid_typ is not null then
    insert into public.maltider (tur_id, dag, reservdag, maltid, ratt_id, sortering, delas, per_tur)
      values (t, dag_nr, coalesce(reserv, false), maltid_typ, ratten, plats, coalesce(delad, false), coalesce(for_turen, false));
  end if;

  return ratten;
end;
$$;

revoke execute on function public.spara_egen_ratt(uuid, uuid, text, jsonb, int, text, int, boolean, boolean, boolean) from public, anon;
grant execute on function public.spara_egen_ratt(uuid, uuid, text, jsonb, int, text, int, boolean, boolean, boolean) to authenticated;

-- ─── Kopiera en tur ──────────────────────────────────────────────────────────
-- Samma som i 20261207150000_maltider_alla_delar.sql, med per_tur i maltider.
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

  insert into public.maltider (tur_id, dag, reservdag, maltid, ratt_id, sortering, delas, alla_delar, per_tur)
  select ny, m.dag, m.reservdag, m.maltid, (rattkarta ->> m.ratt_id::text)::uuid, m.sortering, m.delas, m.alla_delar, m.per_tur
    from public.maltider m where m.tur_id = kalla;

  insert into public.uppgifter (tur_id, text, sortering)
  select ny, u.text, u.sortering from public.uppgifter u where u.tur_id = kalla;

  return ny;
end;
$$;

revoke execute on function public.kopiera_tur(uuid, text, date) from public, anon;
grant execute on function public.kopiera_tur(uuid, text, date) to authenticated;
