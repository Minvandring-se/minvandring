-- Turen minns saken: vilken av mina saker i förrådet en rad i turens packlista kommer från. Då kan appen fråga om mina
-- kommande turer ska ändras när jag ändrar saken, och visa vilka turer den ligger i.
--
-- Förrådet är privat, men packrader läses av alla i turen. Kopplingen ligger därför i en egen tabell som bara jag når.
-- Raden i turen är fortfarande en kopia: den ändras aldrig av sig själv, och den står kvar när saken tas bort.

-- ─── Kopplingen ──────────────────────────────────────────────────────────────
-- En rad har högst en av mina saker. På en rad som alla ska ha var sin av är det min egen modell (packstatus).
create table public.packrad_sak (
  packrad_id uuid not null,
  tur_id uuid not null,
  user_id uuid not null default auth.uid(),
  sak_id uuid not null,
  primary key (packrad_id, user_id),
  -- Försvinner med raden, med saken och när jag inte längre är med i turen. Saken måste vara min.
  foreign key (packrad_id, tur_id) references public.packrader (id, tur_id) on delete cascade,
  foreign key (sak_id, user_id) references public.forradssaker (id, user_id) on delete cascade,
  foreign key (tur_id, user_id) references public.deltagare (tur_id, user_id) on delete cascade
);
create index packrad_sak_sak on public.packrad_sak (sak_id, user_id);
create index packrad_sak_tur on public.packrad_sak (tur_id, user_id);

revoke all on public.packrad_sak from public, anon, authenticated;
grant select, insert, update, delete on public.packrad_sak to authenticated;
alter table public.packrad_sak enable row level security;
-- Bara jag, inte ens den som äger turen, och en koppling kan inte flyttas till någon annan.
create policy "egna kopplingar" on public.packrad_sak for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.ar_medlem(tur_id));

-- En rad byter aldrig id eller tur. Annars skulle felet från den främmande nyckeln avslöja för en redigerare att raden
-- är kopplad till någons förråd. Nu blir felet samma vare sig den är det eller inte.
create function public.packrad_flyttas_inte() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'En rad i packlistan kan inte flyttas';
end;
$$;
revoke execute on function public.packrad_flyttas_inte() from public, anon, authenticated;
create trigger packrad_flyttas_inte before update of id, tur_id on public.packrader
  for each row when (new.id <> old.id or new.tur_id <> old.tur_id)
  execute function public.packrad_flyttas_inte();

-- ─── En rad som blir en annan sak ────────────────────────────────────────────
-- Byter någon saken på raden gäller inte kopplingen längre. Annars skulle en ändring i mitt förråd kunna skriva över
-- det nya. Security definer, eftersom den som byter inte når andras kopplingar. Heter raden som min sak står den kvar.
create function public.packrad_sak_foljer_raden() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.alla <> old.alla then
    -- Saken följer med den som bar den till Alla har var sin, och tillbaka till den som ska bära den, om raden då heter
    -- som hens sak eller modell.
    delete from public.packrad_sak k
      where k.packrad_id = new.id
        and not exists (
          select 1 from public.deltagare d
          join public.forradssaker s on s.id = k.sak_id
          left join public.packstatus p on p.packrad_id = new.id and p.deltagare_id = d.id
          where d.id = case when new.alla then old.bars_av else new.bars_av end and d.user_id = k.user_id
            and (new.alla or new.namn in (s.namn, p.namn))
        );
  elsif not new.alla then
    delete from public.packrad_sak k using public.forradssaker s
      where k.packrad_id = new.id and s.id = k.sak_id and s.namn <> new.namn;
  end if;
  return null;
end;
$$;
revoke execute on function public.packrad_sak_foljer_raden() from public, anon, authenticated;
create trigger packrad_sak_foljer_raden after update of namn, alla on public.packrader
  for each row when (old.namn is distinct from new.namn or old.alla is distinct from new.alla)
  execute function public.packrad_sak_foljer_raden();

-- Samma sak för en egen modell på en rad som alla ska ha.
create function public.packrad_sak_foljer_modellen() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.packrad_sak k using public.deltagare d, public.forradssaker s, public.packrader r
    where k.packrad_id = new.packrad_id and d.id = new.deltagare_id and k.user_id = d.user_id
      and r.id = k.packrad_id and r.alla
      and s.id = k.sak_id and s.namn is distinct from new.namn;
  return null;
end;
$$;
revoke execute on function public.packrad_sak_foljer_modellen() from public, anon, authenticated;
create trigger packrad_sak_foljer_modellen after update of namn on public.packstatus
  for each row when (old.namn is distinct from new.namn)
  execute function public.packrad_sak_foljer_modellen();
create trigger packrad_sak_foljer_ny_modell after insert on public.packstatus
  for each row when (new.namn is not null)
  execute function public.packrad_sak_foljer_modellen();

-- ─── Uppdatera mina turer ────────────────────────────────────────────────────
-- Ger raderna i de valda turerna sakens namn, vikt och storlek. Ger antalet rader som ändrades. En tur som är slut ändras
-- aldrig, vad appen än skickar. Security invoker, så att RLS gäller: gruppens rader ändras bara av ägare och
-- redigerare, och en läsare ändrar bara sin egen modell. Saknar saken vikt eller storlek behåller raden sin.
create function public.uppdatera_turer_fran_sak(sak uuid, i_turer uuid[]) returns int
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

  update public.packrader r
    set namn = s.namn, vikt_g = coalesce(s.vikt_g, r.vikt_g), storlek = coalesce(nullif(btrim(s.storlek), ''), r.storlek)
    from public.packrad_sak k
    where k.sak_id = s.id and k.user_id = auth.uid() and k.packrad_id = r.id and r.tur_id = any (kommande) and not r.alla;
  get diagnostics rader = row_count;

  update public.packstatus p
    set namn = s.namn, vikt_g = coalesce(s.vikt_g, p.vikt_g)
    from public.packrad_sak k, public.packrader r, public.deltagare d
    where k.sak_id = s.id and k.user_id = auth.uid() and k.packrad_id = p.packrad_id and p.tur_id = any (kommande)
      and r.id = p.packrad_id and r.alla
      and d.id = p.deltagare_id and d.user_id = auth.uid();
  get diagnostics modeller = row_count;
  return rader + modeller;
end;
$$;
revoke execute on function public.uppdatera_turer_fran_sak(uuid, uuid[]) from public, anon;
grant execute on function public.uppdatera_turer_fran_sak(uuid, uuid[]) to authenticated;

-- ─── Sparade listor och kopierade turer ──────────────────────────────────────
-- Listorna är redan privata, så där räcker en kolumn. Tas saken bort står raden kvar utan koppling.
alter table public.packmallrader
  add column sak_id uuid,
  add constraint packmallrader_egen_sak foreign key (sak_id, user_id)
    references public.forradssaker (id, user_id) on delete set null (sak_id);
create index packmallrader_sak on public.packmallrader (sak_id, user_id) where sak_id is not null;

-- Blir raden i listan en annan sak gäller inte kopplingen längre, som i turen.
create function public.packmallrad_byter_sak() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.sak_id := null;
  return new;
end;
$$;
revoke execute on function public.packmallrad_byter_sak() from public, anon, authenticated;
create trigger packmallrad_byter_sak before update of namn, egen_namn on public.packmallrader
  for each row when (coalesce(new.egen_namn, new.namn) is distinct from coalesce(old.egen_namn, old.namn)
                     and new.sak_id is not distinct from old.sak_id)
  execute function public.packmallrad_byter_sak();

-- De tre funktionerna är som förut, men mina egna kopplingar följer med.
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
     egen_namn, egen_vikt_g, egen_produkt_id, sak_id, sortering)
  select mallen, r.namn, r.kategori, r.underkategori, r.produkt_id, r.antal, r.vikt_g, r.typ, r.alla, r.gemensam, r.notering, r.storlek,
         case when r.alla then s.namn end,
         case when r.alla and s.namn is not null then s.vikt_g end,
         case when r.alla and s.namn is not null then s.produkt_id end,
         k.sak_id,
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
      insert into public.packrad_sak (packrad_id, tur_id, sak_id) values (raden, t, m.sak_id);
    end if;
  end loop;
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
    insert into public.packrad_sak (packrad_id, tur_id, sak_id)
    select nytt_id, ny, k.sak_id from public.packrad_sak k where k.packrad_id = r.id and k.user_id = auth.uid();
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

-- ─── Raderna som redan finns ─────────────────────────────────────────────────
-- Det jag bär och mina egna modeller får sin koppling när det bara kan vara en av mina saker: samma namn, samma produkt
-- och samma storlek. Är två saker lika lämnas raden utan. Inga rader i turerna ändras.
insert into public.packrad_sak (packrad_id, tur_id, user_id, sak_id)
select x.packrad_id, x.tur_id, x.user_id, (array_agg(s.id))[1]
  from (
    select r.id as packrad_id, r.tur_id, d.user_id, r.namn, r.produkt_id, r.storlek, true as med_storlek
      from public.packrader r join public.deltagare d on d.id = r.bars_av
      where not r.alla and d.user_id is not null
    union all
    select r.id, r.tur_id, d.user_id, p.namn, p.produkt_id, null, false
      from public.packstatus p
      join public.packrader r on r.id = p.packrad_id
      join public.deltagare d on d.id = p.deltagare_id
      where r.alla and p.namn is not null and d.user_id is not null
  ) x
  join public.forradssaker s on s.user_id = x.user_id and s.namn = x.namn
    and s.produkt_id is not distinct from x.produkt_id
    and (not x.med_storlek or nullif(btrim(s.storlek), '') is not distinct from x.storlek)
  group by x.packrad_id, x.tur_id, x.user_id
  having count(*) = 1;
