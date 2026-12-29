-- När man kopierar en tur eller använder en sparad packlista följer ens egna saker förrådets namn, vikt och storlek. En
-- vikt eller storlek man har ändrat själv i turen eller listan gäller alltid.
--
-- För att se skillnaden minns kopplingen vad saken hade när raden kom dit (kopierad). Har raden kvar samma vikt är den
-- orörd, annars är den ens egen. Turer som redan finns ändras inte här: där frågar appen fortfarande först.

-- ─── Vad raden kopierade ─────────────────────────────────────────────────────
-- kopierad: {"vikt_g": 1400, "storlek": "L"}. uppdaterad: det som ändrades när raden kopierades, tills man stänger
-- raden om det i appen. Båda är privata som resten av tabellen.
alter table public.packrad_sak
  add column kopierad jsonb,
  add column uppdaterad jsonb,
  add constraint packrad_sak_kopierad check (jsonb_typeof(kopierad) = 'object' and octet_length(kopierad::text) <= 1000),
  add constraint packrad_sak_uppdaterad check (jsonb_typeof(uppdaterad) = 'object' and octet_length(uppdaterad::text) <= 4000);
alter table public.packmallrader
  add column kopierad jsonb,
  add constraint packmallrader_kopierad check (jsonb_typeof(kopierad) = 'object' and octet_length(kopierad::text) <= 1000);

-- Rader som redan finns: stämmer vikten med förrådet i dag följer den med framöver. Skiljer den sig vet vi inte varför,
-- och då räknas den som ens egen.
update public.packrad_sak k
  set kopierad = jsonb_build_object('vikt_g', s.vikt_g, 'storlek', nullif(btrim(s.storlek), ''))
  from public.forradssaker s where s.id = k.sak_id and s.user_id = k.user_id;
update public.packmallrader m
  set kopierad = jsonb_build_object('vikt_g', s.vikt_g, 'storlek', nullif(btrim(s.storlek), ''))
  from public.forradssaker s where s.id = m.sak_id and s.user_id = m.user_id;

-- En ny koppling får sakens uppgifter nu. En kopia skickar med dem från raden den kopierades från.
create function public.koppling_minns_saken() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.sak_id is null then
    return new;
  end if;
  if new.kopierad is not null and (tg_op = 'INSERT' or new.kopierad is distinct from old.kopierad) then
    return new;
  end if;
  select jsonb_build_object('vikt_g', s.vikt_g, 'storlek', nullif(btrim(s.storlek), '')) into new.kopierad
    from public.forradssaker s where s.id = new.sak_id and s.user_id = new.user_id;
  return new;
end;
$$;
revoke execute on function public.koppling_minns_saken() from public, anon, authenticated;
create trigger koppling_minns_saken before insert or update of sak_id on public.packrad_sak
  for each row execute function public.koppling_minns_saken();
create trigger koppling_minns_saken before insert or update of sak_id on public.packmallrader
  for each row execute function public.koppling_minns_saken();

-- ─── Nya kopior följer förrådet ──────────────────────────────────────────────
-- Ger mina saker på raderna förrådets namn, vikt och storlek, men aldrig en vikt eller storlek jag har ändrat själv.
-- Saknar saken vikt eller storlek behåller raden sin, och en tom vikt fylls i. Security invoker: bara mina kopplingar,
-- och bara rader jag får ändra. Anropas för rader som nyss har kopierats. Ger antalet saker som ändrades.
create function public.folj_forradet(rader uuid[]) returns int
language plpgsql security invoker set search_path = '' as $$
declare
  r record;
  ny_vikt int;
  ny_storlek text;
  antal int := 0;
begin
  for r in
    select k.packrad_id, k.kopierad, p.alla, d.id as jag,
           s.namn as sak_namn, s.vikt_g as sak_vikt, nullif(btrim(s.storlek), '') as sak_storlek,
           case when p.alla then m.namn else p.namn end as namn,
           case when p.alla then m.vikt_g else p.vikt_g end as vikt_g,
           case when not p.alla then nullif(btrim(p.storlek), '') end as storlek
      from public.packrad_sak k
      join public.forradssaker s on s.id = k.sak_id and s.user_id = k.user_id
      join public.packrader p on p.id = k.packrad_id
      join public.deltagare d on d.tur_id = k.tur_id and d.user_id = k.user_id
      left join public.packstatus m on m.packrad_id = p.id and m.deltagare_id = d.id
      where k.user_id = auth.uid() and k.packrad_id = any (rader) and (not p.alla or m.namn is not null)
  loop
    ny_vikt := r.vikt_g;
    if r.sak_vikt is not null and (r.vikt_g is null or r.vikt_g::text is not distinct from r.kopierad ->> 'vikt_g') then
      ny_vikt := r.sak_vikt;
    end if;
    ny_storlek := r.storlek;
    if not r.alla and r.sak_storlek is not null and (r.storlek is null or r.storlek is not distinct from r.kopierad ->> 'storlek') then
      ny_storlek := r.sak_storlek;
    end if;
    continue when r.namn = r.sak_namn and ny_vikt is not distinct from r.vikt_g and ny_storlek is not distinct from r.storlek;

    if r.alla then
      update public.packstatus m set namn = r.sak_namn, vikt_g = ny_vikt
        where m.packrad_id = r.packrad_id and m.deltagare_id = r.jag;
    else
      update public.packrader p set namn = r.sak_namn, vikt_g = ny_vikt, storlek = ny_storlek where p.id = r.packrad_id;
    end if;
    continue when not found;
    antal := antal + 1;
    update public.packrad_sak k
      set kopierad = jsonb_build_object('vikt_g', coalesce(to_jsonb(r.sak_vikt), r.kopierad -> 'vikt_g'),
                                        'storlek', coalesce(to_jsonb(r.sak_storlek), r.kopierad -> 'storlek')),
          uppdaterad = jsonb_build_object(
            'fore', jsonb_build_object('namn', r.namn, 'vikt_g', r.vikt_g, 'storlek', r.storlek),
            'efter', jsonb_build_object('namn', r.sak_namn, 'vikt_g', ny_vikt, 'storlek', ny_storlek))
      where k.packrad_id = r.packrad_id and k.user_id = auth.uid();
  end loop;
  return antal;
end;
$$;
revoke execute on function public.folj_forradet(uuid[]) from public, anon;
grant execute on function public.folj_forradet(uuid[]) to authenticated;

-- ─── Funktionerna som kopierar ───────────────────────────────────────────────
-- Som förut, men de minns vad raden kopierade, och en ny kopia följer förrådet.
create or replace function public.uppdatera_turer_fran_sak(sak uuid, i_turer uuid[]) returns int
language plpgsql security invoker set search_path = '' as $$
declare
  s public.forradssaker;
  kommande uuid[];
  rader int;
  modeller int;
begin
  select * into s from public.forradssaker f where f.id = sak and f.user_id = auth.uid();
  if not found then
    raise exception 'Hittar inte saken';
  end if;
  -- Samma regel som i appen: hemkomsten, annars avresan och vandringsdagarna. Utan datum är turen inte slut.
  select array_agg(t.id) into kommande from public.turer t
    where t.id = any (i_turer)
      and (t.avresa is null
           or coalesce(t.hemkomst, t.avresa + greatest(coalesce(t.dagar, 1), 1) - 1) >= (now() at time zone 'Europe/Stockholm')::date);

  -- Det raden har fått sparas i kopplingen, så att den räknas som orörd nästa gång turen kopieras.
  with andrade as (
    update public.packrader r
      set namn = s.namn, vikt_g = coalesce(s.vikt_g, r.vikt_g), storlek = coalesce(nullif(btrim(s.storlek), ''), r.storlek)
      from public.packrad_sak k
      where k.sak_id = s.id and k.user_id = auth.uid() and k.packrad_id = r.id and r.tur_id = any (kommande) and not r.alla
      returning r.id, r.vikt_g, r.storlek
  )
  update public.packrad_sak k
    set kopierad = jsonb_build_object('vikt_g', a.vikt_g, 'storlek', a.storlek)
    from andrade a where k.packrad_id = a.id and k.user_id = auth.uid();
  get diagnostics rader = row_count;

  with andrade as (
    update public.packstatus p
      set namn = s.namn, vikt_g = coalesce(s.vikt_g, p.vikt_g)
      from public.packrad_sak k, public.packrader r, public.deltagare d
      where k.sak_id = s.id and k.user_id = auth.uid() and k.packrad_id = p.packrad_id and p.tur_id = any (kommande)
        and r.id = p.packrad_id and r.alla
        and d.id = p.deltagare_id and d.user_id = auth.uid()
      returning p.packrad_id, p.vikt_g
  )
  update public.packrad_sak k
    set kopierad = jsonb_build_object('vikt_g', a.vikt_g, 'storlek', nullif(btrim(s.storlek), ''))
    from andrade a where k.packrad_id = a.packrad_id and k.user_id = auth.uid();
  get diagnostics modeller = row_count;
  return rader + modeller;
end;
$$;

create or replace function public.spara_packmall(t uuid, mall_namn text) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  nytt_namn text := btrim(mall_namn);
  jag uuid;
  mallen uuid;
begin
  if nytt_namn is null or nytt_namn = '' or char_length(nytt_namn) > 80 then
    raise exception 'Mallen behöver ett namn på högst 80 tecken';
  end if;
  select d.id into jag from public.deltagare d where d.tur_id = t and d.user_id = auth.uid();
  if jag is null then
    raise exception 'Du är inte med i turen';
  end if;

  insert into public.packmallar (namn, fran_tur_namn)
    select nytt_namn, left(tu.namn, 120) from public.turer tu where tu.id = t
    returning id into mallen;

  insert into public.packmallrader
    (mall_id, namn, kategori, underkategori, produkt_id, antal, vikt_g, typ, alla, gemensam, notering, storlek,
     egen_namn, egen_vikt_g, egen_produkt_id, sak_id, kopierad, sortering)
  select mallen, r.namn, r.kategori, r.underkategori, r.produkt_id, r.antal, r.vikt_g, r.typ, r.alla, r.gemensam, r.notering, r.storlek,
         case when r.alla then s.namn end,
         case when r.alla and s.namn is not null then s.vikt_g end,
         case when r.alla and s.namn is not null then s.produkt_id end,
         k.sak_id, k.kopierad,
         least(row_number() over (order by r.sortering, r.namn), 10000)::int
    from public.packrader r
    left join public.packstatus s on s.packrad_id = r.id and s.deltagare_id = jag
    left join public.packrad_sak k on k.packrad_id = r.id and k.user_id = auth.uid()
    where r.tur_id = t and r.med and (r.alla or r.gemensam or r.bars_av = jag);

  return mallen;
end;
$$;

create or replace function public.anvand_packmall(mall uuid, t uuid) returns int
language plpgsql security invoker set search_path = '' as $$
declare
  jag uuid;
  sist int;
  m record;
  raden uuid;
  antal_rader int := 0;
  nya uuid[] := '{}';
begin
  if not public.kan_andra(t) then
    raise exception 'Du kan inte ändra packlistan i turen';
  end if;
  if not exists (select 1 from public.packmallar p where p.id = mall and p.user_id = auth.uid()) then
    raise exception 'Mallen finns inte';
  end if;
  select d.id into jag from public.deltagare d where d.tur_id = t and d.user_id = auth.uid();
  select coalesce(max(r.sortering), 0) into sist from public.packrader r where r.tur_id = t;

  for m in
    select * from public.packmallrader r
    where r.mall_id = mall and r.user_id = auth.uid()
    order by r.sortering, r.namn
  loop
    antal_rader := antal_rader + 1;
    insert into public.packrader
      (tur_id, namn, kategori, underkategori, produkt_id, antal, vikt_g, typ, bars_av, alla, gemensam, notering, storlek, sortering)
    values (t, m.namn, m.kategori, m.underkategori, m.produkt_id, m.antal, m.vikt_g, m.typ,
            case when m.alla or m.gemensam then null else jag end,
            m.alla, m.gemensam, m.notering, m.storlek, sist + antal_rader)
    returning id into raden;
    -- Min egen modell blir min rad i packstatus, som när man väljer sin modell i packlistan.
    if m.alla and m.egen_namn is not null and jag is not null then
      insert into public.packstatus (packrad_id, deltagare_id, tur_id, namn, vikt_g, produkt_id)
        values (raden, jag, t, m.egen_namn, m.egen_vikt_g, m.egen_produkt_id);
    end if;
    if m.sak_id is not null and jag is not null then
      insert into public.packrad_sak (packrad_id, tur_id, sak_id, kopierad) values (raden, t, m.sak_id, m.kopierad);
      nya := nya || raden;
    end if;
  end loop;
  perform public.folj_forradet(nya);
  return antal_rader;
end;
$$;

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
  nya uuid[] := '{}';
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

  insert into public.etapper (tur_id, dag, fran, till, km, natt, boende, notering, linje, led)
  select ny, e.dag, e.fran, e.till, e.km, e.natt, e.boende, e.notering, e.linje, e.led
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
      insert into public.packstatus (packrad_id, deltagare_id, tur_id, namn, vikt_g, produkt_id, behovs_inte)
      select nytt_id, jag, ny, s.namn, s.vikt_g, s.produkt_id, s.behovs_inte
        from public.packstatus s
        where s.packrad_id = r.id and s.deltagare_id = jag_forut
          and (s.namn is not null or s.produkt_id is not null or s.vikt_g is not null or s.behovs_inte);
    end if;
    insert into public.packrad_sak (packrad_id, tur_id, sak_id, kopierad)
    select nytt_id, ny, k.sak_id, k.kopierad from public.packrad_sak k where k.packrad_id = r.id and k.user_id = auth.uid();
    nya := nya || nytt_id;
  end loop;
  perform public.folj_forradet(nya);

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

revoke execute on function public.uppdatera_turer_fran_sak(uuid, uuid[]) from public, anon;
grant execute on function public.uppdatera_turer_fran_sak(uuid, uuid[]) to authenticated;
revoke execute on function public.spara_packmall(uuid, text) from public, anon;
grant execute on function public.spara_packmall(uuid, text) to authenticated;
revoke execute on function public.anvand_packmall(uuid, uuid) from public, anon;
grant execute on function public.anvand_packmall(uuid, uuid) to authenticated;
revoke execute on function public.kopiera_tur(uuid, text, date) from public, anon;
grant execute on function public.kopiera_tur(uuid, text, date) to authenticated;
