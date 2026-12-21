-- Dagens etapp som en linje på kartan. Linjen är punkterna man klickar ut längs leden, i ordning, som en lista med
-- [longitud, latitud] (samma ordning som GeoJSON). Sista punkten är där man sover. Tom betyder att etappen inte är
-- ritad. Samma behörighet som resten av etappen: medlemmar läser, ägare och redigerare ändrar.
alter table public.etapper add column linje jsonb;

-- En check kan inte läsa i listan, så formen kontrolleras i en trigger: 2–1000 punkter, var och en två tal inom
-- jordens gränser, och högst 64 kB, så att ingen kan fylla raden med långa tal. Fler punkter kommer senare från
-- GPX-filer och förenklas i appen innan de sparas. Typen kontrolleras före längden, eftersom Postgres inte lovar i
-- vilken ordning villkoren i ett or räknas ut.
create function public.skydda_etapplinje() returns trigger
language plpgsql set search_path = '' as $$
declare
  p jsonb;
begin
  if new.linje is null then
    return new;
  end if;
  if jsonb_typeof(new.linje) <> 'array' then
    raise exception 'Linjen ska ha mellan 2 och 1000 punkter';
  end if;
  if jsonb_array_length(new.linje) not between 2 and 1000 then
    raise exception 'Linjen ska ha mellan 2 och 1000 punkter';
  end if;
  if octet_length(new.linje::text) > 65536 then
    raise exception 'Linjen är för stor';
  end if;
  for p in select jsonb_array_elements(new.linje) loop
    if jsonb_typeof(p) <> 'array' then
      raise exception 'Linjen har en ogiltig punkt';
    end if;
    if jsonb_array_length(p) <> 2 or jsonb_typeof(p -> 0) <> 'number' or jsonb_typeof(p -> 1) <> 'number' then
      raise exception 'Linjen har en ogiltig punkt';
    end if;
    if (p ->> 0)::numeric not between -180 and 180 or (p ->> 1)::numeric not between -90 and 90 then
      raise exception 'Linjen har en ogiltig punkt';
    end if;
  end loop;
  return new;
end;
$$;

create trigger skydda_etapplinje before insert or update of linje on public.etapper
  for each row execute function public.skydda_etapplinje();

revoke execute on function public.skydda_etapplinje() from public, anon, authenticated;
