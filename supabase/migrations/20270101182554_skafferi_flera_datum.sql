-- Samma påse eller egna rätt hemma med olika bäst före blir egna rader i skafferiet, till exempel 1 som gick ut i
-- augusti 2026 och 2 som går ut i juni 2027. Förut fanns en rad per påse, och då gällde det tidigaste datumet för alla.
--
-- Inga rader ändras eller tas bort. Nu är det påsen och datumet ihop som är unikt, och utan datum finns högst en rad.

alter table public.skafferi
  drop constraint skafferi_en_per_pase,
  add constraint skafferi_en_per_pase_och_datum unique nulls not distinct (user_id, matprodukt_id, bast_fore);

drop index public.skafferiratter_unikt_namn;
create unique index skafferiratter_unikt_namn_och_datum
  on public.skafferiratter (user_id, lower(namn), bast_fore) nulls not distinct;
