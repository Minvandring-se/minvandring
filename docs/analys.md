# Analys: Förrådet, Packlistan och samspelet

Etapp 1 av 3. Gäller `main` vid commit `2d948b2`, 22 december 2026. Ingen kod, databas eller design är ändrad.

**Så är påståendena märkta**

- **[Testat]** Provat i appen, lokalt med påhittade data
- **[Kod]** Läst i koden eller migreringarna
- **[Bedömning]** Min egen slutsats
- **[Hypotes]** Behöver prövas med användare

**Saknas i underlaget:** punkterna under "Problem vi märkt på riktiga turer" var inte ifyllda. Prioriteringen bygger därför på test och kod, inte på era erfarenheter, och kan ändras när de kommer.

**Ändrat sedan dess:** #297 kom in i `main` samma morgon och löser flera punkter om förrådets topp i avsnitt 3: de två gröna knapparna, blocken före första saken, den framhävda totalvikten och sorteringen som klipptes av. Avsnittet beskriver läget före #297.

## Sammanfattning

Grunden är bra. Det går snabbt att fylla förrådet från katalogen, viktberäkningen är genomtänkt och gamla turer skyddas från ändringar. Problemen sitter i packlistan: den ligger långt ner på sidan, raderna går knappt att ändra och den klarar inte dålig täckning. En sak i förrådet är inte heller kopplad till raderna i packlistorna, så varje ändring görs för hand på flera ställen.

De tio viktigaste problemen, i prioriterad ordning:

| # | Problem | Belägg |
|---|---|---|
| 1 | Packlistan börjar 1,7 till 2,5 skärmar ner i mobilen | [Testat] |
| 2 | Avbockning kräver nät, och snabba tryck tappas vid långsam uppkoppling | [Testat] |
| 3 | En egen rad i turens packlista går inte att ändra, bara ta bort | [Testat] [Kod] |
| 4 | Sökning på "sovsäck" eller "ryggsäck" i det egna förrådet missar allt som inte har ordet i namnet | [Testat] |
| 5 | "Alla har var sin" ger hela gruppen min modell och min vikt | [Testat] |
| 6 | Den färdiga listan ger 33 egna rader utan vikt, som fylls i en och en | [Testat] |
| 7 | Jämför använder katalogens vikt även när man har vägt sin egen sak | [Testat] |
| 8 | Ingen koppling mellan en sak i förrådet och raderna i packlistorna | [Kod] |
| 9 | Storlekar och versioner av samma modell får samma namn | [Testat] |
| 10 | Tre vägar för att återanvända en packlista, och ordet betyder två saker | [Bedömning] |

Nummer 4, 7 och märkeslistan i avsnitt 2 är rena fel. De är rättade i grenen `rattar-sok-jamfor-marken`, 22 december 2026. Texten nedan beskriver hur det var före rättningen.

## 1. Nuläge

### Så hänger det ihop [Kod]

```
produkter (katalog, 4 240 rader)
   | kopieras, produkt_id sparas
forradssaker (privat)
   | kopieras, ingen koppling tillbaka
packrader + packstatus (turen, syns för alla)   <-- kopieras åt båda hållen -->   packmallar (privata)
```

- **Packlistan** (`packrader`) hör till turen. En rad är min egen, gemensam eller något alla har var sin av. Bocken och ens egen modell ligger i `packstatus`.
- **Packlistor** (`packmallar`) är privata listor att lägga i en tur. MinVandrings tre färdiga listor ligger i `startmallar.ts`.

Raderna minns bara `produkt_id`, inte vilken sak i förrådet de kom från. Egna saker utanför katalogen känns därför bara igen på namnet (`iPacklistan`, `packlista.ts:254`).

### Det som fungerar bra och bör bevaras

- Fem katalogprodukter lades in med nio tryck, och en egen sak med fyra. Panelen står öppen mellan sakerna. [Testat]
- Saknad vikt räknas aldrig tyst som noll: "minst 12,34 kg, 1 vikt saknas". [Testat]
- Basvikt, förbrukning, mat och det man har på sig hålls isär. [Kod]
- Gamla turer ändras inte när förrådet ändras. [Testat]
- Borttagning i förrådet går att ångra i tio sekunder. [Testat] [Kod]
- Förrådet är privat, och andra ser bara det som lagts i turen. [Kod]
- Förrådet med 220 saker laddade på ungefär en sekund. [Testat, bara lokalt]

## 2. Användarupplevelse

### Flödena

Tryck räknas i mobil, 390 px. Skrivna tecken och val i mobilens tangentbord ingår inte.

| Flöde | Resultat | Förenkling |
|---|---|---|
| Fem första produkterna | 9 tryck. Fungerar bra, men träffarna börjar cirka 570 till 770 px ner på en skärm på 844 px, så tangentbordet lär täcka dem | Sökfältet överst, filter bakom en knapp |
| Sak som saknas i katalogen | 4 tryck. Bra | Visa "Lägg till egen: Grannens tarp" direkt i det tomma sökresultatet |
| Förråd med 220 saker | 20 900 px, 25 skärmar. Hopfällda kategorier öppnas igen vid omladdning | Fungerande sök, hopfällt läge som sparas |
| Första packlistan | 2 tryck med färdig lista, men 33 egna rader utan vikt. Minst 2 tryck till per rad | Föreslå min sak när förrådet bara har en av sorten |
| Packlista ur förrådet | Alla 220 saker i en lång bokstavsordnad lista, utan kategorier eller filter | Samma kategorier och sök som i förrådet |
| Lägga till flera | 6 tryck för tre saker. "Lägg till i packlista" gör inget förrän man har markerat något | Ta bort knappen, låt den fasta raden räcka |
| Duplicera en packlista | Kopiera turen tar 2 tryck, men ligger 4 400 px ner i översikten | Erbjud "Börja från en tidigare tur" i en tom packlista |
| Två veckors vandring | Med mat för 14 dagar hamnar packlistan 2 120 px ner | Egen plats för maten |
| Byta tält | 5 tryck och en sökning: ta bort, bekräfta, öppna, välj, lägg till. Bocken försvinner | "Byt" på raden, med viktskillnaden för varje alternativ |
| Optimera vikten | Går inte att sortera raderna på vikt. Basvikt per kategori är hopfälld | Sortering på vikt, och Byt som ovan |
| Packa hemma | 5 rader per skärm, framsteget syns bara högst upp | Eget packläge |
| Ändra en vikt | Förrådet ändras, packraderna inte. Inget sägs om det | Fråga om kommande turer ska uppdateras |
| Ta bort utrustning | Raderna i turerna finns kvar, vilket är rätt. Inget sägs om det | "Ligger kvar i 2 turer" i ångraraden |

Resultaten är [Testat], utom sorteringen i Optimera vikten som är [Kod]. Förenklingarna är [Bedömning].

### Felen bakom

**Sök i förrådet.** Sökningen läser namn, märke, version och anteckning, men inte kategori eller sort (`forradslista.ts:103`). Testförrådet hade fem sovsäckar, fyra ryggsäckar och fyra tält. De hette märke och modell, som sakerna från katalogen gör. "Sovsäck" och "ryggsäck" gav noll träffar, och "tält" gav två tillbehör men inget tält. I packlistans väljare är det sämre, eftersom den bara läser namnet (`LaggTillUtrustning.tsx:70`). [Testat] [Kod]

**Avbockning.** Varje bock skickar tre anrop: en sparning och sedan hela listan igen. Rutan ändras först när allt är klart, och alla rutor är låsta medan det sparas (`TurPackning.tsx:120`). Med 400 ms fördröjning per anrop tog det cirka 0,9 sekunder, och av fem tryck med 300 ms mellanrum sparades tre. Utan nät studsar bocken tillbaka med ett fel, och efter omladdning visas inte listan alls. [Testat]

**Vikten i Jämför.** Ett tält på 3,75 kg i katalogen fick egen vikt 1,999 kg. Jämför visade ändå 3,75 kg och gav märket "Lättast" till det andra tältet, på 2,27 kg (`jamfor.ts:148`). [Testat]

**Märken i katalogsökningen.** Märkeslistan bygger på högst 500 produkter (`ProduktSok.tsx:58` och `111`). I testet visade Skor 30 av 38 märken och Kläder 42 av 59. HOKA, KEEN och La Sportiva saknades bland skorna. Märkena går att nå med textsökning. Vilka som saknas kan skilja sig i produktion. [Testat]

**Samma namn.** Sovsäcken Fjällräven Abisko Three Seasons i två storlekar blir två likadana rader, med bara vikten som skillnad. När den ena lades i packlistan märktes båda "Finns i listan". 655 modeller i katalogen har flera versioner. [Testat] [Kod]

**Dubbletter.** Samma packlista två gånger gav 130 rader av 65. Panelen förklarar det i förväg, men appen frågar bara om nio utvalda sorter, inte om till exempel sovsäck (`packlista.ts:36`). [Testat] [Kod]

## 3. Visuell granskning

Färger, typsnitt och ton är genomarbetade och bör vara kvar. Problemen gäller ordning och mängd, inte stil. [Bedömning]

### Packlistan

- **Ordningen är fel.** Startvikt, Vem bär maten, Det gruppen behöver och Gas till köket ligger före listan. Listan börjar 1 460 px ner när den är tom, 1 818 px med färdig lista och 2 120 px med mat. På dator är det 1 313 px. [Testat]
- **Raderna är höga och säger lite.** Varje rad har en extra rad med "Du" i vyn Min packning, där allt redan är mitt. 65 rader blir 11 skärmar. [Testat]
- **Krysset för att ta bort finns på varje rad**, även när man packar. Det drar blicken och ligger nära det man trycker på. [Testat]
- **Texter för grupper visas för den som går ensam:** "Alla har var sin. 0 av 1 har packat". [Testat]
- **Startvikten är liten och tät.** Fem uppgifter står i en löpande mening, trots att det är den siffra en erfaren vandrare letar efter. [Bedömning]

### Förrådet

- **Två lika starka gröna knappar**, Lägg till utrustning och Lägg till i packlista. Er egen riktlinje säger en huvudknapp per vy. [Testat] [Kod]
- **Fyra block före första saken:** rubrik med knapp, viktrutan, den gröna sökytan och packlistknappen. I mobilen syns en och en halv sak innan man rullar. [Testat]
- **74 kg totalt är framhävt** men besvarar ingen fråga man har inför en tur. [Bedömning]
- **Siffrorna säger emot varandra.** Sidan visar 220 saker, Viktöversikt 235, eftersom den ena räknar rader och den andra antal. Viktöversikt saknar dessutom ≈ trots uppskattade vikter. [Testat]
- **Sorteringen klipps av** till "Tyngst för" när ett filter är på. [Testat]

### Tillgänglighet och konsekvens

- Tryckytorna är minst 44 px, med ett undantag: filterknappen i förrådet är 42 px bred. [Testat]
- Mörkt läge fungerar, men packlistans kryssrutor är webbläsarens egna och ser annorlunda ut än förrådets. [Testat]
- `docs/funktioner.md` säger att förrådet har rutnät. Valet finns i logiken men används inte av sidan. [Kod]

### Kan tas bort helt [Bedömning]

1. Knappen "Lägg till i packlista" ovanför förrådets lista
2. "Du" på varje rad i Min packning
3. "0 av 1 har packat" när man är ensam
4. Gasrutan på packsidan. Räkna den i raden Gas och länka till tipset
5. Önskelistan under Viktöversikt och raden "Kommer snart" i varje saks detaljvy
6. Förrådets totalvikt som framhävd siffra
7. Fältet `med` och valet `rutnat`, om ni inte har planer för dem. Inget i appen sätter dem i dag

## 4. Samspelet

Rekommendationerna är [Bedömning].

| Fråga | Rekommendation |
|---|---|
| **Dubbelregistrering** | Spara vilken sak i förrådet en rad kommer från. Då vet appen säkert vad som redan ligger i listan |
| **Lägga till i packlistan** | En väljare med sök, kategorier och flerval. Den söker i förrådet först och katalogen sedan. I dag går katalogen inte att nå från packlistan [Kod] |
| **Saker man inte äger** | Får ligga i packlistan utan att sparas i förrådet, med "Spara i förrådet" som ett frivilligt val. Lånat och hyrt behöver ingen egen status nu |
| **Varianter och egen vikt** | Visa version och storlek i listorna. Egen vikt går alltid före katalogens, överallt |
| **Sak ändras** | Kommande turer: fråga om de ska uppdateras. Tidigare turer: aldrig |
| **Sak tas bort** | Raderna ligger kvar, som i dag, men appen säger det |
| **Tidigare packlistor** | Behåll kopian av namn och vikt. Den är rätt grund för historiken |
| **Jämföra alternativ** | "Byt" på raden visar mina andra saker av samma sort med skillnaden, till exempel "430 g lättare" |
| **Planera, optimera, packa** | Två lägen, inte tre. Planera har vikt, sortering och Byt. Packa har stora rader, framsteg och inget annat |

**Alla har var sin** bör delas upp i behovet ("Sovsäck") och var och ens sak. I dag blir raden min modell. När Vera lade in sin sovsäck på 1,3 kg fick även Elis 1,3 kg i sin startvikt. [Testat]

### Räcker arkitekturen?

Ja, i huvudsak. [Bedömning] Kopiera i stället för att bara länka är rätt val, eftersom förrådet är privat och historiken ska stå kvar. Tre saker saknas:

1. **En frivillig koppling** från `packrader`, `packstatus` och `packmallrader` till `forradssaker`, som töms när saken tas bort. Den är redan förutsedd för `packrader` i `docs/att-ta-senare.md`. Databasen måste kontrollera att man bara länkar egna saker, så att kopplingen inte öppnar någon annans förråd.
2. **Lokal lagring för packläget**, med en kö som sparar bockarna när nätet är tillbaka. Det är den största tekniska insatsen. Bockarna är personliga, så risken för krockar är liten, men ägare och redigerare får ändra andras.
3. **Mindre arbete per bock:** visa bocken direkt och hämta inte om hela listan.

`Forrad.tsx` är 1 289 rader och bör delas upp innan sidan byggs om. [Bedömning]

## 5. Kritisk produktanalys

Allt i avsnittet är [Bedömning] där inget annat sägs.

| Beslut | Vad | Varför |
|---|---|---|
| **Behåll** | Katalogsökningen, snabb egen sak, ärliga vikter, kopiorna i gamla turer, Ångra, gemensamma rader | Fungerar och är svårt att göra enklare |
| **Förbättra** | Sök, avbockning, viktpresentation, versioner i namnen, egen vikt i Jämför | Små ändringar med stor effekt |
| **Förenkla** | Packsidans ordning, packraden, väljaren, förrådets topp | Mindre att passera före det man kom för |
| **Slå ihop** | Från packlista, Kopiera turen och färdiga listor under "Börja från" | Samma avsikt, tre platser |
| **Slå ihop** | Panelerna för att lägga till, från förrådet och från packlistan | Två versioner av samma uppgift |
| **Ta bort** | Det som listas i avsnitt 3 | Tar plats utan att hjälpa |
| **Lägg till** | Byt på raden, packläge, kopplingen till förrådet, stöd utan nät | Löser problem 1, 2, 3 och 8 |

**Namnet Packlistor** krockar med turens packlista. "Mina mallar" eller "Sparade listor" är tydligare. [Hypotes]

### Avstå medvetet från

- **Automatisk uppdatering av turer** när förrådet ändras. Det bryter historiken och överraskar gruppen.
- **Eget optimeringsläge** med diagram och mål. Sortering och Byt räcker tills någon saknar mer.
- **Status för lånat, utlånat, pensionerat och pris per natt.** Mycket att fylla i, liten nytta före en tur.
- **Rutnät med bilder i förrådet.** Bilderna är illustrationer per sort, så rutnätet visar mindre än listan.

### Kritik mot mina egna förslag

- **Två lägen** kan bli ett val för mycket. Alternativet är en enda, tätare lista. Bör prövas på en riktig packning. [Hypotes]
- **Stöd utan nät** är dyrt. Hemma finns oftast nät. Värdet är störst på tåget, i stugan och vid bilen. Börja med direkt bock och bygg kön om ni har märkt av problemet på tur. [Hypotes]
- **Frågan om att uppdatera kommande turer** kan bli tjatig. Den ska bara visas när saken faktiskt ligger i en kommande tur.
- **Automatiskt föreslagen sak** kan bli fel om man äger en men tänker låna en annan. Den måste gå att byta med ett tryck.

## Testmiljö och begränsningar

Appen byggdes utan ändringar och kördes mot en lokal Postgres med alla era migreringar och åtkomstregler. Bygget innehöll bara den lokala adressen. Testdata: ett tomt konto, ett med 220 saker och turer med en respektive två personer. Testerna för packning, utrustning och jämförelse i repot är gröna.

**Inte testat:**

- **Realtidssynk mellan två telefoner.** Den lokala miljön saknar Supabase Realtime.
- **Riktiga telefoner, Safari, mobilens tangentbord och svarstider i produktion.** Allt kördes lokalt i Chromium med 390 px bredd och simulerad fördröjning.
- **Installerad app utan nät.** Appens cache var avstängd i testet. Enligt koden sparas sidorna men inte turens innehåll.
- **Skärmläsare och uppmätt kontrast.**
- **Riktiga användare.** Inga slutsatser om vad nybörjare förstår är prövade.
