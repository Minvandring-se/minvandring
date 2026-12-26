-- Mössa och keps delas i fyra underkategorier: mössa (nyckeln huvudbonad, som förut), keps och hatt (keps),
-- buff och halsvärmare (buff) och pannband (pannband). Inga nycklar tas bort, så en app som är öppen i en äldre
-- version fungerar som förut. Etiketterna står i src/moduler/utrustning/logik/forrad.ts.
-- Katalogens produkter flyttas i nästa seed-migrering.

insert into public.underkategorier (kategori, nyckel) values
  ('klader', 'keps'), ('klader', 'buff'), ('klader', 'pannband');

-- Sakerna som redan finns flyttas med: efter katalogens typ när saken kommer därifrån, annars efter namnet.
-- Går det inte att avgöra stannar saken bland mössorna. Funktionen finns bara under migreringen.
create function pg_temp.huvudbonad_for(produkt uuid, namn text) returns text language sql stable as $$
  select coalesce(
    (select case p.egenskaper ->> 'typ' when 'hatt' then 'keps' when 'mossa' then 'huvudbonad' when 'annat' then 'huvudbonad'
              else p.egenskaper ->> 'typ' end
       from public.produkter p where p.id = produkt and p.underkategori = 'huvudbonad'),
    case
      when namn ~* 'mössa|beanie' then 'huvudbonad'
      when namn ~* 'pannband|headband' then 'pannband'
      when namn ~* 'buff|halsvärmare|halskrage|neck|\mtub' then 'buff'
      when namn ~* 'keps|hatt|sydväst|\mcap\M' then 'keps'
      else 'huvudbonad'
    end)
$$;

update public.forradssaker set underkategori = pg_temp.huvudbonad_for(produkt_id, namn)
  where underkategori = 'huvudbonad' and pg_temp.huvudbonad_for(produkt_id, namn) <> 'huvudbonad';
update public.packrader set underkategori = pg_temp.huvudbonad_for(produkt_id, namn)
  where underkategori = 'huvudbonad' and pg_temp.huvudbonad_for(produkt_id, namn) <> 'huvudbonad';
update public.packmallrader set underkategori = pg_temp.huvudbonad_for(produkt_id, namn)
  where underkategori = 'huvudbonad' and pg_temp.huvudbonad_for(produkt_id, namn) <> 'huvudbonad';

drop function pg_temp.huvudbonad_for(uuid, text);
