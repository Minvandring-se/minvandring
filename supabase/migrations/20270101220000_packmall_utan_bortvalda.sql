-- När man sparar turens packlista som en egen följer det man har markerat Behövs inte för mig inte med. Förut kom raden
-- tillbaka som Välj din när man använde listan. Listor som redan är sparade ändras inte.
--
-- Funktionen är densamma som i 20261229150000_kopior_foljer_forradet.sql, utom det sista villkoret.
create or replace function public.spara_packmall(t uuid, mall_namn text) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  nytt_namn text := btrim(mall_namn);
  jag uuid;
  mallen uuid;
begin
  if nytt_namn is null or nytt_namn = '' or char_length(nytt_namn) > 80 then
    raise exception 'Mallen behöver ett namn på högst 80 tecken';
  end if;
  select d.id into jag from public.deltagare d where d.tur_id = t and d.user_id = auth.uid();
  if jag is null then
    raise exception 'Du är inte med i turen';
  end if;

  insert into public.packmallar (namn, fran_tur_namn)
    select nytt_namn, left(tu.namn, 120) from public.turer tu where tu.id = t
    returning id into mallen;

  insert into public.packmallrader
    (mall_id, namn, kategori, underkategori, produkt_id, antal, vikt_g, typ, alla, gemensam, notering, storlek,
     egen_namn, egen_vikt_g, egen_produkt_id, sak_id, kopierad, sortering)
  select mallen, r.namn, r.kategori, r.underkategori, r.produkt_id, r.antal, r.vikt_g, r.typ, r.alla, r.gemensam, r.notering, r.storlek,
         case when r.alla then s.namn end,
         case when r.alla and s.namn is not null then s.vikt_g end,
         case when r.alla and s.namn is not null then s.produkt_id end,
         k.sak_id, k.kopierad,
         least(row_number() over (order by r.sortering, r.namn), 10000)::int
    from public.packrader r
    left join public.packstatus s on s.packrad_id = r.id and s.deltagare_id = jag
    left join public.packrad_sak k on k.packrad_id = r.id and k.user_id = auth.uid()
    where r.tur_id = t and r.med and (r.alla or r.gemensam or r.bars_av = jag)
      -- Behövs inte för mig gäller bara rader som alla ska ha, som i appen.
      and not (r.alla and coalesce(s.behovs_inte, false));

  return mallen;
end;
$$;

revoke execute on function public.spara_packmall(uuid, text) from public, anon;
grant execute on function public.spara_packmall(uuid, text) to authenticated;
