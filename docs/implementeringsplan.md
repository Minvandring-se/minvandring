# Implementeringsplan: Förrådet och Packlistan

Etapp 3 av 3. Vägen från dagens kod till `docs/malbild.md`. Bygger på `main` vid `222bfae`.

## Så används planen

- Skriv till exempel **"Genomför steg 1.2"**. Varje steg i fas 1 och 2 är en egen PR.
- Bocka av steget i samma PR som gör klart det.
- Fas 3 till 7 är översiktliga och detaljeras när vi når dem.
- **Prioritet:** P0 löser ett av de största problemen, P1 är tydlig nytta, P2 är förbättring, P3 kan vänta.
- **Insats:** S är några timmar, M ungefär en dag, L två till fyra dagar, XL en vecka eller mer. Det är uppskattningar av mänsklig arbetstid. **[Bedömning]**

Filer, funktioner och beteenden som nämns är **[Kod]** (verifierat i koden). Mätvärden från i dag är **[Testat]** i etapp 1. Prioritet, insats, risk och lösning är **[Bedömning]**. Det som bara användare kan svara på är **[Hypotes]**.

### Gäller varje steg

- [ ] `npm run build`, `npm test` och `npm run lint` går igenom.
- [ ] Provat i 390 px och på dator, i ljust och mörkt läge.
- [ ] Provat som ägare, redigerare och läsare när steget rör turens packlista.
- [ ] `docs/funktioner.md` och modulens `README.md` stämmer.
- [ ] En migrering visas och godkänns innan den körs, och täcks av `supabase/rls.test.ts`.

## Ordningen

| Fas | Mål | Databas | Insats |
|---|---|---|---|
| 0 | Det som redan är gjort kommer in i `main` | Nej | S |
| 1 | Packlistan går att använda: överst, snabb bock, Planera och Packa | Nej | L till XL |
| 2 | Byt sak med ett tryck, och var och ens egen vikt | Nej | L |
| 3 | Packa utan nät | Nej | L till XL |
| 4 | Turen minns vilken sak det är, och kan följa med när den ändras | Ja | L |
| 5 | Börja en lista och välj ur förråd och katalog på ett ställe | Kanske | L |
| 6 | Förrådet blir klart | Nej | L |
| 7 | Städning | Kanske | S |

**Varför så:** fas 1 och 2 löser de största problemen utan att röra databasen. Utan nät bygger på bocken och packläget i fas 1. Kopplingen i fas 4 är den enda större ändringen i databasen och är lättare att göra rätt när Byt redan finns.

**Stanna och pröva efter fas 2.** Packa en riktig ryggsäck, gärna du och Oscar var för sig. Svaren på frågorna i målbilden och era problem från riktiga turer avgör om fas 3 till 6 ska ändras.

---

## Fas 0: Få in det som är gjort

- [x] **0.1 Slå ihop rättningarna** (PR #379: sökningen, egen vikt i Jämför och märkeslistan).
- [x] **0.2 Slå ihop dokumenten** (PR #380).

---

## Fas 1: Packlistan först

### 1.1 Flytta packlistan överst

- [x] **Steg 1.1 är klart**
- **Vad:** Ordningen blir Startvikt, Packlistan, Det gruppen behöver, Vem bär maten, Gas till köket.
- **Varför:** Listan börjar i dag 1 460 till 2 120 px ner i mobilen.
- **Hur:** Flytta `Sektion` med Packlistan direkt efter `Packsummering`. Texten i den tomma listan säger "välj det gruppen behöver ovanför" och ändras till "nedanför". Innehållet i `VemBarMaten` och `Gasbehov` rörs inte.
- **Filer:** `src/moduler/packning/sidor/TurPackning.tsx`
- **Databas:** Nej
- **Beroenden:** Att Oscar vet om ordningen
- **Prioritet, insats, risk:** P0, S, låg
- **Klart när:**
  - Rubriken Packlistan syns på första skärmen i 390 × 844 px, med och utan mat i turen.
  - Mat och gas ser ut som förut, men längre ner.
- **Verifiera:** Mät rubrikens läge i en tom tur, en tur med färdig lista och en tur med mat för 14 dagar.

### 1.2 Bocken syns direkt

- [x] **Steg 1.2 är klart**
- **Vad:** Ett tryck ändrar rutan genast. Sparningen sker i bakgrunden och låser inget.
- **Varför:** Varje bock gör i dag tre anrop och låser alla rutor. Med 400 ms fördröjning sparades tre av fem snabba tryck.
- **Hur:**
  - Lägg väntande bockar i en egen karta ovanpå det som hämtats. Rutan visar den väntande bocken om den finns.
  - Skicka bara `satPackad`, utan att hämta om listan. Trycker man två gånger på samma rad skickas de i ordning, och den sista gäller.
  - Vid fel försvinner den väntande bocken, och felet säger vilken sak det gäller.
  - Realtime svarar även på egna ändringar. Samla omhämtningarna, till exempel 500 ms, så att tio bockar inte ger tio omhämtningar.
  - Samma lösning för bockarna i Alltid med.
  - Regeln för vad som visas skrivs som en ren funktion med test.
- **Filer:** `hookar/usePacklista.ts`, `hookar/useAlltidMed.ts`, `sidor/TurPackning.tsx`, `komponenter/Packrad.tsx`, `komponenter/AlltidMedIPacklistan.tsx`, ny `logik/bockar.ts` med test. `usePacklista` används också av `TurOversikt.tsx` och `TurUtskrift.tsx`.
- **Databas:** Nej
- **Beroenden:** Inga
- **Prioritet, insats, risk:** P0, M, medel. Risken är att en gammal hämtning skriver över en ny bock.
- **Klart när:**
  - Rutan ändras inom 100 ms även med 400 ms fördröjning.
  - Fem tryck med 300 ms mellanrum ger fem sparade bockar.
  - Två snabba tryck på samma sak slutar i rätt läge, också efter omladdning.
  - Utan nät går bocken tillbaka med ett begripligt fel. (Kön kommer i fas 3.)
- **Verifiera:** Tester för `bockar.ts`. Prova med strypt nät i webbläsaren, och med två fönster öppna i samma tur.

### 1.3 Planera och Packa

- [x] **Steg 1.3 är klart**
- **Vad:** Två lägen överst på fliken. Packa visar framsteget, stora rader med bock och inget annat.
- **Varför:** Fem rader ryms per skärm, framsteget syns bara överst och krysset för att ta bort sitter på varje rad även när man packar.
- **Hur:**
  - `Delval` väljer läget, eftersom det byter innehåll på samma sida. Läget står i adressen som `?lage=packa`, och senaste valet per tur sparas på telefonen.
  - Packa använder `Avbockning`, `Framsteg` och samma väntande bockar som i 1.2. Bara det jag själv ska packa visas, även Alltid med.
  - Packade saker står kvar på sin plats. **Visa kvar** döljer dem.
  - Planera behåller dagens rad tills 1.4 är klart, men utan bock.
  - Dela upp `Packvy` i en vy per läge, så att filen inte växer.
- **Filer:** `sidor/TurPackning.tsx`, nya `komponenter/PackaVy.tsx` och `komponenter/PlaneraVy.tsx`, `docs/design/riktning.md` (den nya parametern)
- **Databas:** Nej
- **Beroenden:** 1.2
- **Prioritet, insats, risk:** P0, M, medel. **[Hypotes]** att uppdelningen förstås utan förklaring.
- **Klart när:**
  - Minst åtta rader syns samtidigt i Packa på 390 × 844 px.
  - Inget i Packa kan ta bort eller ändra en sak.
  - En läsare kan packa sina egna saker.
  - Bakåtknappen fungerar, och en omladdning behåller läget.
- **Verifiera:** Packa en lista med 65 rader i mobilen från början till slut.

### 1.4 Lugnare rad, och allt annat bakom ett tryck

- [x] **Steg 1.4 är klart**
- **Vad:** Raden i Planera visar namn och vikt. Ett tryck öppnar en panel med antal, vikt, var saken bärs, vem som tar med den och Ta bort.
- **Varför:** En egen rad går i dag inte att ändra, bara ta bort. "Du" och krysset upprepas på varje rad.
- **Hur:**
  - Hela raden är en knapp som öppnar `Panel` med `?rad=` via `useDetaljParam`.
  - Utöka `andraPackrad` med `antal`, `typ`, `bars_av`, `gemensam` och `alla`. Databasen tillåter inte storlek på en rad alla har var sin av, så storleken töms när en rad blir en sådan.
  - Vem som tar med saken visas på raden bara när det inte är jag, och bara när ni är minst två.
  - Texten "0 av 1 har packat" visas inte när man är ensam.
  - `ValjEgenModell` öppnas från panelen tills 2.2 ersätter den.
  - Ta bort frågar som i dag.
- **Filer:** `komponenter/Packrad.tsx`, ny `komponenter/RadPanel.tsx`, `hookar/usePacklista.ts`, `logik/packlista.ts`, `docs/design/riktning.md`
- **Databas:** Nej. En läsare får inte ändra `packrader`, så hen ser bara sina egna val.
- **Beroenden:** 1.3
- **Prioritet, insats, risk:** P0, L, medel. Alla sorters rader och roller måste fungera.
- **Klart när:**
  - Vikt och antal på en egen, en gemensam och en alla-rad går att ändra, och startvikten följer med.
  - 65 rader tar högst sju skärmar i mobilen, mot elva i dag.
  - Panelen går att använda med tangentbord, och fokus går tillbaka till raden.
- **Verifiera:** Gå igenom de tre radsorterna som ägare och som läsare. Tester för det som räknas ut.

### 1.5 Startvikten som en siffra

- [x] **Steg 1.5 är klart**
- **Vad:** Min startvikt står stort ovanför listan med Bas, Förbrukning och Mat under. Ett tryck visar resten och gruppens vikter.
- **Varför:** Siffran är liten, och fem uppgifter står i en löpande mening.
- **Hur:** Gör om `Packsummering` till en låg rad. Flytta kategorierna och de andra personerna till en `Panel`, med de fem tyngsta sakerna. Varje sak där öppnar radens panel. "minst" och "vikter saknas" är kvar. På dator står vikten till höger om listan.
- **Filer:** `komponenter/Packsummering.tsx`, ny `komponenter/ViktPanel.tsx`, `logik/vikt.ts` (de tyngsta, med test)
- **Databas:** Nej
- **Beroenden:** 1.3, 1.4
- **Prioritet, insats, risk:** P1, M, låg
- **Klart när:**
  - Summorna är exakt desamma som före ändringen, också med privat vikt och mat.
  - Första raden i listan börjar högst 500 px ner i mobilen.
- **Verifiera:** Jämför siffrorna före och efter i samma tur. Befintliga tester i `vikt.test.ts` ändras inte.

### 1.6 Det som saknas, överst och kort

- [x] **Steg 1.6 är klart**
- **Vad:** En rad ovanför listan när något saknas: en gemensam sak ingen tar med, en möjlig dubblett eller något en grupp brukar behöva.
- **Varför:** Rutan Det gruppen behöver är hög och hamnar under listan efter 1.1.
- **Hur:** Visa en sak i taget, i den ordningen, med samma knappar som i dag. Förslagen blir "Saknas i listan: kök, gas och vattenfilter" med Visa, som öppnar dagens förslag i en panel. Räkningen av gasen (`medGas`) ändras inte.
- **Filer:** `komponenter/Gruppbehov.tsx`, `sidor/TurPackning.tsx`, `logik/packlista.ts` (vilken som visas, med test)
- **Databas:** Nej
- **Beroenden:** 1.1
- **Prioritet, insats, risk:** P1, M, låg
- **Klart när:** Raden är högst 72 px hög, försvinner när inget saknas och alla frågor från dagens ruta går att besvara.
- **Verifiera:** En tur med två kök och en gemensam sak utan bärare. En tur där inget saknas.

### 1.7 Tyngst först

- [x] **Steg 1.7 är klart**
- **Vad:** Listan i Planera går att sortera efter kategori eller tyngst först.
- **Varför:** Det går i dag inte att se vad som väger mest utan att läsa alla rader.
- **Hur:** Ett val bredvid Lägg till. Tyngst först visar en enda lista utan kategorier, med min vikt på rader alla har var sin av. Saker utan vikt står sist.
- **Filer:** `komponenter/PlaneraVy.tsx`, `logik/packlista.ts` med test
- **Databas:** Nej
- **Beroenden:** 1.3
- **Prioritet, insats, risk:** P1, S, låg
- **Klart när:** Ordningen stämmer med vikt gånger antal, och valet finns kvar när man byter läge.
- **Verifiera:** Test för sorteringen. Kontrollera de tio översta i en lista med 65 rader.

---

## Fas 2: Rätt sak på raden

### 2.1 Version och storlek i listorna

- [x] **Steg 2.1 är klart**
- **Vad:** Storlek och version visas under namnet i packlistan och i väljaren.
- **Varför:** Två storlekar av samma modell ser likadana ut, och båda märks "Finns i listan".
- **Hur:**
  - Hämta versionen via `produkter(version)`, som förrådet redan gör, och `storlek` som redan finns på raden men inte hämtas.
  - `iPacklistan` jämför produkten när både saken och raden har en, och namnet bara annars.
  - Min egen modell på en rad alla har var sin av sparar ingen klädstorlek i dag. Där visas bara versionen.
- **Filer:** `hookar/usePacklista.ts`, `logik/packlista.ts`, `komponenter/Packrad.tsx`, `komponenter/LaggTillUtrustning.tsx`, `src/lib/typer.ts`
- **Databas:** Nej
- **Beroenden:** Inga. Lättast efter 1.4.
- **Prioritet, insats, risk:** P1, S, låg
- **Klart när:** Fjällräven Abisko Three Seasons i Regular och Long går att skilja åt, och bara den som ligger i listan är märkt.
- **Verifiera:** Utöka testerna för `iPacklistan`.

### 2.2 Byt sak från raden

- [x] **Steg 2.2 är klart**
- **Vad:** Radens panel börjar med mina andra saker av samma sort, med skillnaden i gram och den nya startvikten. Ett tryck byter.
- **Varför:** Att byta tält tar fem tryck och en sökning, och skillnaden syns inte.
- **Hur:**
  - En ren funktion räknar fram alternativen: samma sort, lättast först, med skillnaden. Saker utan vikt står sist med "Vikt saknas".
  - Egen och gemensam rad uppdateras med namn, vikt, produkt och storlek. En rad alla har var sin av uppdaterar min egen modell. Antalet behålls.
  - Var raden packad blir den opackad.
  - Ångra återställer både saken och bocken. Gör förrådets `Angrarad` gemensam i `src/components/app/`.
  - `ValjEgenModell` tas bort när den inte används.
- **Filer:** `komponenter/RadPanel.tsx`, `komponenter/ValjEgenModell.tsx`, `logik/packlista.ts` med test, `hookar/usePacklista.ts`, `src/moduler/utrustning/sidor/Forrad.tsx`
- **Databas:** Nej
- **Beroenden:** 1.4, 2.1
- **Prioritet, insats, risk:** P0, M, medel. Saken och bocken sparas i två anrop, så ett fel mellan dem måste synas.
- **Klart när:**
  - Tältbytet tar två tryck.
  - Den visade startvikten är exakt den man får efter bytet.
  - Ångra ger tillbaka saken, vikten och bocken.
  - En läsare kan byta sin egen modell men inte gruppens rader.
- **Verifiera:** Tester för skillnaden med antal över ett, saknad vikt och förbrukning. Prova alla tre radsorterna.

### 2.3 Alla har var sin: behovet och min sak

- [x] **Steg 2.3 är klart**
- **Vad:** Raden heter efter sorten, till exempel Sovsäck. Min sak och min vikt gäller bara mig.
- **Varför:** Lägger jag in min sovsäck får hela gruppen min modell och min vikt.
- **Hur:**
  - När saker läggs till med Alla har var sin skapas raden med sortens namn, utan produkt och vikt. Min sak sparas samtidigt som min egen modell i `packstatus`.
  - Har saken ingen sort används dess eget namn, men fortfarande utan vikt.
  - Flera saker av samma sort blir en rad per sak, så att inget försvinner.
  - Samma regel i förrådets Lägg i packlista.
  - Raden visar "Din: …" eller "Välj din".
  - Befintliga rader ändras inte.
- **Filer:** `logik/packlista.ts` (`packradFranSak`, `egenModell`) med test, `hookar/usePacklista.ts` (raden och modellen), `src/moduler/utrustning/logik/forradTillTur.ts`, `src/moduler/utrustning/komponenter/LaggIPacklista.tsx`
- **Databas:** Nej, men raden och modellen sparas i två anrop. Går det andra fel ska raden finnas kvar med "Välj din".
- **Beroenden:** 1.4
- **Prioritet, insats, risk:** P0, M, medel
- **Klart när:**
  - Vera lägger in sin sovsäck på 1,3 kg. Hennes startvikt ökar med 1,3 kg, och Elis visar "minst" och en vikt som saknas.
  - Gamla turer ser ut som förut.
- **Verifiera:** Två konton i samma tur. Tester för båda radsorterna.

**Stanna här och pröva på riktigt.**

Första svaret, från Andreas 22 december 2026: skillnaden mellan Planera och Packa och hur man byter en sak förstods inte utan förklaring. Korta texter under lägena och ovanför listan är tillagda. Pröva dem på Oscar innan lägena behålls eller slås ihop.

---

## Fas 3: Packa utan nät

**Mål:** Öppna packlistan och bocka av utan nät, enligt tabellen i målbilden.

- [x] **3.1** Spara turen, deltagarna och packlistan på telefonen när de har hämtats, och visa dem när hämtningen misslyckas. I dag stannar hela turen på ett fel i `TurRam.tsx` innan packlistan ens visas.
- [x] **3.2** Lägg bockar i en kö som överlever att appen stängs. Den bygger på de väntande bockarna i 1.2.
- [x] **3.3** Visa "3 bockar sparas när du är uppkopplad igen", och stäng det som kräver nät.
- [x] **3.4** Radera allt sparat vid utloggning, byte av konto och när man inte längre är med i turen. Byggs i samma PR som 3.1, så att inget sparas utan att också städas bort. En tur som är slut raderas också.
- [ ] **3.5** Prova appstart i flygplansläge på en riktig iPhone och Android, också när inloggningen har hunnit gå ut.

**Prioritet, insats, risk:** P0, L till XL, hög. **Beroenden:** 1.2, 1.3.

**Beslut:** Alltid med kan innehålla namn på mediciner. Tills vidare sparas de inte på telefonen, bara den sammanlagda vikten, och appen säger att de visas med nät. Andreas har inte svarat än, så det kan ändras.

**Så fungerar 3.1:** Nätet frågas alltid först. Svarar det inte inom 2,5 sekunder, eller saknas det helt, visas kopian med en rad om när den hämtades. Kopian byts när nätet är tillbaka. Bara kommande och pågående turer som man har öppnat sparas.

**Så fungerar 3.2 och 3.3:** En bock sparas på telefonen när man trycker och tas bort när databasen har svarat. Svarar nätet inte inom 15 sekunder väntar bocken. Appens ram skickar det som väntar när appen öppnas, när nätet är tillbaka och var tjugonde sekund, även om man inte öppnar turen igen. Säger databasen nej går bocken tillbaka med ett fel. Loggar man ut med bockar som väntar försvinner de, och Inställningar säger det innan.

## Fas 4: Turen minns saken

**Mål:** Kommande turer kan följa med när en sak ändras i förrådet. Tidigare turer ändras aldrig.

- [x] **4.1** Migrering med den privata tabellen `packrad_sak`: läsbar bara för ägaren, sak och rad måste höra till rätt person och tur, och kopplingen försvinner med saken eller raden.
- [x] **4.2** Spara kopplingen när en sak läggs till eller byts.
- [x] **4.3** Frågan "Uppdatera dina turer?" när vikt, namn eller storlek ändras.
- [x] **4.4** "Ligger i" på saken, och "Ligger kvar i 2 turer" när den tas bort.
- [x] **4.5** Låt kopplingen följa med i sparade listor och kopierade turer (`spara_packmall`, `anvand_packmall`, `kopiera_tur`). Databasdelen ingår i 4.1.

**Prioritet, insats, risk:** P1, L, medel. **Beroenden:** 2.2, 2.3. Testerna måste visa att ingen annan i turen kan läsa kopplingen.

## Fas 5: Börja och lägga till

**Mål:** En ingång till en ny lista, och en väljare för förråd och katalog.

- [x] **5.1** En gemensam väljare med sök, kategorier och flerval. Förrådet först, katalogen sedan.
- [x] **5.2** Spara också i Mitt förråd, förvalt för saker ur katalogen.
- [ ] **5.3** Börja packlistan: tidigare tur, sparad lista, färdig lista eller själv.
- [ ] **5.4** Fyll i behoven ur förrådet: en sak fylls i, flera ger "Välj bland 3".
- [x] **5.5** Packlistor heter Sparade listor i menyn och på sidorna. Adressen `/packlistor` behålls.

**Prioritet, insats, risk:** P1, L, medel. **Beroenden:** 2.1, 2.3. 5.5 kan göras när som helst.

## Fas 6: Förrådet

**Mål:** Det som återstår efter #297.

- [ ] **6.1** Dela upp `Forrad.tsx` (1 296 rader) utan att ändra hur sidan fungerar. Egen PR.
- [x] **6.2** Ändra öppnas i en panel. `SakPanel` finns redan.
- [x] **6.3** Renare lista med markeringsläge. Hopfällda kategorier minns sitt läge. Knappen Lägg till i packlista är borttagen: Markera startar markeringen.
- [x] **6.4** Registrering: träffarna ovanför tangentbordet, egen sak som sista rad och Ångra på raden. Gjord före 6.1, eftersom den nästan bara rör `ProduktSok.tsx`.
- [ ] **6.5** På dator öppnas saken bredvid listan.

**Prioritet, insats, risk:** P2, L, låg till medel. 6.4 är P1. **Beroenden:** 6.1 före resten.

## Fas 7: Städning

- [ ] **7.1** Ta bort `vy=rutnat` ur logiken och rätta `docs/funktioner.md`.
- [ ] **7.2** Ta bort Önskelistan och Kommer snart ur förrådet, om ni inte ska bygga dem snart.
- [ ] **7.3** Avgör om `packrader.med` ska tas bort. Fältet läses på flera ställen men sätts aldrig av appen.

**Prioritet, insats, risk:** P3, S, låg.

---

## Så skyddas det ni har

- Fas 1 till 3 ändrar inget i databasens struktur. Varje steg går att backa genom att backa PR:en.
- Raderna i befintliga turer skrivs aldrig om. Nya regler gäller nya rader.
- Den nya tabellen i fas 4 läggs bredvid de gamla. Tas den bort finns alla packlistor kvar.
- Mat och gas ändras inte utan Oscar.

## Kan ändra planen

- Problemen från riktiga turer, som inte är ifyllda än.
- Provet efter fas 2. Förstås inte Planera och Packa slås de ihop innan fas 3.
