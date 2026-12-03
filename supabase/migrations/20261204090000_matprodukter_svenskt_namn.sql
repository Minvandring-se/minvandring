-- Svenskt namn på påsarna i matkatalogen (matfliken, efter 2a).
--
-- Matsedeln, dagvyn, mobilens rader och utskriften visar det svenska namnet. Den öppnade rätten och katalogen visar
-- båda, med originalnamnet under. Tomt när det saknas: då visas originalnamnet, så inget ändras för påsar utan det.
-- Kolumnen fylls bara via migreringar från CSV-filerna i supabase/katalog/mat/ (kolumnen svenskt_namn), som resten av
-- katalogen. Rättigheterna ändras inte: inloggade läser hela tabellen (grant select i 20261123235906_matplan.sql) och
-- ingen användare skriver.
alter table public.matprodukter
  add column svenskt_namn text
    constraint matprodukter_svenskt_namn_check check (btrim(svenskt_namn) <> '' and char_length(svenskt_namn) <= 120);
