-- Kostbehoven blir lättare att förstå: Kost är bara vegetarisk och vegansk, och Tål inte får Laktos bredvid Mjölk.
-- Laktos är inte en av EU:s 14 allergener och står aldrig på påsarna, så allergenlista (påsar, varor, livsmedel och
-- recept) är oförändrad. Det personen inte tål får en egen lista, tal_inte_lista, som är allergenerna och laktos.
-- Nycklarna står också i TAL_INTE i src/moduler/mat/logik/kost.ts, och ett test kontrollerar att de stämmer överens.

-- ─── Tål inte ────────────────────────────────────────────────────────────────
create domain public.tal_inte_lista as text[] check (value <@ array[
  'gluten', 'kraftdjur', 'agg', 'fisk', 'jordnotter', 'soja', 'mjolk', 'laktos',
  'notter', 'selleri', 'senap', 'sesam', 'svaveldioxid', 'lupin', 'blotdjur'
]::text[]);

alter table public.kostbehov alter column utan drop default;
alter table public.kostbehov alter column utan type public.tal_inte_lista using utan::text[];
alter table public.kostbehov alter column utan set default '{}';

-- Befintliga rader: Glutenfri blir Gluten och Laktosfri blir Laktos under Tål inte. skydda_kostbehov sätter
-- samtycke_tid till nu vid varje ändring, men det här är ingen ny ändring av personen, så samtycket ska stå kvar.
alter table public.kostbehov disable trigger skydda_kostbehov;

update public.kostbehov
set utan = (
      select coalesce(array_agg(distinct a order by a), '{}')
      from unnest(
        utan::text[]
        || case when glutenfri then array['gluten'] else array[]::text[] end
        || case when laktosfri then array['laktos'] else array[]::text[] end
      ) as a
    )::public.tal_inte_lista,
    glutenfri = false,
    laktosfri = false
where glutenfri or laktosfri;

alter table public.kostbehov enable trigger skydda_kostbehov;

do $$
begin
  if (select tgenabled from pg_trigger where tgname = 'skydda_kostbehov' and tgrelid = 'public.kostbehov'::regclass) <> 'O' then
    raise exception 'skydda_kostbehov är avstängd';
  end if;
end $$;

-- Kolumnerna glutenfri och laktosfri används inte längre av appen och får inte bli sanna igen. De tas bort senare
-- (se docs/att-ta-senare.md), så att läsningar från en flik med den gamla appen inte går sönder under publiceringen.
-- Att spara i en sådan flik kan ge ett fel tills sidan har laddats om.
alter table public.kostbehov
  add constraint kostbehov_utan_glutenfri_och_laktosfri check (not glutenfri and not laktosfri);

-- ─── Turens datum och dagar ──────────────────────────────────────────────────
-- Hemkomsten får inte vara före avresan. Befintliga turer där den är det har troligen fått datumen i fel ordning, så
-- avresa och hemkomst byter plats. Inget datum försvinner, och bytet görs före vandringsdagarna nedan, så att de
-- turerna också följer den regeln.
update public.turer
set avresa = hemkomst, hemkomst = avresa
where avresa is not null and hemkomst is not null and hemkomst < avresa;

alter table public.turer
  add constraint turer_hemkomst_efter_avresa check (avresa is null or hemkomst is null or hemkomst >= avresa);

-- Vandringsdagarna får inte vara fler än resans dagar (avresa och hemkomst inräknade). Befintliga turer med fler
-- vandringsdagar får lika många som resans dagar. Måltider och etapper på dagar som försvinner finns kvar och visas
-- för sig, som när dagarna ändras i appen.
update public.turer
set dagar = hemkomst - avresa + 1
where avresa is not null and hemkomst is not null and dagar > hemkomst - avresa + 1;

alter table public.turer
  add constraint turer_dagar_inom_resan check (avresa is null or hemkomst is null or dagar is null or dagar <= hemkomst - avresa + 1);
