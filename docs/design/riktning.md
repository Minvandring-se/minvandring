# Designriktning

Så här ser MinVandring ut. Oscar och Andreas bestämde designen den 1 januari 2027, och **allt nytt byggs efter den**. Skissen med alla sidor i ljust och mörkt läge, på mobil och dator: https://claude.ai/artifact/4656FhDHFcutoXBJw4ZsVZ. Sidan Grunden i skissen visar färger, typsnitt, knappar, fält och ytor.

Sidorna görs om en i taget: Hem och Hitta är klara. Sedan kommer Översikt, Etapper (bara färgerna, kartan är bra som den är), Packning, Mat och resten. De har redan färgerna, typsnittet och knapparna, men inte formen. Bygger du om en del av en sida, följ det här dokumentet och inte hur sidan råkar se ut i dag. Bestäm inte en ny form för en hel sida själv: den ska finnas i skissen och vara godkänd först.

## Det viktigaste i korthet

1. **Lugna ytor.** Få ramar och få knappar. Skriv inte ut det som är det vanliga.
2. **Band i stället för kort.** En sida delas i band från kant till kant, och varannat har egen bakgrund (`Band`).
3. **Stor skillnad i storlek.** Ögat ska veta vad som är viktigast. Ett namn eller en siffra får vara riktigt stor.
4. **Blått bär appen, rost är för nästa steg.** Rost används sparsamt: nästa steg, leden och det som är kvar.
5. **Hel linje är klart, streckad rost är kvar.** Det gäller leden, förrådet och vännerna.
6. **Höjdkurvorna är vårt kännetecken.** Använd linjerna som finns, svagt, och rita inga nya.

## Bygger du X, använd Y

Läs den här listan innan du bygger en ny sida eller funktion. Skriv inga egna varianter av de gemensamma komponenterna. Testet `src/standarder.test.ts` stoppar egna sökfält, dialoger, överlägg, runda ikonknappar, hårdkodade färger och knappar utan hovring utanför `src/components/ui/`.

| Bygger du | Använd |
|---|---|
| En sida | `Band` för varje del, varannat `tonad`, i ett yttersta element med `data-hel-bredd`. `Bandrubrik` för delens rubrik. `SidRubrik` överst när sidan inte har ett foto, och `Flikrad` för sidans delar |
| En del av en sida som inte är gjord om än | `Sektion`, tills sidan görs om till band |
| Sidans viktigaste steg (nästa tur) | `Rostruta` i `src/moduler/start/komponenter/`, högst en per sida |
| En höjdkurva för en hel led | `Ledkurva`. För turens dagar: `Hojdkurva` |
| Något som finns eller är kvar (förrådet, vännerna) | Cirkel i `bg-primary-soft` när det finns, `border-dashed border-accent` med ett plus när det är kvar |
| En lista med saker man kan öppna | Kort (`Bildkort` på översikter) med `data-detalj`, och `DetaljVy` med en adressparameter via `useDetaljParam` |
| Rubriker för kategorier i en lista med utrustning | `Kategoriband`, det smala bandet i kategorins svaga ton med vikten eller antalet till höger |
| En länk till en sak utanför dess katalog | `DetaljLank`, som öppnar detaljvyn där man står |
| En läsvy med mycket innehåll (recept, guide) | `DetaljVy` med `stor`, och `SkrivUt` om den ska gå att skriva ut |
| Ett formulär eller ett val som öppnas | `Panel` med rubrik och huvudknappen i `fot`, till exempel `SakPanel` |
| En kort fråga | `Dialog` mitt på skärmen |
| Ett formulär som öppnas i sidan i stället för knappen (Ändra uppgifter, en etapp, en uppgift) | `useFokusTillbaka`, så att fokus går tillbaka till knappen, och `avbrytMedEscape` på formuläret. Första fältet har `autoFocus` |
| Ett datum | `Datumfalt`, aldrig `Input type="date"`. Den har alltid `min` och `max` (`DATUM_MIN` och `DATUM_MAX` i `datum.ts`), annars tar Chrome upp till sex siffror i året och hoppar aldrig till månaden. Ett eget `min` eller `max` går före, till exempel hemkomst efter avresa |
| Avresa och hemkomst | `NarFalt` i turer, med en kalender för båda datumen (`Turdatum`): efter avresan väljer man hemkomsten direkt, utan att kalendern stängs |
| Välj från och till längs en led | `FranTill` (i `VarSok`, tillsammans med sökningen efter en led) |
| Sök i en lista | `SokFalt`. I en katalog med filter: `Sokruta` med `Sokrad`, `Filterpanel` och `AktivaFilter` |
| Jämföra saker | `JamforKnapp` på kortet och i detaljvyn. `Jamforlist` och `Jamforvy` visar resten |
| Favoriter | `FavoritKnapp` (stjärnan), utan text på kort och rader och med text i detaljvyns fot |
| En knapp | `Button` eller `knappStil` på en länk |
| En knapp med bara en ikon | `IkonKnapp`, eller `ikonKnappStil` på en länk, med `yta` för vanlig yta, bild eller mörkblå yta |
| En kort förklaring av ett ord eller en rubrik | `Forklaring`, en liten informationsknapp som visar texten vid hovring och tryck |
| En länk som står för sig själv | `textlankStil`. En textknapp med pil (Visa alla, Tillbaka): `textknappStil` |
| Siffror | `Nyckeltal` eller `Specrutor`, och `Framsteg` eller `Matare` för en andel |
| En lista med namn till vänster och vikt eller knapp till höger | `listbredd` (`src/lib/utils.ts`) på listan, så att det som hör ihop inte hamnar långt isär på dator, eller två kolumner (packlistan). Tal och enhet i text hålls ihop med `hallIhop` (`src/lib/texter.ts`) |
| Välja ett av två eller tre värden (Utseende, Visa i första hand) | `Segmentval`, där det valda är fyllt i primary. Byta innehåll på samma sida: `Delval` |
| Ett antal i ett formulär, alltid minst 1 | `Antalsfalt` (`src/components/ui/antalsfalt.tsx`): minus, antalet och plus, med etiketten ovanför (radens panel, Lägg till i packlista) |
| Säga vad som nyss hände, när det inte går att ångra | `Kvittorad`, längst ner tills man stänger den. Går det att ångra används `Angrarad` |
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

Skandinavisk, lugn och naturnära, med egna foton från fjäll, kust och skog. Allt ska gå att läsa snabbt, i tältet med en hand eller vid datorn hemma. Den ska inte se ut som andra appar: inga rader av likadana kort, inga färgglada ikoner i rutor och inga stora siffror som bara är dekoration.

## Band

- En sida är uppbyggd av band (`Band` i `src/components/ui/band.tsx`) som går från kant till kant. Varannat är `tonad` (`bg-band`) med en tunn linje över och under. Så syns var en del slutar utan att den behöver en ram.
- Sidans yttersta element har `data-hel-bredd`, så att ramen släpper sin egen luft. Ligger ett foto överst har det `data-toppfoto`, och då ligger sidhuvudet genomskinligt på fotot.
- Varje band handlar om en sak, har en rubrik (`Bandrubrik`) och högst en fylld knapp.
- Bara det viktigaste på sidan får en egen ruta, `Rostruta`. Den finns högst en gång per sida.
- Frågan om turen som nyss tog slut (`EfterTurenKort`) är ljusblå (`primary-soft`), aldrig rost. På Hem står den direkt under `Rostruta` och är lika hög.
- Innehållet ligger direkt på bandet: foton, cirklar, höjdkurvor och text. Lägg inte kort i band.
- Kort med kant (`Sektion`, `Bildkort`) finns kvar på sidorna som inte är gjorda om än, och i listor där varje sak öppnas för sig.

## Knappar

- **Fylld blå** (`default`): det viktigaste man kan göra i delen, högst en per del.
- **Med kant** (`outline`): det andra valet, bredvid den fyllda.
- **Understruken länk** (`textlankStil`): går till en annan sida.
- **Ta bort** (`ta-bort`): vinröd kant och text, aldrig fylld. Frågar alltid först.
- **Ny tur** ligger alltid i menyn: ett stort plus i mitten i mobil och överst i sidomenyn på dator. Lägg inte fler Ny tur på sidorna, utom i `Rostruta` när ingen tur är på gång.
- **Rund med pil** öppnar något som finns, **rund med plus** skapar eller lägger till.
- På den mörkblå ytan (`yta-stark`) är den fyllda knappen `ljus` och den med kant `kant-stark`.

## Fält och val

- Alla fält har samma höjd och hörn och kanten `border-kontroll`, som syns tydligare än linjerna.
- Det man har valt blir ljusblått (`primary-soft`). Fliken man står på får en rostfärgad linje under sig.
- Fel visas med vinröd kant och en mening under fältet som säger vad man ska göra.

## Siffror i rader med tunna avgränsare

- Nyckeltal (datum, antal dagar, vikt) visas i en rad med etikett över värdet och en tunn linje emellan (`Nyckeltal`).
- Inga stora siffror med liten etikett och färgtoning som dekoration. Siffran ska svara på en fråga man har.
- Inga mittpunkter mellan uppgifter (`4 dagar · 3 deltagare`). Varje uppgift får en egen plats, med en tunn linje emellan (`border-l border-border`, eller `border-yta-stark-linje` på den mörkblå ytan).
- Listor med turer eller saker är tunna rader i en ruta med kant, med en linje mellan raderna, inte ett kort per rad.

## Former

- Allt är rundat, och radierna ligger som variabler i `src/index.css`. Använd dem, aldrig egna värden.
- `rounded-knapp` (12 px): knappar och fält.
- `rounded-ruta` (16 px): mindre rutor i en yta, till exempel en måltid, och rutor med en lista av rader.
- `rounded-yta` (20 px): sektioner, paneler, kort och den mörkblå ytan.
- `rounded-full`: brickor, avatarer och förloppslister.
- `rounded-md` och `rounded-lg` är samma som `knapp` och `yta`, så att äldre klasser följer med. Använd de nya namnen i ny kod.

## Bildkort och sökfält

- Kort med bild på översiktssidorna (turkortet, turens översikt, Mina matplaner, recepten och tipsen) använder `Bildkort` (`src/components/ui/bildkort.tsx`). Brett kort: texten till vänster och bilden till höger (40 procent) med en båge i kortets färg. Smalt kort: bilden överst, 200 px, som tonar ut mot texten. Kort som går att trycka på lyfts vid hovring och fokus.
- Alla sökfält använder `SokFalt` (`src/components/ui/sokfalt.tsx`) med samma utseende som i Matkatalogen. Skriv inga egna sökfält. Förslag som kommer medan man skriver (`OrtSok`) ligger ovanpå sidan, så att inget under fältet flyttar sig.
- Mitt förråd (`Forrad`) följer skissen D, som Andreas valde den 2 januari 2027 (https://claude.ai/artifact/ENG1ztAQAowC9BraowP4Gn). Överst står namnet, antalet saker, vikten med "minst" när vikter saknas och "2 vikter saknas", som öppnar Fyll i vikter (`Forradstopp`). Lägg till utrustning har kant, och är fylld bara i ett tomt förråd. Sökfältet (`Forradssok`) och ikonen Visa och sortera (`Forradsval`: ordning, filter, Granska vikter och Viktöversikt) står ovanför listan.
- Fyll i vikter (`FyllIVikter`) är en panel med alla saker utan säker vikt: först de som saknar vikt, sedan de uppskattade med det katalogen säger. Varje rad har ett tomt viktfält, och foten har en enda Spara. Efteråt säger `Kvittorad` hur många som sparades, och ligger sakerna i kommande turer kommer en enda fråga om alla (`UppdateraTurer`). Saknas ingen vikt heter länken överst "3 uppskattade vikter" och är inte rostfärgad.
- Överst i förrådet finns en bild att trycka i (`Forradsbild`, efter Andreas skiss den 2 januari 2027): ett rum med en klädd vandrare, krokar och en hylla, med en egen sak för varje kategori i menyn (`BILDPLATSER`, och ett test kontrollerar att ingen saknas). Ett tryck väljer bara vad man tittar på, precis som kategorimenyn. Det valda får en ljus kontur med rostfärgad kant och en rostfärgad namnlapp, som i skissen. På dator syns hela rummet, lite mindre när något är valt, och i mobil ena halvan i taget (`Delval`). Sidan rullar så att sakerna syns under bilden, och en sökning döljer den. Bilden är Andreas skissbild utan de inritade namnlapparna och med fler saker inritade (`public/illustrationer/forrad-rum.webp`, och `forrad-vandrare.webp` med tom vägg bakom lapparna i mobil), och i mörkt läge dämpas den. Konturerna i `forradskonturer.ts` är ritade efter bilden och måste göras om när den byts. Namnlapparna är små och genomskinliga, så att bilden syns (Andreas val den 2 januari 2027), och bara den valda är fylld. En hund går att lägga till i bilden (`Hundrad`, Andreas val den 2 januari 2027): den syns när man har valt det eller har saker i kategorin Hund, och man väljer om den har klövjeväska, sele, täcke eller inget. Valet sparas på enheten och ändrar inga saker. Varje val är en egen bild, `public/illustrationer/forrad-hund-<val>.webp`. Håll bilden lugn: inga streck, och allt i den ska ha en funktion (Andreas den 2 januari 2027). Lägg inte till saker som bara fyller ut. Lapparna är riktiga knappar, så att tangentbord och skärmläsare når dem.
- Kategorierna är runda ikoner med antal (`Kategorival`) i två grupper, Kläder och skor och Utrustning: lodrätt till vänster om listan på dator och en rad att dra i sidled i mobil, där bara bildens grupp är med. Kläder, skor och ryggsäckar är delade i zoner (`logik/zoner.ts`): Huvud, Överkropp, Händer, Ben, Fötter, Ryggsäckar och Packpåsar och tillbehör (`?zon=`). Övriga kategorier väljs hela (`?kategori=`). Den valda är fylld och listan visar bara den. Streckad ring i rost är en kategori man inte har något i än. Sorterna som finns (`Fininval`, `?under=`) står på samma rad som rubriken för det valda, efter ett tunt lodrätt streck: Överkropp, sedan Alla, Underställ, Mellanlager, Skaljackor och Förstärkning. De är ren text utan ram och utan antal, den valda är rostfärgad med en linje under sig, och i mobil går de att dra i sidled.
- Det man tar med har en ljus roströd rad (`accent-soft`) med ✓ Med. Det man tittar på är blått.
- Förrådets lista (`Kategoridel` och `Listrad`) har en yta per kategori i `band` utan ram, där bara raderna med saker är vita (`radyta`, Andreas val den 2 januari 2027), med kategorins symbol, namnet och vikten överst. Bara namnen är feta, och alla vikter står i samma kolumn till höger. Rubriken är en knapp som fäller ihop kategorin, och hopfälld visar den antalet. Alla är hopfällda från start, valet sparas på enheten, och Öppna alla står överst. En vald kategori eller sökning visar alltid träffarna. En rad (`Sakrad`) är minst 44 px i mobil och 52 px på dator, med namnet i fet stil och en dämpad rad under med storleken och antalet, till exempel "XL, 2 st, 340 g per styck" (`detaljrad`). Varje sort har en liten dämpad mellanrubrik (kläderna efter plaggtyp, annat efter underkategori), utan linje, antal eller vikt. Tunna linjer finns bara mellan saker av samma sort. I mobil är texten mindre än på andra sidor (namnen 15 px), eftersom listan ska gå att överblicka. Ordningen gäller inom varje sort. En sak med flera exemplar är en rad, och saker som heter likadant slås aldrig ihop. Inga kategorifärger och inga tecknade bilder på raderna. När butikernas produktbilder finns får de en ruta till vänster om namnet, med kategorins symbol för saker utan bild. Annonslänken ligger aldrig på raden.
- Anpassade kök (`EgnaKokDel`) är den första delen i Kök, med samma rader (`Listrad`) som sakerna och en `Forklaring` intill rubriken: köket, hur många delar det har och vikten. Att ta med ett kök väljer alla delar. I kökets vy är Ta med på tur den fyllda knappen, och varje del säger hur många den är och vad en väger.
- Under listan ligger vägen till Viktöversikt (`TillViktoversikt`), som säger skillnaden: förrådets vikt är allt man äger, och startvikten står i turens packning.
- Ett tomt förråd säger vad det är bra för, och har Lägg till utrustning, Börja med det tunga som rader med ett streckat plus (`SaknadeSaker`) och Har du redan en packlista? med Hämta från en tur och Ta in en lista. Båda öppnar samma panel, direkt på rätt steg (`borjaMed` i `ProduktSok`).
- Ens egna listor att använda igen heter Sparade listor, och ordet packlista betyder turens lista. I texterna är en sparad lista "listan", till exempel Ny lista.
- Ett tryck på raden öppnar saken. Knappen till höger, ett plus i en smal lista och Ta med i en bred, lägger saken bland det man vill packa. Det valda räknas ihop under kategorierna på dator (`TaMedRuta`) och i en rad längst ner i mobil (`TaMedRad`), med Till packlistan, Töm och Ta bort. Ett streck i stället för bocken betyder att bara några av kökets delar är valda.
- Lägg till i packlista (`LaggIPacklista` med `Packplanrader` och `Packplanfot` från packning) öppnas från de valda sakerna, från en sak och från ett kök, och heter då Ta med och kökets namn. Har man en enda kommande tur är den redan vald, och Byt visar resten. Varje sak säger vad som händer innan något sparas: en ljusblå ruta när den fyller en öppen rad eller redan är med, vanlig text när den blir en ny rad och en streckad rostfärgad ruta när flera rader passar och man måste välja. Foten säger vem som bär vad. Efteråt ligger kvittot längst ner med vägen till packningen.
- Samma förhandsvisning används i turens packlista. Lägg till utrustning har två steg: välj saker och antal ur förrådet och katalogen i samma sökning (bandet Ditt förråd först, sedan Katalogen), och Nästa visar vad som händer med varje sak. På en gemensam rad som ingen tar med står Välj din, och där väljer man sin sak, hur många och vem som tar med den (`TaMedSak`). Efteråt säger `Kvittorad` vad som hände, och fokus går tillbaka till raden.
- En gaspatron säger alltid vad som är gas och vad som är hela patronen: "230 g gas, hela patronen 390 g" (`patrontext` från utrustning), och bara när katalogen vet det.

## Färger

Alla färger ligger som variabler i `src/index.css`, i ljust och mörkt läge.

| Variabel | Ljust | Mörkt | Till |
|---|---|---|---|
| `background` | #FFFFFF | #14212B | Varannan del |
| `band`, `meny` | #EDF3F6 | #20303C | Varannan del och sidomenyn |
| `foreground` | #13212C | #EAF1F5 | Text |
| `muted-foreground` | #4A5B67 | #A9BAC5 | Förklaringar |
| `border` | #CBD6DD | #3B4E5C | Linjer |
| `kontroll` | #6C7D89 | #8A9CA8 | Kanten på fält och knappar |
| `primary` | #16415C | #BFE0F2 | Knappar och länkar |
| `primary-soft` | #D5E6EF | #294A60 | Det man har valt, och det som finns |
| `accent` | #B5461F | #F39A66 | Rost: nästa steg, leden och det som är kvar |
| `accent-soft` | #F3E3DB | #3D342F | Ytan under en höjdkurva |
| `destructive` | #8F1147 | #FF9FC0 | Fel och ta bort |
| `ring` | #0A66D0 | #FFD166 | Fokus |

- Rost är aldrig dekoration. Allt annat är blått eller neutralt.
- `hjortron` är den ljusa rosten på den mörkblå ytan. Namnet är kvar från den förra designen. Använd `accent` i ny kod.
- Den mörkblå ytan (`yta-stark`) finns på sidorna som inte är gjorda om än. Nya sidor använder band och `Rostruta`.
- Text på foton är `pa-bild`, med tonen `bildton` under.
- Kartan har egna färger (`terrang-*`, `etapp-*`, `kartdag-*`). Ändra aldrig kartans form.
- Utrustningens kategorier har inga egna färger. Kategorins band i packlistan är `band`.
- Reservdagen har en egen skiffer-blågrå ton (`reserv-*`) och visar aldrig något i rost.

## Typsnitt och storlekar

Familjen Grotesk till allt, laddat lokalt i `src/main.tsx`. Skillnaden ligger i storleken, inte i fler typsnitt.

| Storlek | Till |
|---|---|
| 56 till 76 px | Det viktigaste på sidan, ett namn eller en siffra |
| 35 till 44 px | Rubriken på en del |
| 25 till 36 px | Namnet på något, till exempel en led eller ett recept |
| 17 px | Vanlig text |
| 15 px | Minsta text. Mobilmenyn har 13 |

- Stora rubriker är feta med teckenavstånd −0.03em till −0.045em.
- En kort mening i `muted-foreground` står över eller under namnet, aldrig i versaler.
- Siffror som ska jämföras (vikter i listor och summor) har tabellsiffror (`tabular-nums`).

## Ikoner, foton och höjdkurvor

- Stora ikoner är våra egna fyllda (`Ikon`). Små hjälpikoner (sök, plus, pil, kryss) är linjer från lucide.
- Egna foton i `public/hero/`: snö i ljust läge och norrsken i mörkt på Hem, och ett foto per landskap. Ett foto överst tonar ut i sidan.
- Maten i recepten ligger direkt på sidan, utan beige botten (`receptbildFri`, görs av `scripts/receptbilder-fria.mjs`).
- Höjdkurvorna (`Hojdkurvor`, `Menykurvor`, linjerna i `kurvdata.ts`) ligger svagt i menyn, i den rostfärgade rutan och bakom Vem går du med. Rita inga nya linjer.

## Logotypen

Komponenten `Logotyp`, med symbolerna i `public/brand/`. Källan är Oscars filer i `design/logo/`. Rita aldrig en egen.

## Ljust och mörkt läge

- Allt ska fungera i båda lägena. Använd bara färgvariablerna, aldrig hårdkodade färger.
- Man väljer Ljust, Mörkt eller Som enheten under Utseende i Inställningar. Valet sparas på kontot (`profiler.tema`) och gäller på alla enheter. Före inloggning och tills profilen har hämtats gäller enhetens val.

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

### Flikar

- **Byta del av en sida:** `Flikrad`. Det gäller turens delar, Matplaneringens delar och förrådets delar. Flikarna är text på en tunn linje, och den aktiva har en rostfärgad linje under sig, i mobil och på dator. I mobil sitter raden ihop med sidhuvudet i full bredd (`topp`), med 14 px text så att fem flikar får plats från 360 px. På smalare skärmar går den att svepa och skrollas fram till den aktiva. En del som inte finns än står med ”Snart” och går inte att öppna. Från sm är turens delar en rad (`segment`) med en ikon per flik, samma rostfärgade linje som glider till den aktiva, och en liten prick i rost när något i fliken behöver göras (samma steg som Nästa steg). Den står i turens verktygsrad med Skriv ut, Bjud in och Ändra och följer med när man skrollar. Översikten har det stora turhuvudet med bilden, de andra flikarna från sm en smal mörkblå turrad med namn, datum och Byt tur. I mobil är turens flikar samma textflikar som på de andra sidorna, med pricken kvar.
- **Filtrera en lista:** runda knappar med `role="tab"`, som Kommande och Tidigare i Mina turer.
- **Välja ett värde:** `Segmentval`, som Utseende och Visa i första hand. Det valda segmentet är fyllt i primary med vit text (mörk text i mörkt läge). När en fråga står ensam (Efter turen) används `rutor`: stora rutor med luft emellan, där det valda är ljusblått.
- **Antal i en flik:** `FlikAntal`, en liten prick i hjortron. Aldrig ”(2)”. Mitt, Gemensamt och Hela gruppen i turens packlista är ett `Segmentval` utan antal, med en kort förklaring under.
- **Menyn:** samma fem sidor i sidomenyn på dator och i bottenmenyn i mobil (`MENY` i `src/lib/meny.ts`). En sidas delar står som flikar på sidan (`Sidflikar`, `UNDERSIDOR`) och inte i menyn. En ny del av appen blir en flik eller en del av en sida, inte ett nytt val i menyn, och det som inte är byggt står inte i menyn.

### Knappar

- **Fylld knapp:** en per vy, för det viktigaste man gör där. Lägger den till något har den ett plus.
- **Knapp med kant (`outline`):** övriga åtgärder.
- **Textknapp med plus (`ghost` i primärfärg):** för att lägga till något inne i en lista, som ”+ Lägg till” i dagkorten och kategorierna under Fyll på fler kategorier.
- **Ta bort (`ta-bort`):** vinröd kant, aldrig fylld, och frågar alltid först.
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
- Jämförelsen (`Jamforvy`) i samma skal som detaljvyn men bred (`Panel` med `bred`): cirka 900 px på dator och ett ark över hela höjden i mobil. Huvudet med de två kolumnerna (namn, tillverkare, Byt och kryss) står fast överst. Raderna har samma egenskap på samma plats, med etiketten i en egen kolumn på dator och ovanför värdet i mobil. Lika värden och "Inte angett" står svagare, och den som är bäst på en rad får en `Bricka ton="hjortron"` ("Lättast", "Mest energi"). Foten har en knapp med kant under varje kolumn. Det man har valt visas i jämförelselisten (`Jamforlist`), fast längst ner ovanför menyn i mobil och nere till höger på dator. Rensa överst i listen tar bort alla val och stänger den med ett tryck.
- Ett tryck på en sak öppnar detaljvyn där man står, aldrig i katalogen. En påse, vara, ett livsmedel eller ett av MinVandrings recept i till exempel skafferiet eller på Hem länkas med `DetaljLank`, som lägger samma parameter som katalogen (`?pase=`, `?vara=`, `?livsmedel=`, `?recept=`) på sidan man är på. `DetaljerDarManStar` i ramen visar vyn, och bakåtknappen och krysset stänger den så att man står kvar. På sakens egen katalogsida visar katalogen vyn själv.
- När en dialog stängs, hur det än sker, glider arket ner i mobil och panelen ut åt höger på dator på 220 ms medan slöjan tonas bort. En ruta mitt på skärmen tonas och krymper lite. Med ”minska rörelse” försvinner den direkt. Det sköts av `Dialog` (`src/components/ui/utgang.ts`), så alla paneler får det. Slöjan bakom alla dialoger och paneler har från md en lätt oskärpa (5 px), som tonas in och ut med slöjan. I mobil är den bara mörk. Knapparna i foten står i samma ordning överallt: huvudknappen först till vänster och övriga efter.
- `Panel` för det som öppnas för att fylla i eller välja, till exempel Lägg till utrustning, en egen rätt och filtret. Knapparna står fast i panelens fot. Alla paneler har samma skal som detaljvyn: ett ark nerifrån i mobil, och från md en ruta 12 px från kanterna med `rounded-yta` och skugga, med samma in- och utgång, samma runda kryss, samma oskärpa bakom slöjan och luft för safe-area i foten. Vid öppning får dialogen fokus, eller fältet med `data-autofokus`. I mobil har alla paneler handtaget och stängs med ett drag nedåt, för formulären på rubrikraden. Foten är till för huvudknappen: en Stäng eller Avbryt som gör samma sak som krysset står aldrig där, och utan huvudknapp har panelen ingen fot. Formulär i en panel (till exempel `SakPanel`) har fälten i innehållet och Spara i foten. Är något ifyllt som inte är sparat frågar panelen "Slänga det du har skrivit?" i foten innan den stängs (`usePanelvakt` och `andrat` på `Panel`). Ett formulär som inte ligger i en panel sparar ett utkast på telefonen (`useUtkast` och `Utkastrad`).
- `Dialog` mitt på skärmen bara för korta val och frågor.

### Adressparametrar

Det som är öppet och det som är filtrerat står i adressen, så att bakåtknappen stänger och en länk visar samma sak.

- **Detaljvyn:** `?produkt=` (Utrustningskatalogen), `?sak=` (Mitt förråd), `?pase=`, `?vara=`, `?livsmedel=` och `?torka=` (Matkatalogen), `?recept=` (MinVandrings recept). Öppnas och stängs med `useDetaljParam`, och länkas med `DetaljLank`. Påse, vara, livsmedel och recept öppnas där man står (`DetaljerDarManStar`).
- **Turens flik Mat:** `?del=inkop` (Inköpslista), `?dagen=2` (dagvyn, `r1` för Reservdag 1) och `?dagen=2-lunch` (dagvyn med lunchen markerad, och i mobil bladet för lunchen), båda med `useDetaljParam`, `?dag=` (dagen som visas i mobil, `turen` för Hela turen) och `?visa=` (personen i personfiltret, deltagarens id). De äldre `#inkopslista`, `?min=1` (den inloggade i personfiltret), `?ruta=2-lunch` och `?dag=2&maltid=lunch` skrivs om till dem.
- **Turens flik Packning:** `?ordning=tyngst` (Planera, annars per kategori), byts med `replace`. `?lage=planera` och `?lage=packa` (utan parametern gäller det man valde senast i turen på enheten, och annars Packa från två dagar före avresan, så en länk till något i ett av lägena ska ha den, se `packningsAdress`), byts med `replace`, och `?saknas=1` (Det gruppen behöver), `?barmat=1` (Vem bär maten, också från matfliken med `vemBarMatenAdress`; den äldre `#vem-bar-maten` skrivs om hit), `?gas=1` (Gas till köket) och `?rad=` (saken som är öppen i Planera, `RadPanel`), `?valj=` (katalogen för den öppna raden, `ValjSak`) och `?vikt=1` (startvikten och det tyngsta, `ViktPanel`, i mobil), alla med `useDetaljParam`.
- **Turens flik Etapper:** `?dag=3` (dagen som är vald i etappvyn, bakåtknappen går till hela turen), `?vy=3d` (Visa i 3D över hela skärmen, `Visa3D`, ovanpå dagen som är vald och med den kvar när man stänger, och samma i Ny tur), `?led=Padjelantaleden` (Planera efter leden, `Ledplanering`, och `?led=Kungsleden|Saltoluokta|Kvikkjokk` för en del av leden) och `?natt=3` ovanpå (var man sover dag 3, i samma panel), alla med `useDetaljParam`. Klar på natten går ett steg tillbaka till förslaget, och krysset stänger allt.
- **Jämförelsen:** `?jamfor=1`. Från en saks vy tar den vyns plats i samma steg (`bytTill` i `useDetaljParam`), så att bakåtknappen går till listan.
- **Filter och sortering:** `?grupp=` (kommaseparerad), `?bra=`, `?favoriter=1`, `?marke=`, `?ordning=`, i Matkatalogen `?del=`, `?maltid=`, `?flik=`, `?kategori=` och sökordet `?sok=`, och i Utrustningskatalogen `?kategori=`, `?sort=` och `?sok=` (ifyllt från Hem). Filter byts med `replace`, så att bakåtknappen inte går igenom varje val.
- **Mitt förråd:** `?zon=` (Överkropp och de andra zonerna) eller `?kategori=`, `?under=` (sorten), `?q=` (sökningen), `?sortera=` och `?granska=1`, byts med `replace` och utan att sidan rullar till toppen (`state.kvar`, se `RullaUpp`).
- **Hitta:** `?landskap=` (`fjall`, `kust` eller `skog`, annars alla), `?langd=` (`dag`, `helg`, `vecka` eller `langre`), `?runda=1` och `?lan=` på `/hitta-vandring`, byts med `replace`.
- **Ny tur:** `?ny=1` öppnar Ny tur där man står, och `?led=` eller `?plats=` med `?var=` fyller i var man ska gå (en del av en led skrivs som på Etapper). En vald led visas på kartan under namnet med en kort text (`ValdLed`), utan rörelse. Används i menyn, på Hem, Hitta, Mina turer och Ny tur med gruppen på Vänner, som också lägger till `?grupp=`. Rutan är en `Panel` med `mitten` och `stor` (från lg lika bred som recepten och så hög som innehållet, utan bild), med namnet, platsen, datumen eller antalet dagar och vännerna i innehållet och Skapa tur i foten, och öppnas och stängs med `useNyTur`, som bygger på `useDetaljParam`. Bakåtknappen, Esc och krysset stänger den och man står kvar.
- **Ändra turen:** `?andra=1` (Ändra i turens huvud) och `?datum=1` (Välj datum i Nästa steg, bara avresa, hemkomst och vandringsdagar) öppnar `AndraTurPanel`, en `Panel` med `mitten` och `liten` (smal och så hög som innehållet) med Spara i foten, där man står i turen. Öppnas och stängs med `useDetaljParam`.
- **Omröstningar på turens översikt:** `?omrostning=ny` (`NyOmrostningPanel`) och `?anvand=` (alternativets id, Välj datum med omröstningens datum ifyllda), båda med `useDetaljParam`.
- **Efter turen på turens översikt:** `?efterat=1` (`EfterTurenPanel`, sex frågor, en i taget mitt på skärmen: `Panel` med `mitten`, `liten` och `starkt`), med `useDetaljParam`. Hem länkar dit med `efteratAdress`.
- **Kom ihåg:** `?lardom=1` (Skriv en lärdom), med `useDetaljParam`.
- **Övrigt:** `?tur=` väljer turen när ett recept ska läggas i en tur och `?vidare=` är sidan efter inloggning.
- En ny parameter läggs till här.

### Jämför

- Jämför finns för det som har en katalog: produkter i Utrustningskatalogen, påsar, varor och livsmedel i Matkatalogen. I Mitt förråd jämförs saker från katalogen.
- Knappen (`JamforKnapp`) står på korten i katalogerna och i detaljvyns fot, men inte på raderna i förrådets lista.
- Högst tre saker jämförs åt gången (`MAX_JAMFOR`), på alla skärmar. Jämförelsen visas när två är valda, och Lägg till en till öppnar valet av den tredje. Märket (Lättast) får alla som delar det bästa värdet, och ingen när ett värde saknas.
- I Mitt förråd föreslår sakens vy ens andra saker av samma sort, högst två och närmast i vikt först (`Jamforforslag`). Finns inga visas ingenting.
- I en saks vy öppnar Jämför jämförelsen direkt, med valet av den andra: i Utrustningskatalogen och Mitt förråd först ens egna av samma sort (I ditt förråd), sedan katalogen. Man ska aldrig behöva stänga en vy för att välja nästa sak. Knappen får vyns parameter i `vy`. På korten läggs saken bara till i listen, och listens tomma plats (Välj en till) öppnar samma val.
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
