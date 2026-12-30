-- Omröstningar i turen: gruppen svarar på vilka datum, vilken led eller plats, eller något eget, som passar. Ägare och
-- redigerare skapar, avslutar och tar bort. Alla med konto i turen, även läsare, svarar för sig själva på varje
-- alternativ, och alla i turen ser svaren. Inget i turen ändras av sig självt när en omröstning avslutas.
--
-- Appen läser tabellerna och tar bort en omröstning direkt. Allt annat går genom funktionerna, så att en omröstning
-- alltid har 2–8 alternativ av rätt sort och ingen svarar åt någon annan eller efter att den är avslutad.

-- ─── Tabeller ────────────────────────────────────────────────────────────────
create table public.omrostningar (
  id uuid primary key default gen_random_uuid(),
  tur_id uuid not null references public.turer (id) on delete cascade,
  typ text not null check (typ in ('datum', 'plats', 'eget')),
  fraga text not null check (fraga = btrim(fraga) and fraga <> '' and char_length(fraga) <= 120),
  -- Tomt så länge det går att svara.
  avslutad timestamptz,
  -- Alternativet som valdes när omröstningen avslutades. Den går att avsluta utan att välja.
  valt uuid,
  skapad timestamptz not null default now(),
  constraint omrostningar_valt_nar_avslutad check (valt is null or avslutad is not null),
  constraint omrostningar_id_tur_typ unique (id, tur_id, typ)
);

create table public.omrostningsalternativ (
  id uuid primary key default gen_random_uuid(),
  omrostning_id uuid not null,
  tur_id uuid not null,
  typ text not null,
  -- Ledens, platsens eller alternativets namn. Tomt för datum.
  namn text check (namn = btrim(namn) and namn <> '' and char_length(namn) <= 80),
  kommentar text check (kommentar = btrim(kommentar) and kommentar <> '' and char_length(kommentar) <= 200),
  -- Bara för datum, med samma regler som turens datum.
  avresa date,
  hemkomst date,
  dagar int check (dagar between 1 and 30),
  sortering int not null check (sortering between 1 and 8),
  constraint omrostningsalternativ_samma_omrostning foreign key (omrostning_id, tur_id, typ)
    references public.omrostningar (id, tur_id, typ) on delete cascade,
  constraint omrostningsalternativ_ratt_sort check (
    case when typ = 'datum'
      then namn is null and avresa is not null and hemkomst is not null
      else namn is not null and avresa is null and hemkomst is null and dagar is null
    end),
  constraint omrostningsalternativ_datum check (isfinite(avresa) and isfinite(hemkomst)
    and hemkomst >= avresa and (dagar is null or dagar <= hemkomst - avresa + 1)),
  constraint omrostningsalternativ_plats unique (omrostning_id, sortering),
  constraint omrostningsalternativ_id_omrostning unique (id, omrostning_id),
  constraint omrostningsalternativ_id_tur unique (id, tur_id)
);

-- Det valda måste vara ett av omröstningens egna alternativ.
alter table public.omrostningar add constraint omrostningar_valt_eget_alternativ
  foreign key (valt, id) references public.omrostningsalternativ (id, omrostning_id) on delete set null (valt);

create table public.omrostningssvar (
  alternativ_id uuid not null,
  deltagare_id uuid not null,
  tur_id uuid not null,
  svar text not null check (svar in ('passar', 'kanske', 'passar_inte')),
  primary key (alternativ_id, deltagare_id),
  constraint omrostningssvar_alternativ_samma_tur foreign key (alternativ_id, tur_id)
    references public.omrostningsalternativ (id, tur_id) on delete cascade,
  -- Svaren försvinner när personen lämnar turen eller raderar sitt konto.
  constraint omrostningssvar_deltagare_samma_tur foreign key (deltagare_id, tur_id)
    references public.deltagare (id, tur_id) on delete cascade
);

create index omrostningar_tur on public.omrostningar (tur_id);
create index omrostningsalternativ_tur on public.omrostningsalternativ (tur_id);
create index omrostningssvar_tur on public.omrostningssvar (tur_id);
create index omrostningssvar_deltagare on public.omrostningssvar (deltagare_id, tur_id);

-- ─── Rättigheter ─────────────────────────────────────────────────────────────
revoke all on public.omrostningar, public.omrostningsalternativ, public.omrostningssvar from public, anon, authenticated;
grant select, delete on public.omrostningar to authenticated;
grant select on public.omrostningsalternativ, public.omrostningssvar to authenticated;
alter table public.omrostningar enable row level security;
alter table public.omrostningsalternativ enable row level security;
alter table public.omrostningssvar enable row level security;

create policy "medlemmar ser" on public.omrostningar for select to authenticated using (public.ar_medlem(tur_id));
create policy "owner och editor tar bort" on public.omrostningar for delete to authenticated using (public.kan_andra(tur_id));
create policy "medlemmar ser" on public.omrostningsalternativ for select to authenticated using (public.ar_medlem(tur_id));
create policy "medlemmar ser" on public.omrostningssvar for select to authenticated using (public.ar_medlem(tur_id));

-- ─── Skapa ───────────────────────────────────────────────────────────────────
-- Omröstningen med alla alternativ i en transaktion. alternativ är en lista med
-- {"namn", "kommentar", "avresa", "hemkomst", "dagar"}, i den ordning de ska visas. Tabellernas regler stoppar fel sort.
create function public.skapa_omrostning(t uuid, sort text, fragan text, alternativ jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  ny uuid;
begin
  if not public.kan_andra(t) then
    raise exception 'Du kan inte skapa en omröstning i turen' using errcode = '42501';
  end if;
  if jsonb_typeof(alternativ) is distinct from 'array' or jsonb_array_length(alternativ) not between 2 and 8 then
    raise exception 'En omröstning har 2–8 alternativ' using errcode = '23514';
  end if;
  -- Låser turen, så att två samtidiga anrop inte går förbi gränsen.
  perform 1 from public.turer where id = t for update;
  if (select count(*) from public.omrostningar o where o.tur_id = t) >= 30 then
    raise exception 'En tur har högst 30 omröstningar' using errcode = '23514';
  end if;
  insert into public.omrostningar (tur_id, typ, fraga) values (t, sort, btrim(fragan)) returning id into ny;
  insert into public.omrostningsalternativ (omrostning_id, tur_id, typ, namn, kommentar, avresa, hemkomst, dagar, sortering)
    select ny, t, sort, nullif(btrim(a.el ->> 'namn'), ''), nullif(btrim(a.el ->> 'kommentar'), ''),
           (a.el ->> 'avresa')::date, (a.el ->> 'hemkomst')::date, (a.el ->> 'dagar')::int, a.nr
    from jsonb_array_elements(alternativ) with ordinality as a(el, nr);
  return ny;
end;
$$;

-- ─── Svara ───────────────────────────────────────────────────────────────────
-- Den inloggades eget svar på ett alternativ, även en läsares. Tomt nytt_svar tar bort svaret. Ger false när
-- alternativet inte finns i någon av ens turer eller när omröstningen är avslutad.
create function public.rosta(a uuid, nytt_svar text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  omr uuid;
  jag uuid;
  turen uuid;
begin
  -- Deltagaren låses först, i samma ordning som när turen raderas, och kan inte bli hund under tiden.
  select x.omrostning_id, d.id, d.tur_id into omr, jag, turen
    from public.omrostningsalternativ x
    join public.deltagare d on d.tur_id = x.tur_id and d.user_id = auth.uid() and d.typ = 'person'
    where x.id = a
    for share of d;
  if jag is null then
    return false;
  end if;
  -- Låset gör att ett svar aldrig kommer in samtidigt som omröstningen avslutas.
  perform 1 from public.omrostningar o where o.id = omr and o.avslutad is null for share;
  if not found then
    return false;
  end if;
  if nytt_svar is null then
    delete from public.omrostningssvar s where s.alternativ_id = a and s.deltagare_id = jag;
  else
    insert into public.omrostningssvar (alternativ_id, deltagare_id, tur_id, svar) values (a, jag, turen, nytt_svar)
      on conflict (alternativ_id, deltagare_id) do update set svar = excluded.svar;
  end if;
  return true;
end;
$$;

-- Blir en person en hund försvinner svaren.
create function public.hund_rostar_inte() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.typ <> 'person' and old.typ = 'person' then
    delete from public.omrostningssvar where deltagare_id = new.id;
  end if;
  return new;
end;
$$;
create trigger hund_rostar_inte after update of typ on public.deltagare
  for each row execute function public.hund_rostar_inte();

-- ─── Avsluta och öppna igen ──────────────────────────────────────────────────
-- Avslutar med det valda alternativet, eller utan val när valet är tomt. Går att anropa igen för att ändra valet.
create function public.avsluta_omrostning(o uuid, val uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.omrostningar x set avslutad = coalesce(x.avslutad, now()), valt = val
    where x.id = o and public.kan_andra(x.tur_id);
  return found;
end;
$$;

-- Öppnar en avslutad omröstning igen. Svaren finns kvar.
create function public.oppna_omrostning(o uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.omrostningar x set avslutad = null, valt = null
    where x.id = o and public.kan_andra(x.tur_id);
  return found;
end;
$$;

revoke execute on function public.hund_rostar_inte() from public, anon, authenticated;
revoke execute on function public.skapa_omrostning(uuid, text, text, jsonb) from public, anon;
revoke execute on function public.rosta(uuid, text) from public, anon;
revoke execute on function public.avsluta_omrostning(uuid, uuid) from public, anon;
revoke execute on function public.oppna_omrostning(uuid) from public, anon;
grant execute on function public.skapa_omrostning(uuid, text, text, jsonb) to authenticated;
grant execute on function public.rosta(uuid, text) to authenticated;
grant execute on function public.avsluta_omrostning(uuid, uuid) to authenticated;
grant execute on function public.oppna_omrostning(uuid) to authenticated;

-- Nya omröstningar och svar syns direkt för de andra i turen. Alternativen skapas samtidigt som omröstningen och
-- ändras aldrig. Replica identity lämnas som default, så att en borttagning bara skickar nyckeln.
alter publication supabase_realtime add table public.omrostningar, public.omrostningssvar;
