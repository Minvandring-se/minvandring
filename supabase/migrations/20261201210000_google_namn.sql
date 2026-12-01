-- ─── Nytt konto via Google ───────────────────────────────────────────────────
-- Med Google finns inget namn från formuläret. Google skickar namnet som full_name och name,
-- och då blir det profilens namn i stället för början av mejladressen.
-- Ordningen är formulärets namn, Googles namn och sist mejladressen. Ett tomt namn hoppas över.
-- Triggern körs bara när kontot skapas, så ett befintligt konto som kopplas till Google behåller sitt namn.
-- Samma som i 20261125230000_langdgranser.sql annars.
create or replace function public.ny_anvandare() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiler (id, namn)
  values (new.id, btrim(left(btrim(coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'namn'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(new.email, '@', 1)
  )), 40)));
  return new;
end;
$$;

revoke execute on function public.ny_anvandare() from public, anon, authenticated;
