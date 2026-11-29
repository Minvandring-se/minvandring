-- Favoriter bland butiksvarorna och livsmedlen i Matkatalogen (varufavoriter): en stjärna på en vara ur varukatalogen
-- eller på ett livsmedel ur Livsmedelsverkets databas, precis ett av dem. Personligt som matfavoriter och
-- receptfavoriter: bara ägaren når sina rader med user_id = auth.uid(), även när man delar en tur. Stjärnan försvinner
-- med kontot, varan och livsmedlet.

create table public.varufavoriter (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  varukatalog_id uuid references public.varukatalog (id) on delete cascade,
  livsmedel_nummer int references public.livsmedel (nummer) on delete cascade,
  skapad timestamptz not null default now(),
  constraint varufavoriter_en_vara check ((varukatalog_id is null) <> (livsmedel_nummer is null))
);

-- En stjärna per vara eller livsmedel och person.
create unique index varufavoriter_unikt_vara on public.varufavoriter (user_id, varukatalog_id) where varukatalog_id is not null;
create unique index varufavoriter_unikt_livsmedel on public.varufavoriter (user_id, livsmedel_nummer) where livsmedel_nummer is not null;
create index varufavoriter_varukatalog_id on public.varufavoriter (varukatalog_id) where varukatalog_id is not null;
create index varufavoriter_livsmedel_nummer on public.varufavoriter (livsmedel_nummer) where livsmedel_nummer is not null;

-- ─── Rättigheter ───────────────────────────────────────────────────────────
revoke all on public.varufavoriter from public, anon, authenticated;
-- En stjärna ändras inte, den läggs till eller tas bort.
grant select, insert, delete on public.varufavoriter to authenticated;

alter table public.varufavoriter enable row level security;

-- Bara ägaren, och en rad kan inte läggas på någon annan.
create policy "egna varufavoriter" on public.varufavoriter for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
