-- Egenskaperna på en egen produkt i förrådet, till exempel mAh för en powerbank eller antal personer för ett tält.
-- Samma nycklar som i produkter.egenskaper (src/moduler/utrustning/logik/produktegenskaper.ts). Appen kontrollerar
-- värdena. En sak ur katalogen har dem i produkter och är tom här. Samma åtkomst som resten av förrådet: bara ägaren.
alter table public.forradssaker
  add column egenskaper jsonb,
  add constraint forradssaker_egenskaper_objekt check (jsonb_typeof(egenskaper) = 'object' and char_length(egenskaper::text) <= 4000);
