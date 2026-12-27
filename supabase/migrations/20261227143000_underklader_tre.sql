-- Underkläder delas i tre underkategorier: kalsonger (nyckeln underklader, som förut), trosor (trosor) och bh och
-- sport-bh (bh). Linnena hör till underställen. Inga nycklar tas bort, så en app som är öppen i en äldre version
-- fungerar som förut. Etiketterna står i src/moduler/utrustning/logik/forrad.ts.
-- Katalogens produkter flyttas i nästa seed-migrering.

insert into public.underkategorier (kategori, nyckel) values
  ('klader', 'trosor'), ('klader', 'bh');

-- Sakerna som redan finns flyttas med: efter katalogens plagg när saken kommer därifrån, annars efter namnet.
-- Går det inte att avgöra, till exempel "Underkläder", stannar saken där den är. Funktionen finns bara under migreringen.
create function pg_temp.underklader_for(produkt uuid, namn text) returns text language sql stable as $$
  select coalesce(
    (select case p.egenskaper ->> 'plagg' when 'trosor' then 'trosor' when 'bh' then 'bh' when 'linne' then 'understall' else 'underklader' end
       from public.produkter p where p.id = produkt and p.underkategori = 'underklader'),
    case
      when namn ~* 'långkalsong' then 'understall'
      when namn ~* 'kalsong|underkläder' then 'underklader'
      when namn ~* 'trosa|trosor' then 'trosor'
      when namn ~* 'bh\M|behå|\mbra$' then 'bh'
      when namn ~* 'linne\M|linnen\M|singlet' then 'understall'
      else 'underklader'
    end)
$$;

update public.forradssaker set underkategori = pg_temp.underklader_for(produkt_id, namn)
  where underkategori = 'underklader' and pg_temp.underklader_for(produkt_id, namn) <> 'underklader';
update public.packrader set underkategori = pg_temp.underklader_for(produkt_id, namn)
  where underkategori = 'underklader' and pg_temp.underklader_for(produkt_id, namn) <> 'underklader';
update public.packmallrader set underkategori = pg_temp.underklader_for(produkt_id, namn)
  where underkategori = 'underklader' and pg_temp.underklader_for(produkt_id, namn) <> 'underklader';

drop function pg_temp.underklader_for(uuid, text);
