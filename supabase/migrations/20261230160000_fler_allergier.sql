-- Tre allergier till: baljväxter (ärter, linser och bönor), bovete och pinjenötter. De är vanliga men finns inte bland
-- EU:s 14, så en tillverkare behöver inte märka ut dem. Därför står de i en egen kolumn, fler_allergener, och
-- allergener är oförändrad. Tomt betyder att ingredienserna inte är lästa, alltså okänt, och okänt räknas aldrig som
-- att maten passar. En tom lista betyder att ingredienserna är lästa och inte har någon av de tre.
-- En person kan också skriva något eget som hen inte tål (annat). Det syns för deltagarna i turen, men appen kan inte
-- varna för det. Nycklarna står också i FLER_ALLERGENER i src/lib/typer.ts, och ett test kontrollerar dem.

-- ─── Maten ───────────────────────────────────────────────────────────────────
-- Rättigheterna är som för resten av tabellerna: inloggade läser, ingen roll skriver. Fylls med seed-migreringarna.
create domain public.fler_allergener_lista as text[] check (value <@ array['baljvaxter', 'bovete', 'pinjenotter']::text[]);

alter table public.matprodukter add column fler_allergener public.fler_allergener_lista;
alter table public.varukatalog add column fler_allergener public.fler_allergener_lista;
alter table public.livsmedel add column fler_allergener public.fler_allergener_lista;

-- ─── Det en person inte tål ──────────────────────────────────────────────────
-- Listan får tre nycklar till. Inga sparade kostbehov ändras.
alter domain public.tal_inte_lista drop constraint tal_inte_lista_check;
alter domain public.tal_inte_lista add constraint tal_inte_lista_check check (value <@ array[
  'gluten', 'kraftdjur', 'agg', 'fisk', 'jordnotter', 'soja', 'mjolk', 'laktos',
  'notter', 'selleri', 'senap', 'sesam', 'svaveldioxid', 'lupin', 'blotdjur',
  'baljvaxter', 'bovete', 'pinjenotter'
]::text[]);

-- Samma skydd som resten av raden: bara personen själv skriver, och samtycket gäller också det här.
alter table public.kostbehov
  add column annat text constraint kostbehov_annat check (annat = btrim(annat) and char_length(annat) between 1 and 80);
alter table public.profilkostbehov
  add column annat text constraint profilkostbehov_annat check (annat = btrim(annat) and char_length(annat) between 1 and 80);

-- ─── Turens kostbehov ────────────────────────────────────────────────────────
-- Samma funktion som förut (kostbehov_pa_profilen), med annat sist. Den måste göras om, eftersom svaret får en kolumn.
drop function public.kostbehov_i_tur(uuid);
create function public.kostbehov_i_tur(tur uuid)
returns table (deltagare_id uuid, vegetarisk boolean, vegansk boolean, utan text[], samtycke_tid timestamptz, fran_profil boolean, annat text)
language sql stable security definer set search_path = '' as $$
  select k.deltagare_id, k.vegetarisk, k.vegansk, k.utan::text[], k.samtycke_tid, false, k.annat
  from public.kostbehov k
  join public.deltagare d on d.id = k.deltagare_id
  where d.tur_id = tur and public.ar_medlem(tur)
  union all
  select d.id, p.vegetarisk, p.vegansk, p.utan::text[], p.samtycke_tid, true, p.annat
  from public.deltagare d
  join public.profilkostbehov p on p.user_id = d.user_id
  where d.tur_id = tur and d.typ = 'person' and public.ar_medlem(tur)
    and not exists (select 1 from public.kostbehov k where k.deltagare_id = d.id)
    and not exists (select 1 from public.profilkost_dold h where h.deltagare_id = d.id);
$$;

revoke all on function public.kostbehov_i_tur(uuid) from public, anon;
grant execute on function public.kostbehov_i_tur(uuid) to authenticated;
