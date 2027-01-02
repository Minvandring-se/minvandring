-- Hundens saker får en egen kategori i förrådet och packlistan, med sju underkategorier.
-- Inga befintliga nycklar eller saker ändras. Etiketterna står i src/moduler/utrustning/logik/forrad.ts.

insert into public.kategorier (nyckel) values ('hund');

insert into public.underkategorier (kategori, nyckel) values
  ('hund', 'klovjevaska'), ('hund', 'hundsele'), ('hund', 'hundtacke'),
  ('hund', 'tassvard'), ('hund', 'hundmat'), ('hund', 'hundskal'), ('hund', 'hundsang');
