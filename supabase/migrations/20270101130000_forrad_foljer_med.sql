-- Ändras antalet, sorten eller var en sak i Mitt förråd bärs följer det med till turerna, som namnet, vikten och storleken
-- redan gör: i frågan Uppdatera dina turer?, i en kopierad tur och i en tur från en sparad lista.
--
-- Man tar ofta med färre än man har, till exempel två av sina fyra par strumpor. Därför följer de här uppgifterna bara
-- med när raden har kvar det den fick från saken (kopierad). Har man ändrat dem i turen gäller det man har valt där.

-- Kopplingen minns också antalet, sorten och var saken bärs. Rader som redan finns: stämmer raden med förrådet i dag
-- följer den med framöver, annars räknas den som ens egen. Inga rader i turerna eller listorna ändras.
update public.packrad_sak k
  set kopierad = coalesce(k.kopierad, '{}') || jsonb_build_object('antal', s.antal, 'typ', s.typ, 'kategori', s.kategori, 'underkategori', s.underkategori)
  from public.forradssaker s where s.id = k.sak_id and s.user_id = k.user_id;
update public.packmallrader m
  set kopierad = coalesce(m.kopierad, '{}') || jsonb_build_object('antal', s.antal, 'typ', s.typ, 'kategori', s.kategori, 'underkategori', s.underkategori)
  from public.forradssaker s where s.id = m.sak_id and s.user_id = m.user_id;

create or replace function public.koppling_minns_saken() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.sak_id is null then
    return new;
  end if;
  if new.kopierad is not null and (tg_op = 'INSERT' or new.kopierad is distinct from old.kopierad) then
    return new;
  end if;
  select jsonb_build_object('vikt_g', s.vikt_g, 'storlek', nullif(btrim(s.storlek), ''),
                            'antal', s.antal, 'typ', s.typ, 'kategori', s.kategori, 'underkategori', s.underkategori) into new.kopierad
    from public.forradssaker s where s.id = new.sak_id and s.user_id = new.user_id;
  return new;
end;
$$;

-- Nya kopior. Som förut, med antalet, sorten och var saken bärs.
create or replace function public.folj_forradet(rader uuid[]) returns int
language plpgsql security invoker set search_path = '' as $$
declare
  r record;
  ny_vikt int;
  ny_storlek text;
  nytt_antal int;
  ny_typ text;
  samma_sort boolean;
  ny_kategori text;
  ny_underkategori text;
  antal int := 0;
begin
  for r in
    select k.packrad_id, k.kopierad, p.alla, d.id as jag,
           s.namn as sak_namn, s.vikt_g as sak_vikt, nullif(btrim(s.storlek), '') as sak_storlek,
           s.antal as sak_antal, s.typ as sak_typ, s.kategori as sak_kategori, s.underkategori as sak_underkategori,
           p.antal, p.typ, p.kategori, p.underkategori,
           case when p.alla then m.namn else p.namn end as namn,
           case when p.alla then m.vikt_g else p.vikt_g end as vikt_g,
           case when not p.alla then nullif(btrim(p.storlek), '') end as storlek
      from public.packrad_sak k
      join public.forradssaker s on s.id = k.sak_id and s.user_id = k.user_id
      join public.packrader p on p.id = k.packrad_id
      join public.deltagare d on d.tur_id = k.tur_id and d.user_id = k.user_id
      left join public.packstatus m on m.packrad_id = p.id and m.deltagare_id = d.id
      where k.user_id = auth.uid() and k.packrad_id = any (rader) and (not p.alla or m.namn is not null)
  loop
    ny_vikt := r.vikt_g;
    if r.sak_vikt is not null and (r.vikt_g is null or r.vikt_g::text is not distinct from r.kopierad ->> 'vikt_g') then
      ny_vikt := r.sak_vikt;
    end if;
    ny_storlek := r.storlek;
    if not r.alla and r.sak_storlek is not null and (r.storlek is null or r.storlek is not distinct from r.kopierad ->> 'storlek') then
      ny_storlek := r.sak_storlek;
    end if;
    -- På en rad som alla ska ha hör antalet, sorten och var saken bärs till gruppens rad, inte till min modell.
    nytt_antal := case when not r.alla and r.antal::text = r.kopierad ->> 'antal' then r.sak_antal else r.antal end;
    ny_typ := case when not r.alla and r.typ = r.kopierad ->> 'typ' then r.sak_typ else r.typ end;
    samma_sort := coalesce(not r.alla and r.kategori = r.kopierad ->> 'kategori'
                           and r.underkategori is not distinct from r.kopierad ->> 'underkategori', false);
    ny_kategori := case when samma_sort then r.sak_kategori else r.kategori end;
    ny_underkategori := case when samma_sort then r.sak_underkategori else r.underkategori end;
    continue when r.namn = r.sak_namn and ny_vikt is not distinct from r.vikt_g and ny_storlek is not distinct from r.storlek
      and nytt_antal = r.antal and ny_typ = r.typ and ny_kategori = r.kategori and ny_underkategori is not distinct from r.underkategori;

    if r.alla then
      update public.packstatus m set namn = r.sak_namn, vikt_g = ny_vikt
        where m.packrad_id = r.packrad_id and m.deltagare_id = r.jag;
    else
      update public.packrader p set namn = r.sak_namn, vikt_g = ny_vikt, storlek = ny_storlek,
          antal = nytt_antal, typ = ny_typ, kategori = ny_kategori, underkategori = ny_underkategori
        where p.id = r.packrad_id;
    end if;
    continue when not found;
    antal := antal + 1;
    update public.packrad_sak k
      set kopierad = jsonb_build_object('vikt_g', coalesce(to_jsonb(r.sak_vikt), r.kopierad -> 'vikt_g'),
                                        'storlek', coalesce(to_jsonb(r.sak_storlek), r.kopierad -> 'storlek'),
                                        'antal', r.sak_antal, 'typ', r.sak_typ,
                                        'kategori', r.sak_kategori, 'underkategori', r.sak_underkategori),
          uppdaterad = jsonb_build_object(
            'fore', jsonb_build_object('namn', r.namn, 'vikt_g', r.vikt_g, 'storlek', r.storlek,
                                       'antal', r.antal, 'typ', r.typ, 'kategori', r.kategori, 'underkategori', r.underkategori),
            'efter', jsonb_build_object('namn', r.sak_namn, 'vikt_g', ny_vikt, 'storlek', ny_storlek,
                                        'antal', nytt_antal, 'typ', ny_typ, 'kategori', ny_kategori, 'underkategori', ny_underkategori))
      where k.packrad_id = r.packrad_id and k.user_id = auth.uid();
  end loop;
  return antal;
end;
$$;

-- Frågan Uppdatera dina turer? Som förut, med antalet, sorten och var saken bärs.
create or replace function public.uppdatera_turer_fran_sak(sak uuid, i_turer uuid[]) returns int
language plpgsql security invoker set search_path = '' as $$
declare
  s public.forradssaker;
  kommande uuid[];
  rader int;
  modeller int;
begin
  select * into s from public.forradssaker f where f.id = sak and f.user_id = auth.uid();
  if not found then
    raise exception 'Hittar inte saken';
  end if;
  -- Samma regel som i appen: hemkomsten, annars avresan och vandringsdagarna. Utan datum är turen inte slut.
  select array_agg(t.id) into kommande from public.turer t
    where t.id = any (i_turer)
      and (t.avresa is null
           or coalesce(t.hemkomst, t.avresa + greatest(coalesce(t.dagar, 1), 1) - 1) >= (now() at time zone 'Europe/Stockholm')::date);

  -- Det raden har fått sparas i kopplingen, så att den räknas som orörd nästa gång turen kopieras.
  with andrade as (
    update public.packrader r
      set namn = s.namn, vikt_g = coalesce(s.vikt_g, r.vikt_g), storlek = coalesce(nullif(btrim(s.storlek), ''), r.storlek),
          -- Antalet, sorten och var saken bärs följer bara med när raden har kvar det den fick från saken.
          antal = case when r.antal::text = k.kopierad ->> 'antal' then s.antal else r.antal end,
          typ = case when r.typ = k.kopierad ->> 'typ' then s.typ else r.typ end,
          kategori = case when (r.kategori = k.kopierad ->> 'kategori' and r.underkategori is not distinct from k.kopierad ->> 'underkategori') then s.kategori else r.kategori end,
          underkategori = case when (r.kategori = k.kopierad ->> 'kategori' and r.underkategori is not distinct from k.kopierad ->> 'underkategori') then s.underkategori else r.underkategori end
      from public.packrad_sak k
      where k.sak_id = s.id and k.user_id = auth.uid() and k.packrad_id = r.id and r.tur_id = any (kommande) and not r.alla
      returning r.id, r.vikt_g, r.storlek
  )
  update public.packrad_sak k
    set kopierad = jsonb_build_object('vikt_g', a.vikt_g, 'storlek', a.storlek,
                                      'antal', s.antal, 'typ', s.typ, 'kategori', s.kategori, 'underkategori', s.underkategori)
    from andrade a where k.packrad_id = a.id and k.user_id = auth.uid();
  get diagnostics rader = row_count;

  with andrade as (
    update public.packstatus p
      set namn = s.namn, vikt_g = coalesce(s.vikt_g, p.vikt_g)
      from public.packrad_sak k, public.packrader r, public.deltagare d
      where k.sak_id = s.id and k.user_id = auth.uid() and k.packrad_id = p.packrad_id and p.tur_id = any (kommande)
        and r.id = p.packrad_id and r.alla
        and d.id = p.deltagare_id and d.user_id = auth.uid()
      returning p.packrad_id, p.vikt_g
  )
  update public.packrad_sak k
    set kopierad = jsonb_build_object('vikt_g', a.vikt_g, 'storlek', nullif(btrim(s.storlek), ''),
                                      'antal', s.antal, 'typ', s.typ, 'kategori', s.kategori, 'underkategori', s.underkategori)
    from andrade a where k.packrad_id = a.packrad_id and k.user_id = auth.uid();
  get diagnostics modeller = row_count;
  return rader + modeller;
end;
$$;

revoke execute on function public.koppling_minns_saken() from public, anon, authenticated;
revoke execute on function public.folj_forradet(uuid[]) from public, anon;
grant execute on function public.folj_forradet(uuid[]) to authenticated;
revoke execute on function public.uppdatera_turer_fran_sak(uuid, uuid[]) from public, anon;
grant execute on function public.uppdatera_turer_fran_sak(uuid, uuid[]) to authenticated;
