-- Sorten på en vara i varukatalogen, för snabbvalen i Snacks och fika. Ett tryck på Choklad visar alla varor med sorten
-- choklad, också de som inte har ordet i namnet (Daim, Snickers, Kexchoklad). Tom betyder ingen sort.
--
-- Nycklarna står också i VARUSORTER i src/moduler/mat/logik/varukatalogimport.ts, och ett test kontrollerar att de
-- stämmer överens. Värdena fylls från CSV-filerna (kolumnen sort) i seed-migreringen efter den här.
--
-- Rättigheterna ändras inte: inloggade läser hela tabellen, och ingen ändrar den via API:t.

alter table public.varukatalog
  add column sort text check (sort in ('choklad', 'godis', 'chips', 'notter', 'torkad_frukt', 'bars', 'dryck'));

create index varukatalog_sort on public.varukatalog (sort) where sort is not null;
