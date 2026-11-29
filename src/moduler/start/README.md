# start

Det man ser först: startsidan för den som inte är inloggad, Hem efter inloggningen, integritetssidan och sidorna för det som är planerat.

## Sidor

- `/`: startsidan (`Start`) med bildspelet och stigen.
- `/hem`: Hem (`Hem`), med nästa tur, Att göra, den senaste lärdomen, ett tips och vänlänken.
- `/integritet`: integritetspolicyn (`Integritet`).
- `/hitta-vandring`: den planerade kartan (`HittaVandring`). Andra planerade sidor visas med exempel (`PlaneradSida`, innehållet i `src/lib/exempeldata.ts`).

## Tabeller i databasen

Läser `turer`, `deltagare`, `uppgifter`, `packrader`, `packstatus` och `maltider` för Hem. Skriver inget.

## Det viktigaste

- `logik/hem.ts`: vad Hem visar (`attGora`, `bandNedrakning`, `veckansRecept`, `TIPS_FOR_ARSTID`).
- `hookar/useHem.ts`: hämtar det Hem behöver.
- `komponenter/HemVy.tsx`: Hem.
- `komponenter/stig/`: stigen och animationen på startsidan.
