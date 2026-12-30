# konto

Kontot: skapa konto, logga in, glömt och nytt lösenord, och Inställningar med profilen (namn och profilbild), mejlen och utseendet.

## Sidor

- `/logga-in`, `/skapa-konto`, `/glomt-losenord` och `/nytt-losenord`: inloggningen. De ligger i huvudfilen och kräver ingen inloggning.
- `/installningar`: Inställningar (`Installningar`) i en kolumn: profilkortet (`Profilkort`, med panelen för namn och bild), Följer med i dina turer (`ProfilKostbehov` från mat och `AlltidMedLista` från packning), Om dig (`OmDig`, en sammanfattning med formuläret i en panel, och `Kommunfalt`), Appen (`Mejlval`, `Utseende` och `Kategorilagesval` från utrustning), Logga ut och Radera kontot (`RaderaKonto`).
- `/profil` finns inte längre och leder till `/installningar`.

## Tabeller och lagring

`profiler` (med `tema`, kontots val av utseende, och Om dig: `hemkommun`, `vandringsniva` och `modellval`), `notisinstallningar` (mejlvalen, `stang_av_mejl()` och `mejl_pa_igen()`) och bucketen `profilbilder` i Supabase Storage (`<user_id>/bild`). Andras bilder hämtas med signerade adresser.

## Det viktigaste

- `hookar/useSession.ts`: `useSession`, den inloggade sessionen för hela appen.
- `hookar/loggaUt.ts`: loggar bara ut den här enheten, så att det som är sparat på andra enheter finns kvar. `loggaUtOverallt` loggar ut alla enheter.
- `hookar/sparaMejlval.ts`: sparar ett mejlval utan att skriva `user_id`, som databasen inte låter någon ändra.
- `hookar/useProfilbilder.ts`: profilbilderna för deltagare och vänner.
- `logik/konto.ts`: kontrollerna av mejl, lösenord och namn (`kontrolleraEpost`, `kontrolleraLosenord`, `kontrolleraNamn`) och felen från inloggningen (`authFel`).
- `hookar/raderaKonto.ts` och `logik/raderaKonto.ts`: raderar kontot via Edge Function `radera-konto` och räknar ut vilka turer som raderas eller får en ny ägare, med samma regler som `public.konto_raderas`.
- `logik/profilbild.ts`: filtyperna och att göra bilden 256 × 256 px (`forminskaBild`).
- `logik/omdig.ts`: nivåerna och modellvalen i Om dig och sammanfattningen (`omDigSammanfattning`). `logik/kommuner.ts` och `logik/kommunlista.ts`: SCB:s 290 kommuner och 21 län (källa och datum överst i filen) och förslagen för Hemkommun (`sokKommuner`).
- `logik/tema.ts` och `hookar/useTema.ts`: ljust, mörkt eller som enheten. Valet sparas på kontot och på enheten, och `tillampaKontotsTema` (anropas av ramen när profilen har hämtats) låter kontots val gälla.
