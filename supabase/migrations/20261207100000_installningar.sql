-- Inställningar: utseendet sparas på kontot, påminnelsen före avresan blir påslagen för nya användare och man kan
-- stänga av alla mejl inifrån appen.

-- ─── Utseende ────────────────────────────────────────────────────────────────
-- Tomt betyder att inget val är sparat på kontot, och då gäller enhetens val. Bara ägaren når profilen ("egen profil").
alter table public.profiler add column tema text
  constraint profiler_tema check (tema in ('ljus', 'mork', 'system'));

-- ─── Mejl före avresan ───────────────────────────────────────────────────────
-- Befintliga användare behåller sitt val. Den som saknar rad har haft standardvärdet (av), så alla får en rad med det
-- innan standardvärdet byts. Annars skulle mejlko och notis_mejl läsa det nya standardvärdet för dem.
insert into public.notisinstallningar (user_id, mejl_auto_paminnelser)
select u.id, false from auth.users u
on conflict (user_id) do nothing;

alter table public.notisinstallningar alter column mejl_auto_paminnelser set default true;

-- Samma som i 20261202120001_paminnelser, men en ny användare utan rad får nu mejlen före avresan.
create or replace function public.notis_mejl() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  val public.notisinstallningar;
  bekraftad boolean;
  senaste_dygnet integer;
begin
  if new.typ not in ('tillagd_i_tur', 'vanforfragan', 'paminnelse', 'auto_paminnelse') then
    new.mejl := null;
    return new;
  end if;
  select * into val from public.notisinstallningar where user_id = new.user_id;
  select u.email_confirmed_at is not null into bekraftad from auth.users u where u.id = new.user_id;
  select count(*) into senaste_dygnet from public.notiser n
   where n.user_id = new.user_id and n.mejl in ('ska', 'skickas', 'skickat', 'fel') and n.skapad > now() - interval '1 day';
  new.mejl := case
    when not coalesce(bekraftad, false) then 'hoppas_over'
    when val.avregistrerad is not null then 'hoppas_over'
    when new.typ = 'tillagd_i_tur' and not coalesce(val.mejl_tillagd_i_tur, true) then 'hoppas_over'
    when new.typ = 'vanforfragan' and not coalesce(val.mejl_vanforfragan, true) then 'hoppas_over'
    when new.typ = 'paminnelse' and not coalesce(val.mejl_paminnelser, true) then 'hoppas_over'
    when new.typ = 'auto_paminnelse' and not coalesce(val.mejl_auto_paminnelser, true) then 'hoppas_over'
    when senaste_dygnet >= 10 then 'hoppas_over'
    else 'ska'
  end;
  return new;
end;
$$;
revoke execute on function public.notis_mejl() from public, anon, authenticated;

-- ─── Stäng av alla mejl ──────────────────────────────────────────────────────
-- Samma läge som avregistreringslänken i mejlen. Valen finns kvar, och mejl_pa_igen() slår på dem igen.
create function public.stang_av_mejl() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'inte inloggad';
  end if;
  insert into public.notisinstallningar (user_id, avregistrerad) values (auth.uid(), now())
  on conflict (user_id) do update
    set avregistrerad = coalesce(public.notisinstallningar.avregistrerad, now()), andrad = now();
end;
$$;

revoke all on function public.stang_av_mejl() from public, anon;
grant execute on function public.stang_av_mejl() to authenticated;
