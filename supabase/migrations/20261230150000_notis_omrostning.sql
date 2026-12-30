-- En notis i klockan när någon skapar en omröstning: "Anna vill att ni röstar i Kungsleden: Vilka datum passar?".
-- Går till alla med konto i turen, även läsare, utom den som skapade den. Den mejlas inte.

-- Sorterna står också i NOTISTYPER i src/lib/typer.ts, och ett test kontrollerar att de stämmer överens.
alter table public.notiser drop constraint notiser_typ_check;
alter table public.notiser add constraint notiser_typ_check
  check (typ in ('gick_med', 'vanforfragan', 'van_godkand', 'van_via_lank', 'tillagd_i_tur', 'paminnelse', 'auto_paminnelse', 'omrostning'));

-- Omröstningar skapas bara av skapa_omrostning, så den inloggade är den som skapade den. Security definer, eftersom
-- ingen får skapa notiser åt andra. Mottagaren har högst fem sådana notiser från samma person per dygn, i alla turer
-- tillsammans, så att ingen kan fylla klockan. Omröstningen skapas ändå. Låset gör att den som tas bort ur turen
-- samtidigt inte får en notis kvar.
create function public.notis_omrostning() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  insert into public.notiser (user_id, typ, text, lank, fran_user_id, tur_id, nyckel)
  select d.user_id, 'omrostning',
         left(coalesce(public.profilnamn(auth.uid()), 'Någon') || ' vill att ni röstar i ' || t.namn || ': ' || new.fraga, 300),
         '/tur/' || t.id || '#omrostningar', auth.uid(), t.id, 'omrostning:' || new.id
    from public.deltagare d
    join public.turer t on t.id = d.tur_id
   where d.tur_id = new.tur_id
     and d.typ = 'person'
     and d.user_id is not null
     and d.user_id <> auth.uid()
     and (
       select count(*) from public.notiser n
        where n.user_id = d.user_id and n.fran_user_id = auth.uid() and n.typ = 'omrostning' and n.skapad > now() - interval '1 day'
     ) < 5
     for share of d;
  return new;
end;
$$;
create trigger notis_omrostning after insert on public.omrostningar
  for each row execute function public.notis_omrostning();

-- Tas omröstningen bort försvinner notiserna om den, så att ingen notis leder till något som inte finns.
create function public.notis_omrostning_bort() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.notiser where tur_id = old.tur_id and nyckel = 'omrostning:' || old.id;
  return old;
end;
$$;
create trigger notis_omrostning_bort after delete on public.omrostningar
  for each row execute function public.notis_omrostning_bort();

revoke execute on function public.notis_omrostning() from public, anon, authenticated;
revoke execute on function public.notis_omrostning_bort() from public, anon, authenticated;
