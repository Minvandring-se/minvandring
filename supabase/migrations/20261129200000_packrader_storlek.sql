-- Storleken följer med från förrådet: ens egen storlek på ett klädesplagg (forradssaker.storlek, till exempel L)
-- kopieras till packlistans rader och till turens packrader, och vidare mellan mall och tur. Samma regel som i
-- förrådet. Åtkomsten är oförändrad: kolumnerna följer tabellernas befintliga policyer. En rad som alla ska ha delas av
-- alla i turen, så där finns ingen storlek: var och ens modell står i packstatus.
alter table public.packmallrader
  add column storlek text,
  add constraint packmallrader_storlek_langd check (btrim(storlek) <> '' and char_length(storlek) <= 12),
  add constraint packmallrader_storlek_inte_alla check (not (alla and storlek is not null));

alter table public.packrader
  add column storlek text,
  add constraint packrader_storlek_langd check (btrim(storlek) <> '' and char_length(storlek) <= 12),
  add constraint packrader_storlek_inte_alla check (not (alla and storlek is not null));

-- ─── Spara en tur som mall, nu med storleken ─────────────────────────────────
-- Samma som i packmallar, men storleken på turens rad följer med till mallen.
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
     egen_namn, egen_vikt_g, egen_produkt_id, sortering)
  select mallen, r.namn, r.kategori, r.underkategori, r.produkt_id, r.antal, r.vikt_g, r.typ, r.alla, r.gemensam, r.notering, r.storlek,
         case when r.alla then s.namn end,
         case when r.alla and s.namn is not null then s.vikt_g end,
         case when r.alla and s.namn is not null then s.produkt_id end,
         least(row_number() over (order by r.sortering, r.namn), 10000)::int
    from public.packrader r
    left join public.packstatus s on s.packrad_id = r.id and s.deltagare_id = jag
    where r.tur_id = t and r.med and (r.alla or r.gemensam or r.bars_av = jag);

  return mallen;
end;
$$;

-- ─── Lägga en mall i en tur, nu med storleken ────────────────────────────────
-- Samma som i packmallar, men storleken på mallens rad följer med till turen.
create or replace function public.anvand_packmall(mall uuid, t uuid) returns int
language plpgsql security invoker set search_path = '' as $$
declare
  jag uuid;
  sist int;
  m record;
  raden uuid;
  antal_rader int := 0;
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
  end loop;
  return antal_rader;
end;
$$;

-- create or replace behåller rättigheterna, men de skrivs ut igen så att det syns här.
revoke execute on function public.spara_packmall(uuid, text) from public, anon;
grant execute on function public.spara_packmall(uuid, text) to authenticated;
revoke execute on function public.anvand_packmall(uuid, uuid) from public, anon;
grant execute on function public.anvand_packmall(uuid, uuid) to authenticated;
