# Designriktning

Så här ser MinVandring ut från och med den nya riktningen (november 2026). Skissen finns i `Claude outputs/design-turoversikt/`. Huvudreferensen är `Dator-v3.html` (turens översikt på dator) och `Mobil-v2.html` (samma vy i mobil). Reglerna i CLAUDE.md under Design och UX gäller fortfarande och går före det här.

Riktningen blev ljusare och skarpare i slutet av november 2026, utifrån skisserna A "Skogsljus" och B "Mörkgrönt turhuvud" i `Claude outputs/riktning-mat/skisser/`. Matplaneringen är först att följa den.

## Bygger du X, använd Y

Läs den här listan innan du bygger en ny sida eller funktion. Skriv inga egna varianter av de gemensamma komponenterna. Testet `src/standarder.test.ts` stoppar egna sökfält, dialoger, överlägg, runda ikonknappar, hårdkodade färger och knappar utan hovring utanför `src/components/ui/`.

| Bygger du | Använd |
|---|---|
| En sida | `SidRubrik` överst, `Sektion` för varje del, `Flikrad` för sidans delar |
| En lista med saker man kan öppna | Kort (`Bildkort` på översikter) med `data-detalj`, och `DetaljVy` med en adressparameter via `useDetaljParam` |
| Rubriker för kategorier i en lista med utrustning | `Kategoriband`, det smala bandet i kategorins svaga ton med vikten eller antalet till höger |
| En länk till en sak utanför dess katalog | `DetaljLank`, som öppnar detaljvyn där man står |
| En läsvy med mycket innehåll (recept, guide) | `DetaljVy` med `stor`, och `SkrivUt` om den ska gå att skriva ut |
| Ett formulär eller ett val som öppnas | `Panel` med rubrik och huvudknappen i `fot`, till exempel `SakPanel` |
| En kort fråga | `Dialog` mitt på skärmen |
| Ett formulär som öppnas i sidan i stället för knappen (Ändra uppgifter, en etapp, en uppgift) | `useFokusTillbaka`, så att fokus går tillbaka till knappen, och `avbrytMedEscape` på formuläret. Första fältet har `autoFocus` |
| Ett datum | `Datumfalt`, aldrig `Input type="date"`. Den har alltid `min` och `max` (`DATUM_MIN` och `DATUM_MAX` i `datum.ts`), annars tar Chrome upp till sex siffror i året och hoppar aldrig till månaden. Ett eget `min` eller `max` går före, till exempel hemkomst efter avresa |
| Sök i en lista | `SokFalt`. I en katalog med filter: `Sokruta` med `Sokrad`, `Filterpanel` och `AktivaFilter` |
| Jämföra saker | `JamforKnapp` på kortet och i detaljvyn. `Jamforlist` och `Jamforvy` visar resten |
| Favoriter | `FavoritKnapp` (stjärnan), utan text på kort och rader och med text i detaljvyns fot |
| En knapp | `Button` eller `knappStil` på en länk |
| En knapp med bara en ikon | `IkonKnapp`, eller `ikonKnappStil` på en länk, med `yta` för vanlig yta, bild eller mörkgrön yta |
| En länk som står för sig själv | `textlankStil`. En textknapp med pil (Visa alla, Tillbaka): `textknappStil` |
| Siffror | `Nyckeltal` eller `Specrutor`, och `Framsteg` eller `Matare` för en andel |
| En lista med namn till vänster och vikt eller knapp till höger | `listbredd` (`src/lib/utils.ts`) på listan, så att det som hör ihop inte hamnar långt isär på dator, eller två kolumner (packlistan). Tal och enhet i text hålls ihop med `hallIhop` (`src/lib/texter.ts`) |
| Välja ett av två eller tre värden (Utseende, Visa i första hand) | `Segmentval`, där det valda är fyllt i primary. Byta innehåll på samma sida: `Delval` |
| Välja saker ur en lista med antal på raden | `Antalsval`: ett plus tills något är valt, sedan minus, antalet och plus (Lägg till utrustning) |
| Etiketter | `Bricka` |
| Bocka av något i en lista (inköpslistan) | `Avbockning`, den runda rutan, i en label med texten så att hela raden är tryckytan |
| Något som går att ångra en stund | `Angrarad` längst ner. `useAngra` när det redan är sparat (byt sak), `useBortagning` när det sparas först när tiden har gått |
| Tomt, laddar eller fel | `TomtLage`, `Laddar` med `Skelett` och `Laddfel` |
| Något som inte är byggt | `KommerSnart` med exempel ur `src/lib/exempeldata.ts` |
| Logik (vikt, mat, datum, text, sök) | Rena funktioner i modulens `logik/` (`src/moduler/<modul>/logik/`) med test bredvid, eller i `src/lib` när flera moduler använder dem. Datum i `src/lib/datum.ts`, texter som ska vara likadana i `src/lib/texter.ts`, sök i `src/lib/sok.ts` |

## Så ska det kännas

Det här ska alltid fungera. De gemensamma komponenterna sköter det, så det kommer med av sig självt när de används.

- Alla paneler har samma skal: samma form, kryss, animation och fot, med eller utan bild överst.
- Allt som öppnas har en animation både in och ut, och glider klart när det stängs.
- Arket i mobil går att dra ner och glider tillbaka om man släpper för tidigt.
- Bakåtknappen och Esc stänger det som är öppet.
- Fokus går tillbaka till det man tryckte på.
- Små svar när man gör något: bocken ritas och texten stryks (`Avbockning` och `stryks`), staplar glider (`Framsteg`), och markeringen i segmentflikarna glider till den valda fliken. Det som fylls eller växer när man kommer dit (vikten och maten i översikten, höjdkurvan, leden på kartan) gör det en gång, första gången det syns (`useSyns`). Under en halv sekund, utom leden. Ingen rörelse i Ny tur, inloggningen och inställningarna, och inget som bara tonas in när man rullar.
- "Minska rörelse" stänger av animationerna.
- Allt man kan trycka på har hovring, synligt fokus och minst 44 px tryckyta.
- Läsvyer som recept och Torka själv går att skriva ut med `SkrivUt`.
- Allt fungerar i ljust och mörkt läge och i 390 px utan sidscroll.
- Tomt läge, laddning och fel finns överallt där något hämtas.

## Känslan

Skandinavisk, lugn och naturnära, som en välgjord fjällkarta. Allt ska gå att läsa snabbt, i tältet med en hand eller vid datorn hemma.

## Sektioner i stället för likadana kort

- En sida är uppbyggd av sektioner (`Sektion` i `src/components/ui/`) med en rubrik, eventuellt en länk eller knapp till höger och innehållet under.
- En sektion är en vit yta med tunn kant på den nästan vita bakgrunden. Hierarkin kommer från storlek, placering och rubrik, inte från skuggor.
- Sektionerna får olika bredd på dator (en, två eller tre kolumner i rutnätet) beroende på hur mycket de innehåller. I mobil ligger allt i en kolumn.
- Inga tunga skuggor. Kanten är tunn (`border-border`).

## En huvudknapp per vy

- Varje vy har en enda fylld knapp (`bg-primary`) för det viktigaste man gör där, till exempel Öppna turen eller Lägg till utrustning.
- Står den på den mörkgröna ytan är den ljus (`knappStil({ variant: 'ljus' })`). Knappar med kant på den ytan är `kant-stark`.
- Övriga åtgärder är knappar med kant (`outline`) eller textlänkar.

## Siffror i rader med tunna avgränsare

- Nyckeltal (datum, antal dagar, vikt) visas i en rad med etikett över värdet och en tunn linje emellan (`Nyckeltal`).
- Inga stora siffror med liten etikett och färgtoning som dekoration. Siffran ska svara på en fråga man har.
- Inga mittpunkter mellan uppgifter (`4 dagar · 3 deltagare`). Varje uppgift får en egen plats, med en tunn linje emellan (`border-l border-border`, eller `border-yta-stark-linje` på den mörkgröna ytan).
- Listor med turer eller saker är tunna rader i en ruta med kant, med en linje mellan raderna, inte ett kort per rad.

## Former

- Allt är rundat, och radierna ligger som variabler i `src/index.css`. Använd dem, aldrig egna värden.
- `rounded-knapp` (12 px): knappar och fält.
- `rounded-ruta` (16 px): mindre rutor i en yta, till exempel en måltid, och rutor med en lista av rader.
- `rounded-yta` (20 px): sektioner, paneler, kort och den mörkgröna ytan.
- `rounded-full`: brickor, avatarer och förloppslister.
- `rounded-md` och `rounded-lg` är samma som `knapp` och `yta`, så att äldre klasser följer med. Använd de nya namnen i ny kod.

## Bildkort och sökfält

- Kort med bild på översiktssidorna (turkortet, turens översikt, Mina matplaner, recepten och tipsen) använder `Bildkort` (`src/components/ui/bildkort.tsx`). Brett kort: texten till vänster och bilden till höger (40 procent) med en båge i kortets färg. Smalt kort: bilden överst, 200 px, som tonar ut mot texten. Kort som går att trycka på lyfts vid hovring och fokus.
- Alla sökfält använder `SokFalt` (`src/components/ui/sokfalt.tsx`) med samma utseende som i Matkatalogen. Skriv inga egna sökfält.
- Mitt förråd har ett ljust sökfält för de egna sakerna på samma rad som Filter, sortering och Viktöversikt, som är ikoner i mobil. Under raden står Lägg till utrustning, som öppnar panelen med katalogsöket överst. Den är ensam och fyller bredden i mobil. Katalogfältet får fokus först när man trycker i det. Raden med antal saker, kategorier och totalvikt står längst ner på sidan, med "minst … · 3 vikter saknas" när vikter saknas. Granska vikter ligger i Filter.
- Förrådets lista har ett kort per kategori (`Kategoridel`): ikon, namn, antal, vikt och pil. Korten är infällda från start, om man inte har valt Utfällda. En sökning eller ett filter visar alltid träffarna. En rad (`Sakrad`) är en enda knapp på minst 48 px (44 px på dator) med namnet, storleken och antalet dämpat efter namnet, och vikten i en egen spalt till höger. ≈ står bara vid uppskattade vikter. Allt annat om saken står i dess vy, och en anteckning syns som en liten ikon. Sakerna grupperas efter sort (kläderna efter plaggtyp, annat efter underkategori), och varje grupp har alltid en underrubrik, också när kategorin bara har en sort. Underrubrikerna ser likadana ut: 13,5 px, halvfet, skogsgrön, på ett band på cirka 30 px i en mycket svag ton av kategorins färg (`ton` i `kategorifarg.ts`) över hela kortets bredd. En grupp med flera saker visar antal och vikt i samma kolumner som raderna, en med en sak bara namnet. Är listan bred får underkategori, variant och antal egna kolumner. Det styrs av listans bredd och inte skärmens, eftersom sidomenyn tar plats.
- Egna kök har samma kort (`Listkort`) och rader (`Listrad`) som sakerna: köket, hur många delar det har och vikten. Att markera ett kök markerar alla delar, och ett streck i kryssrutan betyder att bara några är markerade.
- Kryssrutorna i förrådet syns bara i markeringsläget, i spalten under pilen, så att inget flyttar sig. Det startas med Markera ovanför listan eller ett långt tryck på en rad, och avslutas med Avbryt.

## Två accentfärger: rost och hjortron

- Grönt (`primary`) bär appen. Resten är neutralt.
- Rost (`accent`), som ledkrysset på en fjälled, är för det man ska lägga märke till: det som saknas, nedräkningen, aktiv flik.
- Dagvyns huvud är symmetriskt: föregående dag till vänster, nästa till höger, rubriken centrerad i mitten med etappen och etiketterna under. Vanliga dagar har årstidsbilden över hela bandet med en mörkgrön ton som är kraftigast bakom texten och svagare mot kanterna.
- Maten på översikten är en egen grön yta (`primary-soft`) direkt under kartan, med samma form som Turen i korthet: ett stort tal, en knapp till nästa måltid och en ruta per dag. Bara det som är klart är fyllt, och rätternas namn står på fliken Mat.
- Matsedeln är en yta med en linje mellan dagarna, utan ramar runt måltiderna. En tom måltid är ett grått plus. Rost står bara i en påbörjad dag, och det vanliga (alla äter, alla delar) skrivs inte ut.
- Reservdagen har en mörk skiffer-blågrå ton (`reserv`, med `reserv-foreground`, `reserv-muted`, `reserv-chip`, `reserv-etikett`, `reserv-soft` och `reserv-linje`): bandet i dagvyn utan bild, bandet bakom dagnamnet i rutnätet och rubriken i mobil, och streckade kanter och en blå yta på kolumnerna och rutorna. Den visar aldrig något i rost.
- Hjortron (`hjortron`) är för möjligheter och det positiva: tips, vinster och att lägga till något. Den får också användas för sidans viktigaste siffra och för små markeringar: ikonen i huvudknappen (`hjortron-ikon`), det aktiva antalet i en flik och den korta linjen under en rubrik. Den används sparsamt, aldrig som text eller signal på ljusa ytor.
- I praktiken är hjortron oftast bara två saker på en sida: siffran på den mörkgröna ytan (till exempel "12 måltider saknas" eller en förloppslist) och plustecknet i huvudknappen.
- Hjortron är aldrig text på ljusa ytor. Den används som fyllning (en prick, `bg-hjortron-soft`) eller som text på den mörkgröna ytan (`yta-stark`). Text på `hjortron-soft` är `hjortron-strong` eller `foreground`, och `hjortron-strong` går också som text på ytorna.
- Använd aldrig fler signalfärger. Fel visas med `destructive`.
- Kategorifärgerna (`kat-*` och `katmarke-*`, nio dova nyanser ur fjällnaturen) hjälper en att hitta i utrustningen och betyder aldrig något. De finns bara i kategorins huvud, aldrig på raderna under. I ljust läge har huvudet färgen och ikonen står i hjortron på en skogsgrön cirkel, vilket är det enda undantaget från att hjortron finns på högst ett par ställen. I mörkt läge har huvudet en djup ton av färgen och ikonen är mörk på en ljus cirkel i samma färg. De varma tonerna är dämpade där, eftersom de annars blir bruna. Närliggande kategorier delar färg. Vilken som har vilken står i `kategorifarg.ts`. Än så länge används de bara i Mitt förråd.

## Typsnitt

- Rubriker i Fraunces (`font-heading`), vikt 600, med teckenavstånd −0.02em på stora rubriker och −0.01em på mellanrubriker.
- Text, knappar, formulär och etiketter i Inter (`font-sans`).
- Montserrat bara i logotypen (`font-logo`).
- Alla tre laddas lokalt från `@fontsource-variable` i `src/main.tsx`.
- Siffror som ska jämföras (vikter i listor och summor) har tabellsiffror (`tabular-nums`).

## Vita ytor på nästan vit bakgrund

- Bakgrunden är nästan vit (`background`, #f7f8f5). Ytorna är vita (`card`) med en tunn kant (`border-border`). Kanten skiljer ytan från bakgrunden, inte en skugga.
- I mörkt läge är bakgrunden nästan svart och ytorna mörkgröna, med samma kanter och former.

## Mörkgrön yta för det viktigaste

- Den mörkgröna ytan (`bg-yta-stark`, eller `Sektion` med `variant="stark"`) används för det viktigaste på sidan, högst en eller två saker per sida, till exempel nästa tur eller turens huvud på fliken Mat. Den drar blicken, så den ska användas sparsamt.
- Text på ytan är `yta-stark-foreground` och `yta-stark-muted`. Linjer och spår är `yta-stark-linje`. Siffran som betyder mest står i hjortron.

## Ljust och mörkt läge

- Ljust läge är Fjällskog och mörkt läge är Polarnatt. Färgerna ligger som variabler i `src/index.css`.
- Allt ska fungera i båda lägena. Använd bara färgvariablerna, aldrig hårdkodade färger.
- Man väljer Ljust, Mörkt eller Som enheten under Utseende i Inställningar. Valet sparas på kontot (`profiler.tema`) och gäller på alla enheter. Före inloggning och tills profilen har hämtats gäller enhetens val. Status för läget och valet står i `docs/funktioner.md`.

## Planerade delar

- Det som inte är byggt får visas som det kommer att se ut, med etiketten ”Kommer snart” (`KommerSnart`), så att vi själva ser vad som är på riktigt.
- Exempelinnehållet ligger samlat i `src/lib/exempeldata.ts`, aldrig i databasen, och tas bort när modulen byggs på riktigt.
- Funktionerna och deras status finns i `docs/funktioner.md`.

## Text

- Meningsstart med versal, inga versaler i etiketter och inga tankstreck som paus.
- Knappar säger vad som händer: ”Bjud in”, ”Spara namn”.

## Mönster: en variant var

Från designinventeringen i november 2026. Utseendet på komponenterna bestäms i resten av det här dokumentet. Här står vilken komponent som används var. Den korta listan står överst under "Bygger du X, använd Y".

### Sidhuvud

- Varje sida med en lista eller en vy har `SidRubrik`, med sidans knappar i `knappar`. Det gäller också Mitt förråd.
- Turen har sitt eget huvud (`TurHuvud`), eftersom den visar en sak och inte en lista.
- I mobil börjar innehållet så högt upp som möjligt. I en tur står namnet, datumen och pilen tillbaka till Mina turer i sidhuvudet i stället för logotypen (`Turtopp`), på alla turens flikar.

### Avsnitt

- En del av en sida är en `Sektion` med en h2. Rubrikens storlek ändras inte per sida.
- Det korta strecket under en rubrik finns bara på startsidan och är hjortron.

### Flikar

- **Byta del av en sida:** `Flikrad`. Det gäller turens delar, Matplaneringens delar och förrådets delar. Flikarna är text på en tunn linje, och den aktiva har en rostfärgad linje under sig, i mobil och på dator. I mobil sitter raden ihop med sidhuvudet i full bredd (`topp`), med 14 px text så att fem flikar får plats från 360 px. På smalare skärmar går den att svepa och skrollas fram till den aktiva. En del som inte finns än står med ”Snart” och går inte att öppna. Från sm är turens delar en segmentrad (`segment`): en ikon per flik på en tonad bana, den aktiva fylld i primary, och en liten prick i rost när något i fliken behöver göras (samma steg som Nästa steg). Den står i turens verktygsrad med Skriv ut, Bjud in och Ändra och följer med när man skrollar. Översikten har det stora turhuvudet med bilden, de andra flikarna från sm en smal mörkgrön turrad med namn, datum och Byt tur. I mobil är turens flikar samma textflikar som på de andra sidorna, med pricken kvar.
- **Filtrera en lista:** runda knappar med `role="tab"`, som Kommande och Tidigare i Mina turer.
- **Välja ett värde:** `Segmentval`, som Utseende och Visa i första hand. Det valda segmentet är fyllt i primary med vit text (mörk text i mörkt läge).
- **Antal i en flik:** `FlikAntal`, en liten prick i hjortron. Aldrig ”(2)”. Mitt, Gemensamt och Hela gruppen i turens packlista är ett `Segmentval` utan antal, med en kort förklaring under.
- **Menyn:** samma fem sidor i sidomenyn på dator och i bottenmenyn i mobil (`MENY` i `src/lib/meny.ts`). En sidas delar står som flikar på sidan (`Sidflikar`, `UNDERSIDOR`) och inte i menyn. En ny del av appen blir en flik eller en del av en sida, inte ett nytt val i menyn, och det som inte är byggt står inte i menyn.

### Knappar

- **Fylld knapp:** en per vy, för det viktigaste man gör där. Lägger den till något har den ett plus i hjortron (`text-hjortron-ikon`).
- **Knapp med kant (`outline`):** övriga åtgärder.
- **Textknapp med plus (`ghost` i primärfärg):** för att lägga till något inne i en lista, som ”+ Lägg till” i dagkorten och kategorierna under Fyll på fler kategorier.
- **Röd text:** bara för att ta bort något som inte går att få tillbaka.
- **Ikonknapp:** `IkonKnapp` eller `ikonKnappStil`, rund och 44 px, med `yta` (`vanlig`, `paBild` eller `mork`). Alltid med `aria-label`.
- **Textlänk och textknapp:** `textlankStil` för en understruken länk som står för sig själv, `textknappStil` för Visa alla och Tillbaka med pil.
- **Hovring:** allt man kan trycka på byter färg vid hovring, också ikonknappar, stjärnor och länkar. Kort som går att öppna lyfts (`lyft`). Hovringen visas bara med mus. Fokusringen syns alltid med tangentbordet.

### Brickor

- `Bricka`, alltid rund: grå (`gra`) för fakta (storlek, typ, kost, roll), rost (`rost`) för det man ska lägga märke till (avfärd, det som saknas), hjortron (`hjortron`) för det positiva (det man har, mest energi).
- Den stora storleken (`stor`) finns bara i turens huvud och på turkortet.
- ”Kommer snart” (`KommerSnartEtikett`) och ”Snart” (`Snart`) är egna, med streckad kant. ”Snart” används där det är trångt, som flikar.
- Granskningsmärket (`Granskad`) är en liten bricka med bock och texten ”Granskad”, sist i brickraden ovanför rubriken i detaljvyn och på produktkorten. Den högre nivån (stickprov) har fylld bakgrund, den lägre en ram i primärfärgen. Ett tryck visar nivån och datumet på en egen rad under brickorna. Brickan är liten, men tryckytan är 44 px hög. Inne i en annan knapp, som en rad i Mitt förråd, används `GranskadBricka` utan förklaring.

### Tomt läge, laddning och fel

- **Tomt läge:**
  - `TomtLage` kompakt för en del av en sida och stor för en hel sida utan innehåll.
  - Förrådets streckade rutor med plus är för de tunga sakerna som saknas.
- **Laddning:** `Laddar` med `Skelett` i samma form som innehållet. Texten för skärmläsare börjar med ”Hämtar”. En rad text räcker bara för något som tar ett ögonblick.
- **Fel när något inte gick att hämta:** `Laddfel` med texten ”Det gick inte att hämta … Kontrollera uppkopplingen och försök igen.” och knappen ”Försök igen”. Knappen saknas bara där man kan stänga och öppna igen, som i en panel.

### Formulär och paneler

- `DetaljVy` för en sak man har tryckt på i en lista för att läsa om den: en produkt i Utrustningskatalogen, en sak i Mitt förråd, en påse i Matkatalogen och ett av MinVandrings recept. Bilden står överst (en platta i `bg-muted` med kategorins ikon när bild saknas), sedan brickor, rubrik, undertitel, `Nyckeltal`, beskrivning och det som hör till sorten, och en fylld huvudknapp i foten. I mobil ett ark som täcker nästan hela skärmen och stängs med ett drag nedåt, på dator en panel 560 px bred, 12 px från kanterna. Ett klick på ett annat kort bakom byter innehållet på dator. Den öppna saken står i adressen (se Adressparametrar nedan), så att bakåtknappen stänger vyn. Korten har attributet `data-detalj`. I mobil, och i den stora vyn under lg, ligger bilden i det som scrollar: den glider upp, tonas ut och krymper lätt, och när den har passerat visas en smal fast rad med namnet. Krysset och handtaget ligger fast överst, och draget för att stänga fungerar högst upp. Krysset är en diskret rund knapp, och vid öppning får dialogen fokus, inte krysset. Bara plattan med ikon är 170 px hög i mobil. Foten har luft för safe-area på iPhone. Det som läses mer än det jämförs, med långt innehåll och steg (recept och Torka själv), öppnas med `stor`: från lg en ruta mitt på skärmen, `min(80rem, 85vw)` bred och 90 % av höjden, med bilden i en fast kolumn till vänster (40 %, eller 30 % när bild saknas) och innehållet till höger, cirka 70–75 tecken per rad. Recepten har där en hög bild (2:3, `-stor` från `npm run receptbilder`) som visas hel (`object-contain`) och centrerad på `bg-receptyta`, samma färg som bildens kant, så att den aldrig beskärs och ingen kant syns. Korten och arket under lg använder de breda bilderna. En sak man väljer mellan andra (produkt, påse, vara, livsmedel, sak) öppnas i den vanliga panelen, så att listan syns bredvid. Mindre skärmar får samma ark. En vy som ska gå att skriva ut får knappen `SkrivUt` med kant, som skriver ut bara innehållet.
- Jämförelsen (`Jamforvy`) i samma skal som detaljvyn men bred (`Panel` med `bred`): cirka 900 px på dator och ett ark över hela höjden i mobil. Huvudet med de två kolumnerna (namn, tillverkare, Byt och kryss) står fast överst. Raderna har samma egenskap på samma plats, med etiketten i en egen kolumn på dator och ovanför värdet i mobil. Lika värden och "Inte angett" står svagare, och den som är bäst på en rad får en `Bricka ton="hjortron"` ("Lättast", "Mest energi"). Foten har en knapp med kant under varje kolumn. Det man har valt visas i jämförelselisten (`Jamforlist`), fast längst ner ovanför menyn i mobil och nere till höger på dator.
- Ett tryck på en sak öppnar detaljvyn där man står, aldrig i katalogen. En påse, vara, ett livsmedel eller ett av MinVandrings recept i till exempel skafferiet eller på Hem länkas med `DetaljLank`, som lägger samma parameter som katalogen (`?pase=`, `?vara=`, `?livsmedel=`, `?recept=`) på sidan man är på. `DetaljerDarManStar` i ramen visar vyn, och bakåtknappen och krysset stänger den så att man står kvar. På sakens egen katalogsida visar katalogen vyn själv.
- När en dialog stängs, hur det än sker, glider arket ner i mobil och panelen ut åt höger på dator på 220 ms medan slöjan tonas bort. En ruta mitt på skärmen tonas och krymper lite. Med ”minska rörelse” försvinner den direkt. Det sköts av `Dialog` (`src/components/ui/utgang.ts`), så alla paneler får det. Slöjan bakom alla dialoger och paneler har från md en lätt oskärpa (5 px), som tonas in och ut med slöjan. I mobil är den bara mörk. Knapparna i foten står i samma ordning överallt: huvudknappen först till vänster och övriga efter.
- `Panel` för det som öppnas för att fylla i eller välja, till exempel Lägg till utrustning, en egen rätt och filtret. Knapparna står fast i panelens fot. Alla paneler har samma skal som detaljvyn: ett ark nerifrån i mobil, och från md en ruta 12 px från kanterna med `rounded-yta` och skugga, med samma in- och utgång, samma runda kryss, samma oskärpa bakom slöjan och luft för safe-area i foten. Vid öppning får dialogen fokus, eller fältet med `data-autofokus`. I mobil har alla paneler handtaget och stängs med ett drag nedåt, för formulären på rubrikraden. Foten är till för huvudknappen: en Stäng eller Avbryt som gör samma sak som krysset står aldrig där, och utan huvudknapp har panelen ingen fot. Formulär i en panel (till exempel `SakPanel`) har fälten i innehållet och Spara i foten. Är något ifyllt som inte är sparat frågar panelen "Slänga det du har skrivit?" i foten innan den stängs (`usePanelvakt` och `andrat` på `Panel`). Ett formulär som inte ligger i en panel sparar ett utkast på telefonen (`useUtkast` och `Utkastrad`).
- `Dialog` mitt på skärmen bara för korta val och frågor.

### Adressparametrar

Det som är öppet och det som är filtrerat står i adressen, så att bakåtknappen stänger och en länk visar samma sak.

- **Detaljvyn:** `?produkt=` (Utrustningskatalogen), `?sak=` (Mitt förråd), `?pase=`, `?vara=`, `?livsmedel=` och `?torka=` (Matkatalogen), `?recept=` (MinVandrings recept). Öppnas och stängs med `useDetaljParam`, och länkas med `DetaljLank`. Påse, vara, livsmedel och recept öppnas där man står (`DetaljerDarManStar`).
- **Turens flik Mat:** `?del=inkop` (Inköpslista), `?dagen=2` (dagvyn, `r1` för Reservdag 1) och `?dagen=2-lunch` (dagvyn med lunchen markerad, och i mobil bladet för lunchen), båda med `useDetaljParam`, `?dag=` (dagen som visas i mobil, `turen` för Hela turen) och `?visa=` (personen i personfiltret, deltagarens id). De äldre `#inkopslista`, `?min=1` (den inloggade i personfiltret), `?ruta=2-lunch` och `?dag=2&maltid=lunch` skrivs om till dem.
- **Turens flik Packning:** `?ordning=tyngst` (Planera, annars per kategori), byts med `replace`. `?lage=planera` och `?lage=packa` (utan parametern gäller det man valde senast i turen på enheten, och annars Packa från två dagar före avresan, så en länk till något i ett av lägena ska ha den, se `packningsAdress`), byts med `replace`, och `?saknas=1` (Det gruppen behöver), `?barmat=1` (Vem bär maten, också från matfliken med `vemBarMatenAdress`; den äldre `#vem-bar-maten` skrivs om hit), `?gas=1` (Gas till köket) och `?rad=` (saken som är öppen i Planera, `RadPanel`), `?valj=` (katalogen för den öppna raden, `ValjSak`) och `?vikt=1` (startvikten och det tyngsta, `ViktPanel`, i mobil), alla med `useDetaljParam`.
- **Turens flik Etapper:** `?dag=3` (dagen som är vald i etappvyn, bakåtknappen går till hela turen), `?led=Padjelantaleden` (Planera efter leden, `Ledplanering`) och `?natt=3` ovanpå (var man sover dag 3, i samma panel), alla med `useDetaljParam`. Klar på natten går ett steg tillbaka till förslaget, och krysset stänger allt.
- **Jämförelsen:** `?jamfor=1`.
- **Filter och sortering:** `?grupp=` (kommaseparerad), `?bra=`, `?favoriter=1`, `?marke=`, `?ordning=`, i Matkatalogen `?del=`, `?maltid=`, `?flik=`, `?kategori=` och sökordet `?sok=`, och i Utrustningskatalogen `?kategori=` och `?sort=`. Filter byts med `replace`, så att bakåtknappen inte går igenom varje val.
- **Ny tur:** `?ny=1` öppnar Ny tur där man står (Hem, sidomenyn, Mina turer och Ny tur med gruppen på Vänner, som också lägger till `?grupp=`). Rutan är en `Panel` med `mitten` och `stor` (från lg lika bred som recepten och så hög som innehållet, utan bild), med namnet, platsen, datumen eller antalet dagar och vännerna i innehållet och Skapa tur i foten, och öppnas och stängs med `useNyTur`, som bygger på `useDetaljParam`. Bakåtknappen, Esc och krysset stänger den och man står kvar.
- **Ändra turen:** `?andra=1` (Ändra i turens huvud) och `?datum=1` (Välj datum i Nästa steg, bara avresa, hemkomst och vandringsdagar) öppnar `AndraTurPanel`, en `Panel` med `mitten` och `liten` (smal och så hög som innehållet) med Spara i foten, där man står i turen. Öppnas och stängs med `useDetaljParam`.
- **Omröstningar på turens översikt:** `?omrostning=ny` (`NyOmrostningPanel`) och `?anvand=` (alternativets id, Välj datum med omröstningens datum ifyllda), båda med `useDetaljParam`.
- **Efter turen på turens översikt:** `?efterat=1` (`EfterTurenPanel`, de tre frågorna), med `useDetaljParam`. Hem länkar dit med `efteratAdress`.
- **Övrigt:** `?tur=` väljer turen när ett recept ska läggas i en tur och `?vidare=` är sidan efter inloggning.
- En ny parameter läggs till här.

### Jämför

- Jämför finns för det som har en katalog: produkter i Utrustningskatalogen, påsar, varor och livsmedel i Matkatalogen. I Mitt förråd jämförs saker från katalogen.
- Knappen (`JamforKnapp`) står på korten i katalogerna och i detaljvyns fot, men inte på raderna i förrådets lista.
- Egna saker och egna rätter har ingen Jämför, eftersom de saknar uppgifterna som jämförs.

### Favoriter

- Stjärnan (`FavoritKnapp`) är personlig: bara man själv ser sina favoriter, även i en tur man delar.
- Den står utan text på kort och rader (`yta="paBild"` på en bild) och med texten "Favorit" eller "Gör till favorit" bland knapparna i detaljvyn. Där den är det viktigaste man gör i vyn är den fylld (`variant="default"`).
- Stjärnan är fylld i hjortron när saken är en favorit.
- Katalogerna har filtret Favoriter (`?favoriter=1`), och Skafferiet visar favoriterna för sig.
- Formulär i sidan där man ändrar något som redan syns: en sak i förrådet, turens uppgifter, sitt namn.
- En panel har en enda Spara. Det som annars vore en andra sparknapp är en kryssruta i formuläret, som Spara också som recept.
- Rubriken i en panel har samma färg som övriga rubriker.

### Källor i matdelen

- Butiksvaror, MinVandrings recept, Torka själv och livsmedel visar inga källor och inga länkar bort i korten och detaljvyerna. Butikens namn och pris får stå som vanlig text, med butikens riktiga namn (till exempel ICA) från `src/lib/butiker.ts`. En okänd butik visas inte, bara priset.
- Påsarna (frystorkat) visar sin källa i vyn: tillverkarens sida och butiken där priset kommer ifrån, under Finns hos.
- Texterna i Torka själv hänvisar inte till en källa, utan säger det som gäller.
- Sidan Källor (`/kallor`), länkad från sidfoten bredvid Integritetspolicy, har bara Livsmedelsverkets livsmedelsdatabas med licensen CC BY 4.0, som licensen kräver.
- Utrustningen behåller Finns hos med tillverkarens eller butikens sida.

### Ord

- **”Tur” i appen.** ”Vandring” bara i marknadsföringen (startsidan) och om själva vandrandet (”Allt du äger för vandring”).
- **”Inget datum”** när en tur saknar datum. ”Inte angett” bara i formuläret med turens uppgifter.
- **”Vandringsdagar”** i raderna med datum, eftersom det är samma tal som i turens huvud.
- **”Ta bort”** överallt, utom ”Radera turen”, där allt försvinner för alla.
- **”Ny …” skapar något** (Ny tur, Nytt recept, Ny egen rätt, Ny egen sak). ”Skapa egen produkt” i Mitt förråd är undantaget, för att den ska synas bredvid katalogen. **”Lägg till …” väljer något som finns** (Lägg till utrustning, Lägg till i måltiden).
- **”Hämtar …”** när något laddas.
- **Fel när något inte gick att göra** säger vad och samma råd: ”Det gick inte att spara. Kontrollera uppkopplingen och försök igen.”
- **”Skafferi” och ”förråd” med ”ditt”** i felmeddelanden och laddtexter, som ”dina turer” och ”dina recept”.
- **”Kom ihåg till nästa tur”** på sidan, och ”Kom ihåg” på fliken i Mina turer.
