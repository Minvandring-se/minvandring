-- Behövs inte för mig: på en rad alla har var sin av kan man säga att man själv inte behöver den, till exempel stavar.
-- Då räknas raden inte i ens vikt och inte i det man ska packa. De andras rader påverkas inte. Alla i turen ser det, som
-- resten av packstatus, och samma regler gäller för vem som ändrar: var och en sin egen rad, ägare och redigerare allas.
-- Den som inte behöver saken har ingen egen modell på raden.
alter table public.packstatus
  add column behovs_inte boolean not null default false,
  add constraint packstatus_behovs_inte_utan_modell
    check (not behovs_inte or (namn is null and vikt_g is null and produkt_id is null));
