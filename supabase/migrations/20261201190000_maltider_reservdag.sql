-- En reservdag sparas som reservdag (buggjakten 30 november, H1).
--
-- Förut låg Reservdag r på dag = dagar + r. När turens dagar ändrades fick dag en annan betydelse: gamla dag 3 blev
-- reservdag 1 och reservdagens mat hamnade efter turen, där den inte syntes i planen, vikten eller inköpslistan.
-- Nu är dag numret inom sin sort: Dag 3 är (3, false) och Reservdag 1 är (1, true). Måltider på dagar som inte längre
-- finns i turen ligger kvar och visas för sig på fliken Mat.

alter table public.maltider add column reservdag boolean not null default false;

-- Raderna som i dag ligger på en reservdag. Rader efter turens sista reservdag är redan utanför turen och lämnas.
-- En tur utan antal dagar (dagar är null) har ingen matplan i appen (matdagar ger inga dagar), så där går det inte att
-- veta vilka rader som var reservdagar. De lämnas som vandringsdagar.
update public.maltider m
  set reservdag = true, dag = m.dag - t.dagar
  from public.turer t
  where t.id = m.tur_id and t.dagar is not null and m.dag > t.dagar and m.dag <= t.dagar + t.reservdagar;

drop index public.maltider_tur_dag;
create index maltider_tur_dag on public.maltider (tur_id, reservdag, dag);

-- ─── Egen rätt ───────────────────────────────────────────────────────────────
-- Samma som i 20261125210004_varukatalog.sql, med reserv: true lägger rätten på reservdagen dag_nr.
drop function public.spara_egen_ratt(uuid, uuid, text, jsonb, int, text, int);

create function public.spara_egen_ratt(
  t uuid,
  r uuid,
  ratt_namn text,
  rader jsonb,
  dag_nr int default null,
  maltid_typ text default null,
  plats int default 0,
  reserv boolean default false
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
    insert into public.maltider (tur_id, dag, reservdag, maltid, ratt_id, sortering)
      values (t, dag_nr, coalesce(reserv, false), maltid_typ, ratten, plats);
  end if;

  return ratten;
end;
$$;

revoke execute on function public.spara_egen_ratt(uuid, uuid, text, jsonb, int, text, int, boolean) from public, anon;
grant execute on function public.spara_egen_ratt(uuid, uuid, text, jsonb, int, text, int, boolean) to authenticated;
