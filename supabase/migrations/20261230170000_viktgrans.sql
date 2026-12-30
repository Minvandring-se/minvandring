-- Varje person kan sätta en egen gräns för hur mycket hen vill bära på turen, och alla i turen ser den.
-- Kolumnen max_barvikt_kg har funnits sedan början men aldrig visats i appen, och alla fick 20 kg av sig själva.
-- Nu är gränsen frivillig: tomt betyder att ingen är satt, och de automatiska värdena tas bort.
alter table public.deltagare alter column max_barvikt_kg drop default;
alter table public.deltagare alter column max_barvikt_kg drop not null;
update public.deltagare set max_barvikt_kg = null where max_barvikt_kg = 20;

-- Samma gränser som tolkaGrans i src/moduler/packning/logik/viktgrans.ts.
alter table public.deltagare add constraint deltagare_max_barvikt_rimlig check (max_barvikt_kg between 1 and 100);

-- Sätter eller tar bort (tomt) gränsen. Var och en, även en läsare, gör det för sig själv. För en hund eller en person
-- utan konto gör ägare och redigerare det. Security definer, eftersom policyn inte låter en redigerare eller läsare
-- ändra sin egen rad, och funktionen ändrar bara gränsen. Svaret är falskt när raden inte finns eller inte får ändras.
create function public.satt_viktgrans(d uuid, kg numeric) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.deltagare r set max_barvikt_kg = kg
    where r.id = d
      and (r.user_id = auth.uid() or (r.user_id is null and r.roll <> 'owner' and public.kan_andra(r.tur_id)));
  return found;
end;
$$;

revoke execute on function public.satt_viktgrans(uuid, numeric) from public, anon;
grant execute on function public.satt_viktgrans(uuid, numeric) to authenticated;
