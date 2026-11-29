# jamfor

Jämför: välj två saker av samma sort och se dem sida vid sida. Det gäller produkter i Utrustningskatalogen och Mitt förråd, påsar ur matkatalogen, butiksvaror och livsmedel. Modulen har inga egna sidor: knappen och listen visas i utrustning och mat.

## Delar

- `komponenter/JamforKnapp.tsx`: knappen Jämför på korten och i detaljvyn.
- `komponenter/Jamforlist.tsx`: listen längst ner med de valda och knappen som öppnar jämförelsen.
- `komponenter/Jamforvy.tsx`: själva jämförelsen.

## Tabeller i databasen

Läser `produkter`, `forradssaker`, `varukatalog` och `livsmedel`. Valet sparas i `sessionStorage`, inte i databasen.

## Det viktigaste

- `logik/jamfor.ts`: vilka saker som får jämföras, hur valet ändras och sparas, och raderna i jämförelsen (`produktTillSak`, `paseTillSak`, `varaTillSak`, `livsmedelTillSak`).
- `hookar/useJamfor.ts`: valet för sidan.
