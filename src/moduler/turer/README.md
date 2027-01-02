# turer

Turen själv: Mina turer, att skapa en tur, turens ram med flikarna, översikten, dagsetapperna, deltagarna och deras roller, inbjudningar via länk, Att göra och anteckningarna. Andra moduler lägger sina flikar (packning, mat) i turens ram.

## Sidor

- `/turer`: Mina turer (`MinaTurer`), kommande och tidigare.
- `/tur/:id`: turens ram (`TurRam`), som hämtar turen och deltagarna en gång. Flikarna: översikten (`TurOversikt`), `etapper` (`TurEtapper`), `anteckningar` (`TurAnteckningar`), `fardplan` (`TurFardplan`, färdplanen till någon hemma med när den ska ringa 112, logiken i `logik/fardplan.ts`), `utskrift` (`TurUtskrift`, turen som en daterad kopia att skriva ut eller spara som PDF, utan turens huvud, logiken i `logik/utskrift.ts`) och `TurGammalAdress`, som leder de borttagna flikarna (karta, gruppen, kostnader, sakerhet), gamla adresser (packa, rutt) och okända delar till översikten eller den nya fliken. Flikraden visar bara de byggda delarna (`BYGGDA_TURDELAR`).
- `/ga-med/:kod`: gå med i en tur via inbjudningslänken (`GaMed`). Den som inte är inloggad ser först förhandsvyn (`InbjudanForhandsvy`, `inbjudan_forhandsvy` i databasen) med Fortsätt med Google, Skapa konto och Logga in, som alla leder tillbaka hit med `vidare`.

## Tabeller och funktioner i databasen

`turer`, `deltagare` (med `roll`), `etapper`, `uppgifter`, `omrostningar` (med `omrostningsalternativ` och `omrostningssvar`), `anteckningar` och `inbjudningar`. Funktionerna `ga_med`, `inbjudan`, `inbjudan_forhandsvy` (den enda som `anon` når), `ny_inbjudningskod` `bocka_uppgift`, `skapa_omrostning`, `rosta`, `avsluta_omrostning` och `oppna_omrostning`. Behörigheten bygger på `ar_medlem`, `kan_andra` och `ar_agare`.

## Det viktigaste

- `logik/roller.ts`: `kanAndra` och `kanAndraKostbehov`, vad varje roll får göra i appen. RLS bestämmer det på riktigt.
- `logik/turlista.ts`: `delaUppTurer`, `datumIntervall`, `kortNedrakning` och `lokaltDatum`.
- `logik/etapper.ts`, `logik/uppgifter.ts` och `logik/anteckningar.ts`: reglerna för etapperna, Att göra och anteckningarna.
- `logik/omrostning.ts`, `hookar/useOmrostningar.ts`, `komponenter/Omrostningar.tsx` och `komponenter/NyOmrostningPanel.tsx`: omröstningarna på översikten. Använd datumen i turen öppnar `AndraTurPanel` med datumen ifyllda (`forslag`), så att inget i turen ändras utan att man sparar. En ny omröstning ger de andra i turen en notis (triggern `notis_omrostning`).
- `hookar/sokPlats.ts` och `logik/platssok.ts`: orten (dagens Från, startpunkten eller destinationen) som kartan zoomar till när man börjar rita en dag utan linjer. Webbläsaren frågar Photon (Komoot, OpenStreetMap-data) direkt, och svaren sparas i webbläsaren.
- `komponenter/OrtSok.tsx`: sökfältet under kartan. Visar förslag medan man skriver: först lederna ur `public/osm/leder.json`, direkt, och sedan upp till fem orter med länet till höger (400 ms efter sista tangenttrycket, minst tre tecken). Förslagen ligger ovanpå det som står under fältet, så att sidan inte hoppar. Kartan zoomar till det man väljer. Ritar man sedan en dag utan linjer börjar kartan där.
- `logik/vader.ts`, `hookar/useVader.ts` och `komponenter/VaderIEtapper.tsx`: vädret på Etapper för dagarna inom prognosen, där ni sover. Prognosen hämtas från MET Norway av Edge Function `supabase/functions/vader`, som skickar den User-Agent MET kräver och bara svarar inloggade.
- `logik/kopiera.ts` och `komponenter/KopieraTur.tsx`: Kopiera turen i översikten. Kopieringen sker i databasen med `public.kopiera_tur(kalla, nytt_namn, ny_avresa)`.
- `logik/karta.ts`, `komponenter/Kartvy.tsx`, `komponenter/EtappKarta.tsx`: kartan där man ritar och söker leder på etappsidan. `logik/gpx.ts` och `komponenter/GpxPanel.tsx`: GPX-importen, som läser filen i webbläsaren, delar leden i dagar (en del per dag i filen, annars jämnt i km) och förenklar varje dag till högst 1000 punkter (Leaflet, laddas först där). Varje dag har en linje (`etapper.linje`, [longitud, latitud]) som ägare och redigerare ritar, och km sätts från linjen när dagen saknar sträcka. Kartbilden kommer från Kartverket (Norge) och Thunderforest (Sverige, bara med `VITE_THUNDERFOREST_KEY`), en i taget.
- `logik/ledtexter.ts` och `logik/dagstext.ts`: texterna om lederna och den uträknade texten om en dag, se [docs/kartlager.md](../../../docs/kartlager.md).
- `komponenter/BytStugaPanel.tsx` och `hookar/useBytStuga.ts`, med `logik/bytstuga.ts` och `logik/lednat.ts`: byta stuga i etappvyn och vända turen. Vägen räknas i nätet av leder med höjderna i `public/osm/nat`.
- `komponenter/Etappvy.tsx`, `Etappkartvy.tsx`, `Hojdkurva.tsx` och `terranglager.ts`, med `logik/etappvy.ts`, `logik/ledhojd.ts` och `hookar/useHojdprofiler.ts`: etappvyn, som visas på Etapper när någon dag har en linje. Leden ritas på en egen duk ovanpå Leaflet, så att linjen håller samma bredd medan kartan flyger. Kartan med sök, rita och GPX (`EtappKarta`) öppnas med Ändra rutten. Inzoomat ritas terrängen av `logik/finterrang.ts`. Filerna i `public/terrang` och `public/osm/hojd` görs enligt [docs/kartlager.md](../../../docs/kartlager.md).
- `logik/kartlager.ts`, `hookar/hamtaKartlager.ts`, `komponenter/kartlagret.ts` och `komponenter/Kartlagerval.tsx`: lederna, stugorna och platserna ur OpenStreetMap på Etapper, och valet av vad som visas (sparas i webbläsaren). En led söks fram i `komponenter/OrtSok.tsx` och markeras på kartan. Filerna ligger i `public/osm` och görs av `npm run kartlager` med `logik/kartlagerimport.ts`. Arbetsgången, formatet och licensen står i `docs/kartlager.md`.
- `logik/ledvag.ts`, `logik/ledplan.ts`, `logik/ledfakta.ts`, `hookar/useLedplan.ts` och `komponenter/Ledplanering.tsx`: Planera efter leden. `ledvag` lägger ihop ledens bitar ur kartlagret till en väg från ena änden till den andra, med stugorna och tältplatserna efter hur långt de ligger. `ledplan` delar en sträcka på dagar och gör raderna som sparas. `ledfakta` är det som är skrivet för hand med källa: ändarnas namn, båtar och bussar, och områden med egna regler för tältning. Turen sparar bara namn, km, boende och ledens namn (`etapper.led`), och `useLedlinjer` räknar fram dagarnas linjer när kartan visas (Etapper, översikten, färdplanen och vädret).
- `komponenter/ValjLed.tsx`: Var ska ni gå?, det första man ser på Etapper när inga dagar är ifyllda.
- `komponenter/Platsfalt.tsx`, `hookar/usePlatsforslag.ts` och `logik/platsnamn.ts`: förslagen i Från och Till.
- `logik/dagval.ts` och `komponenter/Vistelse.tsx`: Lägg till en dag, Stanna här, Ta bort dagen, Korta turen och Gå samma väg tillbaka.
- `komponenter/DelaDag.tsx` och `hookar/useDelaDag.ts`, med `delningar` i `logik/bytstuga.ts` och `delaDag` i `logik/dagval.ts`: dela en lång dag vid en stuga på vägen.
- `logik/utanforled.ts`, `hookar/useUtanforLed.ts` och `komponenter/UtanforLed.tsx`: varningen när en ritad dag går utanför de markerade lederna.
- `logik/utanledfakta.ts`: fakta med källa om stugor nära varandra där leden saknas på kartan, och vägarna vid Tarfala som aldrig föreslås.
- `logik/hojdrutor.ts` och `hookar/hamtaHojdrutor.ts`: höjderna för ritade dagar och GPX, och för terrängkartan nära (`public/hojd`).
- `hookar/terrangko.ts`, `terrang.worker.ts` och `raknaTerrang.ts`: räknar terrängkartans rutor i bakgrunden, så att kartan inte hackar.
- `komponenter/ValdLed.tsx`, med `hookar/useLedkarta.ts` och `logik/ledkarta.ts`: leden man har valt i Ny tur på kartan (`Etappkartvy` med `andar`), med längd, dagar och texten ur `ledtexter`. En led med flera vägar visas som den ligger i kartan, utan ändar.
- `komponenter/LedPaKartan.tsx`, med `hookar/useLedlank.ts` och `dagarForLeden` i `logik/ledetapper.ts`: en led över hela skärmen utan att man har någon tur (`?karta=`), från Hem och Hitta.
- `komponenter/VarSok.tsx` och `FranTill.tsx`, med `logik/strackor.ts` och `hookar/useLedstallen.ts`: Var ska ni gå?, där man söker en led eller väljer Från och Till (`public/osm/ledstallen.json`), och delen i adressen. `Strackval.tsx` är Från och Till i Planera efter leden. `Forslagsfalt.tsx` är textfältet med förslag, som också `Platsfalt` bygger på.
- `komponenter/Ledetapper.tsx`, med `logik/ledetapper.ts`: den valda ledens etapper med ställena att sova på, eller vårt förslag. `logik/etappimport.ts` används bara av `npm run etapper`.
- `komponenter/Visa3D.tsx`, `karta3d.ts`, `karta3dSkuggare.ts` och `karta3dModeller.ts`, med `logik/kart3d.ts` och `hookar/hamta3d.ts`: Visa i 3D, som visar turen (`Kurva3D.tsx` är höjdkurvan och `Langs3D.tsx` broarna och vadställena), och `Led3D.tsx` en led i Ny tur och från Hitta. I `Stugruta3D.tsx` står det som gäller för en stuga (`logik/stugfakta.ts`) och hur man går dit när turen inte stannar där (`logik/stugaitur.ts`, `hookar/useStugforslag.ts`), eller vilken stuga man kan byta till. `logik/hundregler.ts`, `hookar/useHundparker.ts` och `Hundvarning.tsx` säger till när en tur med hund går genom en nationalpark. Kartan sätts ihop av rutorna runt turen (`logik/rutor3d.ts`, `logik/terrang3d.ts`, `hookar/bygg3d.ts`). Finns för turer runt Padjelantaleden, Jämtlandstriangeln och Kungsleden mellan Abisko, Nikkaluokta och Kvikkjokk och mellan Ammarnäs och Hemavan. Rutorna i `public/3d` görs av `scripts/terrang/kart3d.py`, se [docs/kartlager.md](../../../docs/kartlager.md).
- `komponenter/karta2d.ts`: den vanliga kartan i helskärm (Visa i 2D), styrd från `Visa3D.tsx` på samma sätt som `karta3d.ts`.
- `komponenter/OversiktKarta.tsx`: samma karta överst i översikten (`Etappkartvy` med `liten`). Ett tryck på en dag öppnar den på Etapper.
- `komponenter/Ruttbild.tsx`: kartan och höjdkurvan som bild, för utskriften och färdplanen. Alltid i ljusa färger. `hookar/useTurrutt.ts` hämtar dagarna och höjderna.
- `logik/gpxfil.ts` och `komponenter/LaddaNerGpx.tsx`: turen som GPX-fil, ett spår per dag. Licensen för OpenStreetMap följer med i filen när en dag går efter en led.
- `logik/stugtider.ts`: när STF:s stugor är öppna, kontrolleras varje år.
- `logik/inbjudan.ts` och `logik/nytur.ts`: inbjudningslänken och att skapa en tur.
- `logik/oversikt.ts`: `viktPerDeltagare`, startvikten för packlistan, översikten och utskriften.
- `logik/efterTuren.ts`, `hookar/useEfterTuren.ts` och `komponenter/EfterTuren.tsx`: de sex frågorna när turen är slut, med `OanvantVal.tsx` (sakerna per kategori och underkategori) och `Radfalt.tsx` (flera svar, ett per rad). Svaren blir egna lärdomar i `komihag`.
- `logik/nastaSteg.ts`: `nastaSteg`, turens nästa steg överst på översikten. Packningen står först sista veckan före avresan (`arPackvecka`).
- `logik/nytur.ts`: `tolkaNar` och `tolkaNyTur`, datum och vandringsdagar som kan stå samtidigt (Ny tur, där antalet dagar räcker utan datum, och `komponenter/AndraTurPanel.tsx`: Ändra i turens huvud med `?andra=1` och Välj datum i Nästa steg med `?datum=1`, båda visas av `TurRam`). Fälten är `komponenter/NarFalt.tsx`, med avresa och hemkomst i samma kalender (`komponenter/Turdatum.tsx` och `logik/kalender.ts`).
- `logik/turdelar.ts`: turens delar och `BYGGDA_TURDELAR` för flikraden.
- `komponenter/turKontext.ts`: `useTur`, turen och deltagarna för flikarna i ramen, också i packning och mat.
- `komponenter/Turtopp.tsx`: turens namn, datum och pilen tillbaka i mobilens sidhuvud, på alla flikar. Från sm visas i stället `TurHuvud` och `Turrad`.
- `hookar/useDinaTurer.ts` och `hookar/useNyTur.ts`: turerna man är med i och att skapa en ny.
