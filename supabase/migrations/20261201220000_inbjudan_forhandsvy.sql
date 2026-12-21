-- Förhandsvy av en inbjudan, också för den som inte är inloggad: turens namn, datum, vem som bjuder in (turens
-- ägare) och vilken roll länken ger. Inget annat: inga deltagare, anteckningar eller id.
-- anon får anropa den, eftersom den som får länken ofta inte har ett konto än.
-- Gissning: koden är 18 slumpbyte (2^144). Funktionen svarar likadant (null) för en kod som inte finns, har fel
-- format eller har bytts ut, och den skriver ingenting.
create function public.inbjudan_forhandsvy(kod text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'namn', t.namn,
    'avresa', t.avresa,
    'hemkomst', t.hemkomst,
    'dagar', t.dagar,
    'bjuder_in', (
      select d.namn from public.deltagare d
       where d.tur_id = t.id and d.roll = 'owner' and d.user_id is not null
       order by d.skapad, d.sortering
       limit 1
    ),
    -- Rollen för en ny deltagare via länken. Den som tar över en person utan konto får personens roll.
    'roll', 'editor'
  )
  from public.inbjudningar i
  join public.turer t on t.id = i.tur_id
  -- $1 och inte kod: i en sql-funktion går kolumnen i.kod före parametern med samma namn. Mellanslag runt koden tas
  -- bort, som i ga_med.
  where btrim($1) ~ '^[A-Za-z0-9_-]{24}$' and i.kod = btrim($1);
$$;

revoke execute on function public.inbjudan_forhandsvy(text) from public;
grant execute on function public.inbjudan_forhandsvy(text) to anon, authenticated;
