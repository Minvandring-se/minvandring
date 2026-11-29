# turer

Turen själv: Mina turer, att skapa en tur, turens ram med flikarna, översikten, dagsetapperna, deltagarna och deras roller, inbjudningar via länk, Att göra och anteckningarna. Andra moduler lägger sina flikar (packning, mat) i turens ram.

## Sidor

- `/turer`: Mina turer (`MinaTurer`), kommande och tidigare.
- `/tur/:id`: turens ram (`TurRam`), som hämtar turen och deltagarna en gång. Flikarna: översikten (`TurOversikt`), `etapper` (`TurEtapper`), `anteckningar` (`TurAnteckningar`) och flikar som inte är byggda än (`TurKommerSnart`).
- `/ga-med/:kod`: gå med i en tur via inbjudningslänken (`GaMed`).

## Tabeller och funktioner i databasen

`turer`, `deltagare` (med `roll`), `etapper`, `uppgifter`, `anteckningar` och `inbjudningar`. Funktionerna `ga_med`, `inbjudan`, `ny_inbjudningskod` och `bocka_uppgift`. Behörigheten bygger på `ar_medlem`, `kan_andra` och `ar_agare`.

## Det viktigaste

- `logik/roller.ts`: `kanAndra` och `kanAndraKostbehov`, vad varje roll får göra i appen. RLS bestämmer det på riktigt.
- `logik/turlista.ts`: `delaUppTurer`, `datumIntervall`, `kortNedrakning` och `lokaltDatum`.
- `logik/etapper.ts`, `logik/uppgifter.ts` och `logik/anteckningar.ts`: reglerna för etapperna, Att göra och anteckningarna.
- `logik/inbjudan.ts` och `logik/nytur.ts`: inbjudningslänken och att skapa en tur.
- `logik/oversikt.ts`: `viktPerDeltagare` för översikten.
- `komponenter/turKontext.ts`: `useTur`, turen och deltagarna för flikarna i ramen, också i packning och mat.
- `hookar/useDinaTurer.ts` och `hookar/useNyTur.ts`: turerna man är med i och att skapa en ny.
