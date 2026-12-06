# konto

Kontot: skapa konto, logga in, glömt och nytt lösenord, och Inställningar med profilen (namn och profilbild), mejlen och utseendet.

## Sidor

- `/logga-in`, `/skapa-konto`, `/glomt-losenord` och `/nytt-losenord`: inloggningen. De ligger i huvudfilen och kräver ingen inloggning.
- `/installningar`: Inställningar (`Installningar`) i en kolumn: profilkortet (`Profilkort`, med panelen för namn och bild), Appen (`Mejlval` och `Utseende`), Logga ut och hur man raderar kontot.
- `/profil` finns inte längre och leder till `/installningar`.

## Tabeller och lagring

`profiler` (med `tema`, kontots val av utseende), `notisinstallningar` (mejlvalen, `stang_av_mejl()` och `mejl_pa_igen()`) och bucketen `profilbilder` i Supabase Storage (`<user_id>/bild`). Andras bilder hämtas med signerade adresser.

## Det viktigaste

- `hookar/useSession.ts`: `useSession`, den inloggade sessionen för hela appen.
- `hookar/useProfilbilder.ts`: profilbilderna för deltagare och vänner.
- `logik/konto.ts`: kontrollerna av mejl, lösenord och namn (`kontrolleraEpost`, `kontrolleraLosenord`, `kontrolleraNamn`) och felen från inloggningen (`authFel`).
- `logik/profilbild.ts`: filtyperna och att göra bilden 256 × 256 px (`forminskaBild`).
- `logik/tema.ts` och `hookar/useTema.ts`: ljust, mörkt eller som enheten. Valet sparas på kontot och på enheten, och `tillampaKontotsTema` (anropas av ramen när profilen har hämtats) låter kontots val gälla.
