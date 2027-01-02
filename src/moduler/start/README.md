# start

Det man ser först: startsidan för den som inte är inloggad, Hem efter inloggningen, integritetssidan och sidorna för det som är planerat.

## Sidor

- `/`: startsidan (`Start`) med bildspelet och stigen.
- `/hem`: Hem (`Hem`), med nästa tur, Hitta din nästa vandring, grunden i förrådet, veckans recept och vännerna.
- `/integritet`: integritetspolicyn (`Integritet`).
- `/hitta-vandring`: leder i fjäll, kust och skog (`HittaVandring`). Ett tryck visar leden på kartan (`?karta=`, `LedPaKartan` i turer). Lederna står i `src/moduler/turer/logik/ledforslag.ts`. Planerade sidor visas med exempel (`PlaneradSida`, innehållet i `src/lib/exempeldata.ts`).

## Tabeller i databasen

Läser `turer` och `deltagare` för Hem. Förrådet, recepten och vännerna hämtas av sina egna moduler. Skriver inget.

## Det viktigaste

- `logik/hem.ts`: vad Hem visar (`hemruta` för den rostfärgade rutan och `veckans` för veckans led och recept).
- `hookar/useHem.ts`: hämtar det Hem behöver.
- `komponenter/HemVy.tsx`: Hem, byggd av band, med `Rostruta` och `Landskapsbild`.
- `komponenter/stig/`: stigen och animationen på startsidan.
