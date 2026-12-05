-- Egna kök i förrådet: ett kök med ett eget namn, till exempel "Sommarköket", och de saker ur förrådet som ingår i
-- det (brännare, kokkärl, bränsle, tändare och annat i kategorin Kök). Samma sak kan ingå i flera kök, och sakerna
-- finns kvar på sina vanliga platser i förrådet. Ersätter kopplingen med forradssaker.kok_id, där delarna pekade på en
-- brännare. De köken flyttas hit med brännarens namn, och kok_id töms (kolumnen tas bort senare, se att-ta-senare).
--
-- Köken är personliga som förrådet: bara ägaren når dem med user_id = auth.uid(). En del måste vara ägarens egen sak
-- (främmande nyckel på (sak_id, user_id)), och den försvinner ur köket när saken tas bort ur förrådet.

-- ─── Köken ───────────────────────────────────────────────────────────────────
create table public.kok (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  namn text not null check (btrim(namn) <> '' and char_length(namn) <= 40),
  skapad timestamptz not null default now(),
  constraint kok_id_user unique (id, user_id)
);
-- Samma namn bara en gång per person, oavsett stora och små bokstäver.
create unique index kok_unikt_namn on public.kok (user_id, lower(btrim(namn)));

revoke all on public.kok from public, anon, authenticated;
grant select, delete on public.kok to authenticated;
grant insert (id, namn) on public.kok to authenticated;
grant update (namn) on public.kok to authenticated;
alter table public.kok enable row level security;

create policy "ägaren ser sina" on public.kok for select to authenticated using (user_id = auth.uid());
create policy "ägaren skapar sina" on public.kok for insert to authenticated with check (user_id = auth.uid());
create policy "ägaren byter namn på sina" on public.kok for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "ägaren tar bort sina" on public.kok for delete to authenticated using (user_id = auth.uid());

-- ─── Delarna ─────────────────────────────────────────────────────────────────
create table public.kokdelar (
  kok_id uuid not null,
  sak_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (kok_id, sak_id),
  foreign key (kok_id, user_id) references public.kok (id, user_id) on delete cascade,
  foreign key (sak_id, user_id) references public.forradssaker (id, user_id) on delete cascade
);
create index kokdelar_sak_id on public.kokdelar (sak_id);
create index kokdelar_user_id on public.kokdelar (user_id);

revoke all on public.kokdelar from public, anon, authenticated;
grant select, delete on public.kokdelar to authenticated;
grant insert (kok_id, sak_id) on public.kokdelar to authenticated;
alter table public.kokdelar enable row level security;

create policy "ägaren ser sina" on public.kokdelar for select to authenticated using (user_id = auth.uid());
create policy "ägaren lägger till i sina" on public.kokdelar for insert to authenticated with check (user_id = auth.uid());
create policy "ägaren tar bort ur sina" on public.kokdelar for delete to authenticated using (user_id = auth.uid());

-- Bara köksutrustning ingår i ett kök, och ett kök har högst 50 delar. Köket låses, så att två insättningar samtidigt
-- inte kan passera taket. Saken och köket har samma ägare genom de främmande nycklarna.
-- Låsen kräver att den inloggade har update på någon kolumn och en update-policy på kok och forradssaker, vilket
-- ägaren har (namn på kok, och sina egna saker).
create function public.skydda_kokdel() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.kok k where k.id = new.kok_id and k.user_id = new.user_id for update;
  if not found then
    raise exception 'Hittar inget kök';
  end if;
  -- Saken låses, så att den inte flyttas ur Kök samtidigt som den läggs i köket.
  perform 1 from public.forradssaker s where s.id = new.sak_id and s.user_id = new.user_id and s.kategori = 'kok' for share;
  if not found then
    raise exception 'Bara köksutrustning kan ingå i ett kök';
  end if;
  if (select count(*) from public.kokdelar d where d.kok_id = new.kok_id) >= 50 then
    raise exception 'Ett kök kan ha högst 50 delar';
  end if;
  return new;
end;
$$;
revoke execute on function public.skydda_kokdel() from public, anon, authenticated;
create trigger skydda_kokdel before insert on public.kokdelar
  for each row execute function public.skydda_kokdel();

-- En sak som flyttas till en annan kategori än Kök försvinner ur sina kök.
create function public.kokdelar_utan_kok() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from public.kokdelar d where d.sak_id = new.id;
  return new;
end;
$$;
revoke execute on function public.kokdelar_utan_kok() from public, anon, authenticated;
create trigger kokdelar_utan_kok after update of kategori on public.forradssaker
  for each row when (old.kategori = 'kok' and new.kategori is distinct from 'kok')
  execute function public.kokdelar_utan_kok();

-- ─── Spara ett kök ───────────────────────────────────────────────────────────
-- Namnet och delarna i en transaktion. Utan id skapas ett nytt kök. Delarna ersätts med de av sakerna som är ens
-- egna. Någon annans sak eller en sak som inte finns hoppas över. Ger kökets id. Security invoker, så att RLS gäller.
create function public.spara_kok(kok uuid, namn text, delar uuid[]) returns uuid
language plpgsql set search_path = '' as $$
declare
  anvandare uuid := auth.uid();
  kid uuid := kok;
begin
  if anvandare is null then
    raise exception 'Du måste vara inloggad';
  end if;
  if (select count(distinct x) from unnest(delar) x) > 50 then
    raise exception 'Ett kök kan ha högst 50 delar';
  end if;
  if kid is null then
    insert into public.kok (namn) values (btrim(spara_kok.namn)) returning id into kid;
  else
    update public.kok k set namn = btrim(spara_kok.namn) where k.id = spara_kok.kok and k.user_id = anvandare;
    if not found then
      raise exception 'Hittar inget kök';
    end if;
    delete from public.kokdelar d where d.kok_id = kid;
  end if;
  insert into public.kokdelar (kok_id, sak_id)
  select distinct kid, s.id from public.forradssaker s
   where s.id = any (delar) and s.user_id = anvandare;
  return kid;
end;
$$;
revoke execute on function public.spara_kok(uuid, text, uuid[]) from public, anon;
grant execute on function public.spara_kok(uuid, text, uuid[]) to authenticated;

-- ─── Köken från kok_id ───────────────────────────────────────────────────────
-- Varje brännare eller komplett kök med delar blir ett kök med brännarens namn (högst 40 tecken), brännaren och
-- delarna, och bara köksutrustning följer med. Är namnet upptaget får köket en siffra: "Primus Lite+ (2)". Ett kök får
-- som mest 50 delar, så har en brännare fler än 49 delar följer de 49 första med (efter när de lades till).
do $$
declare
  k record;
  kid uuid;
  forsok text;
  n int;
begin
  for k in
    select b.id, b.user_id, btrim(left(btrim(b.namn), 40)) as namn
      from public.forradssaker b
     where b.kategori = 'kok' and exists (select 1 from public.forradssaker d where d.kok_id = b.id and d.kategori = 'kok')
     order by b.user_id, b.skapad, b.id
  loop
    n := 1;
    forsok := k.namn;
    while exists (select 1 from public.kok x where x.user_id = k.user_id and lower(btrim(x.namn)) = lower(btrim(forsok))) loop
      n := n + 1;
      forsok := btrim(left(k.namn, 40 - char_length(' (' || n || ')'))) || ' (' || n || ')';
    end loop;
    insert into public.kok (user_id, namn) values (k.user_id, forsok) returning id into kid;
    insert into public.kokdelar (kok_id, sak_id, user_id) values (kid, k.id, k.user_id);
    insert into public.kokdelar (kok_id, sak_id, user_id)
    select kid, d.id, k.user_id from public.forradssaker d
     where d.kok_id = k.id and d.kategori = 'kok' and d.id <> k.id
     order by d.skapad, d.id
     limit 49;
  end loop;
end $$;

update public.forradssaker set kok_id = null where kok_id is not null;
