-- Vikten man har vägt själv, från Fyll i vikter i Mitt förråd. Är den samma som vikt_g räknas vikten som säker, också
-- när den råkar vara exakt den som katalogen uppskattar. Ändras vikt_g på något annat sätt gäller vägningen inte längre.
-- Samma åtkomst som resten av förrådet: bara ägaren.
alter table public.forradssaker
  add column vagd_g int,
  add constraint forradssaker_vagd_g check (vagd_g >= 0);
