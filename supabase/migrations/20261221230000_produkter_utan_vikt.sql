-- Produkter utan vikt i katalogen.
--
-- En produkt som passar katalogen men där varken tillverkaren eller butiken anger vikten får nu finnas med, så att
-- man hittar sin egen sak och kan väga den själv. Vikten blir tom i förrådet när saken läggs till, och appen räknar
-- den aldrig som noll ("minst 2,6 kg · 3 vikter saknas").
--
-- En produkt utan vikt har inget att granska eller stickprovskontrollera, och ingen minvikt utan en packvikt.
-- Kontrollen packvikt_g > 0 finns kvar och gäller när vikten finns.

alter table public.produkter alter column packvikt_g drop not null;

alter table public.produkter
  add constraint produkter_utan_vikt check (
    packvikt_g is not null or (granskad is null and kontrollerad is null and minvikt_g is null)
  );
