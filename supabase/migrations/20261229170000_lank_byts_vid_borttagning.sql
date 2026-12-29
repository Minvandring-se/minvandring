-- Inbjudningslänken byts när ägaren tar bort någon med konto ur turen, så att personen inte kan gå med igen med
-- den gamla länken. Policyn på deltagare släpper bara fram ägaren till att ta bort någon annan med ett konto.
--
-- Länken byts inte när någon lämnar turen själv, när raden saknar konto (en hund eller en person utan konto), när
-- ett konto raderas (ingen är inloggad, eller så är det personen själv) eller när hela turen raderas.
create function public.byt_lank_vid_borttagning() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.user_id is not null
     and auth.uid() is not null
     and old.user_id <> auth.uid()
     and exists (select 1 from public.turer t where t.id = old.tur_id) then
    update public.inbjudningar set kod = public.slumpkod() where tur_id = old.tur_id;
  end if;
  return null;
end;
$$;
revoke execute on function public.byt_lank_vid_borttagning() from public, anon, authenticated;

create trigger byt_lank_vid_borttagning after delete on public.deltagare
  for each row execute function public.byt_lank_vid_borttagning();
