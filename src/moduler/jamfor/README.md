# jamfor

Jämför: välj två eller tre saker av samma sort och se dem sida vid sida. Det gäller produkter i Utrustningskatalogen och Mitt förråd, påsar ur matkatalogen, butiksvaror och livsmedel. Modulen har inga egna sidor: knappen och listen visas i utrustning och mat.

## Delar

- `komponenter/JamforKnapp.tsx`: knappen Jämför på korten, som lägger saken i listen, och i detaljvyn (`vy`), som öppnar jämförelsen direkt.
- `komponenter/Jamforforslag.tsx`: förslagen i en saks vy, ens andra saker av samma sort (`forslagAttJamfora`).
- `komponenter/Jamforlist.tsx`: listen längst ner med de valda, knappen som öppnar jämförelsen och Rensa som tömmer valet.
- `komponenter/Jamforvy.tsx`: själva jämförelsen, och valet av den andra saken. Produkter visar ens egna i förrådet först.

## Tabeller i databasen

Läser `produkter`, `forradssaker`, `varukatalog` och `livsmedel`. Valet sparas i `sessionStorage`, inte i databasen.

## Det viktigaste

- `logik/jamfor.ts`: vilka saker som får jämföras, hur valet ändras och sparas, och raderna i jämförelsen (`produktTillSak`, `paseTillSak`, `varaTillSak`, `livsmedelTillSak`).
- `borjaMed` och `egnaAvSorten` i samma fil: valet när man trycker på Jämför i en saks vy, och ens egna saker att välja bland.
- `hookar/useJamfor.ts`: valet för sidan.
