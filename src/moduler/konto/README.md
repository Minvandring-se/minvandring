# konto

Kontot: skapa konto, logga in, glömt och nytt lösenord, profilen med namn och profilbild, och inställningarna för utseendet.

## Sidor

- `/logga-in`, `/skapa-konto`, `/glomt-losenord` och `/nytt-losenord`: inloggningen. De ligger i huvudfilen och kräver ingen inloggning.
- `/profil`: Profil (`Profil`), namn och bild.
- `/installningar`: Inställningar (`Installningar`), utseendet och att logga ut.

## Tabeller och lagring

`profiler` och bucketen `profilbilder` i Supabase Storage (`<user_id>/bild`). Andras bilder hämtas med signerade adresser.

## Det viktigaste

- `hookar/useSession.ts`: `useSession`, den inloggade sessionen för hela appen.
- `hookar/useProfilbilder.ts`: profilbilderna för deltagare och vänner.
- `logik/konto.ts`: kontrollerna av mejl, lösenord och namn (`kontrolleraEpost`, `kontrolleraLosenord`, `kontrolleraNamn`) och felen från inloggningen (`authFel`).
- `logik/profilbild.ts`: filtyperna och att göra bilden 256 × 256 px (`forminskaBild`).
- `logik/tema.ts` och `hookar/useTema.ts`: ljust, mörkt eller som enheten.
