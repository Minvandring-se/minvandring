# Funktioner i MinVandring

Alla funktioner från designskissen (`Claude outputs/design-turoversikt/Funktioner.html`), grupperade så att varje grupp kan byggas som en egen modul.

Status:

- **Finns**: byggt och används i dag.
- **Nästa (P1)**: byggs härnäst, enligt P1 i CLAUDE.md.
- **Senare**: en egen modul längre fram.
- **Idé**: inte bestämt.

Turens översikt visar bara turens egna uppgifter. Det som inte är byggt i turen nämns inte i appen utan står i `docs/att-ta-senare.md` (Det som kan komma i turen), och turens flikrad visar bara de byggda delarna. Gamla adresser till de borttagna flikarna (`/tur/:id/karta`, `gruppen`, `kostnader` och `sakerhet`) leder till översikten. Exempeldelarna (Redo för avfärd, Resan dit och hem, Delade kostnader, Karta och höjdprofil, Senaste i gruppen, Omröstning, Packläge, Dela och spara, Färdplan och Efter turen i `src/moduler/turer/komponenter/Exempelsektioner.tsx`, med innehållet i `src/lib/exempeldata.ts`) fanns sist i commit `616aec7` (#305), om de behövs som förlaga när delarna byggs. Sidorna i menyn som inte finns (Dagbok och Statistik) och Mitt förråds översikt visas som de kommer att se ut, med etiketten ”Kommer snart”. Deras exempelinnehåll ligger i `src/lib/exempeldata.ts` och tas bort när delen byggs på riktigt.

## Turen

| Funktion | Status |
|---|---|
| Skapa, ändra och se turer | Finns |
| Nästa steg först på turens översikt, i ett mörkblått band med stora rader: packa ryggsäcken (först från sju dagar före till och med avresedagen, tills allt man själv ska packa är bockat), välj datum (en liten ruta med avresa, hemkomst och vandringsdagar, bara för ägare och redigerare), Ska fler med? Bjud in gruppen (bara när man är ensam och turen saknar etapper och packrader), planera första etappen, obokade nätter, gemensamt som ingen bär, nästa måltid och ens egna uppgifter | Finns. Logiken står i `src/moduler/turer/logik/nastaSteg.ts` |
| Ny tur börjar med namnet och Var ska ni gå?: en led eller plats ur sökningen fyller i ett namn med årtalet om man inte har skrivit ett eget. Sedan datumen eller bara antalet dagar (frivilligt) och vännerna som brickor, med grupperna och de senaste turerna att välja på en gång. Efter en led öppnas förslaget dag för dag direkt, efter en plats Etapper och annars översikten. En vald led syns direkt på kartan med längd, dagar, etapper (ledens egna eller vårt förslag), stugor och andra stopp, en kort text och en länk, också när man kommer från Veckans led på Hem eller från Hitta (`ValdLed`) (`turnamn` och `forstaSidan` i `src/moduler/turer/logik/nytur.ts`) | Finns |
| Vandringsdagarna följer etapperna: etapper går att lägga in utan datum och antal dagar. Ett förslag efter en led, en ritad dag, en GPX-fil eller Lägg till en dag bestämmer hur lång turen blir. En ny dag kan läggas var som helst i turen, som en dag att planera, en vilodag eller en dagstur från samma plats (`laggInDag` i `src/moduler/turer/logik/dagval.ts`). Appen frågar bara när något redan är planerat eller hemkomsten flyttas (`antalDagar`, `dagarMedNyDag` och `nyDag` i `src/moduler/turer/logik/etapper.ts`) | Finns |
| Zooma in i terrängen på Etapper och i översikten: från zoom 11 ritas kartan skarp ur höjdrutorna och vattenrutorna, med skarpa stränder, älvar och bäckar (`src/moduler/turer/logik/vattenruta.ts`) och höjdkurvor var 50:e, 20:e och 10:e meter ju närmare man kommer (`src/moduler/turer/logik/finterrang.ts`). Utzoomningen stannar vid hela turen, och Hela turen går tillbaka dit. Inzoomad drar ett finger kartan, annars rullar det sidan | Finns |
| Datum och vandringsdagar samtidigt i Ändra turen: en resa på 5 dagar kan ha 3 vandringsdagar, men inte fler vandringsdagar än resans dagar. I Ny tur kan man fylla i antalet dagar utan datum, och reservdagarna är 0 tills man ändrar dem i turen. Ändra i turens huvud (ägare och redigerare) öppnar Ändra turen i en liten ruta, och huvudet och Nästa tur-kortet har en faktarad med lucide-ikoner (`Faktarad`): datum med resans antal dagar, vandringsdagar och reservdagar (reservdagarna bara när de är fler än 0), destination och start (tomma uppgifter döljs, utom datum, `turfakta` i `src/moduler/turer/logik/turlista.ts`) | Finns. Logiken står i `src/moduler/turer/logik/nytur.ts` |
| Bjud in med länk och roller | Finns. Länken byts när ägaren tar bort någon med konto (efter `lank_byts_vid_borttagning`). Den som öppnar länken utan att vara inloggad ser turens namn, datum, vem som bjuder in och rollen, och fortsätter med Google, Skapa konto eller Logga in tillbaka till inbjudan |
| Visa i 2D på Etapper och i Ny tur: den vanliga kartan, detaljerad eller som terräng, över hela skärmen med dagarna, Följ leden, Sök och stugorna som i 3D | Finns för alla turer med en linje på kartan |
| Visa i 3D på Etapper: turen på en karta i 3D som man vrider och zoomar, med stugor, tält, toppar, sjöar, älvar, bäckar, broar och vadställen, landskap långt bortom turen, Följ leden som åker längs dagen, stannar till vid varje natt och går att zooma, vrida och pausa, höjdkurva där man pekar ut platsen, avstånd till broar och vadställen, varning när stugan är stängd, fakta om stugorna, Sök som hittar stugor och toppar, förslag på hur man går till en stuga vid sidan av turen och Byt stuga där turen stannar. Ledens 3D-karta visas också i Ny tur innan turen finns | Finns för turer, också egna ritade, i hela de svenska fjällen och Muddus. Resten ändras på den vanliga kartan (`docs/kartlager.md`) |
| Varning på Etapper och i 3D när en hund är med på turen och den går genom en nationalpark där hund är förbjuden | Finns för sex parker i fjällen (`logik/hundregler.ts`) |
| Dagsetapper med övernattning | Finns (`/tur/:id/etapper`): från, till, km, var ni sover, bokad och anteckning per dag, med summering och i översikten. Boendet Ingen övernattning (till exempel sista dagen när man åker hem) kan aldrig vara bokat och ger ingen påminnelse |
| Bokad eller ej bokad stuga | Senare |
| Resan dit och hem, biljetter | Senare |
| Väder före avfärd | Finns på Etapper från nio dagar före avresan: temperatur, väder, nederbörd och vind per dag där ni sover, från MET Norway (CC BY 4.0) via Edge Function `vader` |
| Svårighetsgrad och typ av boende | Senare |
| Kopiera en tur | Finns: Kopiera turen längst ner i översikten (även läsare). Etapper, packlista (det man själv bar, det gemensamma och det alla ska ha), mat och Att göra följer med, men inte deltagare, bokningar, bockar, anteckningar eller kostbehov (`public.kopiera_tur`) |
| Tecknad bildruta per tur | Finns |

## Packning och vikt

| Funktion | Status |
|---|---|
| Mitt förråd med produktkatalog | Finns |
| Förrådet: Grunden, översikt, sök, kategori, sortering, lista och rutnät | Finns |
| Mitt förråds lista: antal och vikt överst, kategorierna som runda ikoner med antal (lodrätt på dator, en rad i mobil) som visar en kategori i taget, en yta per kategori med storlek och vikt under en mellanrubrik per sort, kategorier som går att fälla ihop, vikter som saknas med ett tryck, och Ta med på varje sak för att lägga flera i en packlista eller ta bort dem med Ångra | Finns |
| Fyll i vikter: alla saker i Mitt förråd utan säker vikt i en lista med ett viktfält på varje rad, en Spara och en enda fråga om de kommande turerna. En vägd vikt räknas som säker, också när den är samma som katalogens | Finns |
| Lägg till i packlista från Mitt förråd: flera valda saker, en enda eller ett anpassat kök, och samma förhandsvisning från Lägg till utrustning i turens packlista. I en tur ser man först om saken fyller en öppen rad (Optimus Vega på Brännare), blir en ny rad eller redan är med, och väljer antal och vem som bär. Passar flera rader väljer man själv. Rader som redan har en sak skrivs aldrig över, och samma sak läggs inte till två gånger av misstag | Finns. Läsare väljer sina saker i turen. Logiken står i `src/moduler/packning/logik/tillPacklistan.ts` |
| Sök i förrådet och katalogen på samma ställe när man lägger till utrustning i en packlista, också med tomt förråd: ens egna saker först, sedan katalogen, flera saker på en gång och storlek på kläder. Det man väljer ur katalogen sparas också i Mitt förråd, om man inte kryssar ur det | Finns |
| Skapa egen produkt i förrådet: namn, sort (föreslås från namnet), vikt och de egenskaper som hör till sorten, till exempel mAh för en powerbank. Allt utom namn och kategori är frivilligt. Bara man själv ser den | Finns |
| Anpassade kök, en underkategori i Kök i förrådet: kök med eget namn av saker ur förrådet (samma sak i flera kök), vikten för hela köket och vad som är gas och hel patron. Ta med på tur lägger delarna i en tur eller packlista med samma förhandsvisning som andra saker, och en del som redan är med räknas inte en gång till. Köket går också att välja från turens packlista | Finns |
| Lägg till utrustning i förrådet: sökningen förstår felstavning, liter, dam och herr och visar det närmaste när inget stämmer helt, sort, märke, val som passar sorten (till exempel storlek, antal personer, temperatur, plagg, dam eller herr) och Lättast först ovanför träffarna, bläddra från kategori till sort utan att skriva, Skapa egen produkt som sista rad och Ångra på raden tills man stänger rutan | Finns |
| Önskelista, utlånat och pensionerat i förrådet | Senare |
| Köpt, skick, turer och pris per natt för en sak | Senare |
| Utrustningskatalog: sök (även på vardagsord som regnjacka), kategorifilter och sortering med lättast först (`/utrustning`) | Finns |
| Filter för Livsmedel och Butiksvaror: flera grupper eller kategorier, Mycket energi (minst 400 kcal per 100 g), Mycket protein (minst 15 g), Torrt (högst 15 g vatten, bara livsmedel), Kost och allergener, märke (varor), Bara favoriter och sortering | Finns (`?grupp=`, `?bra=`, `?favoriter=1`, `?ordning=`). Gränserna står i `src/moduler/mat/logik/naringsfilter.ts` |
| Källor: Livsmedelsverket (CC BY 4.0) på en egen sida, eftersom vyerna för livsmedel inte visar källan. Påsarna visar sin källa i vyn | Finns (`/kallor`, länkad från sidfoten) |
| Detaljvyn: en produkt, en sak i förrådet, en påse och ett av MinVandrings recept öppnas i samma vy, ett ark i mobil och en panel från höger på dator, där man kan bläddra mellan korten | Finns (`?produkt=`, `?sak=`, `?pase=`, `?recept=`). Produkter och påsar har inga bilder än, så de visar kategorins ikon |
| Nödsändare i katalogen: om den skickar meddelanden, kräver abonnemang och ska registreras, och Nödsändare som gemensam sak i de två startmallarna för fjället | Finns |
| Jämför två eller tre saker sida vid sida, med förslag ur Mitt förråd i sakens vy: produkter av samma sort (från Utrustningskatalogen eller förrådets saker från katalogen) eller påsar, butiksvaror och livsmedel | Finns. Valet sparas i `sessionStorage` och visas i en list i Utrustningskatalogen, Mitt förråd och Matkatalogen. Jämförelsen öppnas med `?jamfor=1`. Logiken står i `src/moduler/jamfor/logik/jamfor.ts` |
| Utgå från en packlista: i en tom packlista väljer ägaren en egen lista, en av MinVandrings eller att börja tomt. Listan blir gruppens, och var och en ser hur många av förslagen hen har valt sin sak på | Finns |
| Behövs inte för mig: på en rad alla har var sin av kan var och en välja bort saken för sin egen del | Finns |
| Använd min packlista: den som går med fyller i sina val från en egen packlista, ser först vad som händer och kan kryssa bort saker | Finns |
| Packlista per person | Finns (`/tur/:id/packning`): ur förrådet, med plus och minus för hur många man tar med, eller som egen sak, bockar per person, Alla har var sin med egen modell (raden heter efter sorten, och var och ens vikt gäller bara en själv). Ny egen sak har samma viktval som förrådet (Går åt under turen, Jag har den på mig) och kan sparas också i Mitt förråd. Ett tryck på raden i Planera öppnar saken (`?rad=`) med ens andra saker av samma sort att byta till (skillnaden i gram, startvikten efter bytet och Ångra i 10 sekunder), antal, vikt, vem som tar med den, om den går åt eller bärs på kroppen, och Ta bort |
| Basvikt, förbrukning och startvikt | Finns, startvikt per person med mat från matplanen. Samma tal i Packning, Översikt, Vem bär maten och utskriften, där delen av maten som ingen bär än räknas in och står utskriven. Under startvikten står vad som inte är med (vatten, matens förpackning och utrustning som ingen bär). Rader utan vikt (tom vikt, inte 0 g) visas som "minst 2,6 kg · 3 vikter saknas". Innan man har valt något står det vad man kan börja med: ryggsäck, sovsäck och liggunderlag |
| Vikt per kategori och person | Finns: ett tryck på startvikten i Planera visar delarna, det tyngsta i ryggsäcken och basvikten per kategori för varje person (`?vikt=1`). På dator står det bredvid listan. Listan går att sortera med det tyngsta först (`?ordning=tyngst`) |
| Egen maxvikt för ryggsäcken | Finns: var och en kan sätta hur mycket hen vill bära som mest på turen, och alla i turen ser det. Den står med en stapel under startvikten i Planera, och på översikten, och viktpanelen visar det gemensamma som någon annan kan ta |
| Storlek på kläder i förrådet | Finns: kläder visas som en modell där man väljer herr eller dam och sin storlek, och appen säger om tillverkarens vikt gäller den storleken |
| Gemensam utrustning och vem som bär | Finns: gemensamma rader, Jag tar med den (även läsare), förslag på det gruppen behöver och frågor om dubbletter. Det viktigaste som saknas står på en rad ovanför listan |
| Viktmål för turen | Senare |
| Buren vikt | Senare |
| Välj din på det gruppen behöver: en gemensam rad som ingen tar med, till exempel Brännare, visar ens egna brännare först, och man väljer hur många och vem som tar med dem innan raden ändras | Finns. Läsare kan ta med raden som den är |
| Välj din ur katalogen: en rad utan sak öppnar katalogen i radens kategori, och valet sparas i Mitt förråd och på raden utan att man lämnar turen | Finns (`?valj=`) |
| Planera och Packa: två lägen i turens packning. Packa visar bara det man själv ska packa, med stora rader, hur långt man har kommit och Visa kvar. Antalet kvar står i knappen Packa i båda lägena. Senaste läget sparas per tur på enheten, och från två dagar före till och med avresedagen öppnas Packa om man inte har valt Planera då | Finns (`?lage=packa`) |
| Öppna packlistan utan nät: kommande turer man har öppnat sparas på telefonen med packlistan, deltagarna och vikterna. Hem och Mina turer visar vägen dit. Raderas vid utloggning, när turen är slut och när man inte längre är med. Alltid med sparas aldrig, bara antalet och summan | Finns |
| Ändra en sak i turens packlista: namn, sort, antal, vikt och vem som tar med den. Kommer saken från ens eget förråd går namnet och vikten att spara där också, och då frågar appen om de andra kommande turerna | Finns |
| Turen minns saken: ändras namnet, vikten, storleken, antalet, sorten eller var en sak i Mitt förråd bärs frågar appen "Uppdatera dina turer?", med de kommande turerna förvalda och vad som ändras i var och en. Tidigare turer ändras aldrig. Har man valt ett eget antal, en egen sort eller plats i turen gäller det. Saken visar vilka turer den ligger i och om den skiljer sig från kommande turer, med Uppdatera, och en borttagen sak säger var den ligger kvar. Bara man själv ser kopplingen. I en kopierad tur och en tur från en sparad packlista får ens egna saker förrådets uppgifter direkt, utom det man har ändrat själv, och packlistan säger vad som uppdaterades | Finns |
| Bocka av utan nät: bockarna ligger kvar på telefonen, också när appen stängs, och sparas när nätet är tillbaka. Raden "3 ändringar sparas när du är uppkopplad igen" syns så länge något väntar. Varje sak räknas en gång, och inte alls när man har bockat i och ur igen. Allt annat i packlistan är stängt utan nät | Finns |
| Utskrivbar packlista | Senare |
| Sparade listor (egna mallar) | Finns: Spara turens packlista och Från sparad lista under Sparade listor i turens packning, och under Sparade listor i Mitt förråd en egen sida per lista med vikt och rader att ändra, Ny lista och Gör till min egen för startmallarna |
| Färdiga mallar från MinVandring | Finns: tre startmallar (Fjälltur sommar med tält, Stugtur i fjällen, Helg i skogen) under Sparade listor och i Från sparad lista |
| Ta in en lista i Mitt förråd: klistra in från ett kalkylark, en annan packapp eller vanlig text, eller välj en CSV-fil. Appen läser namn, antal, vikt, kategori och var saken bärs, och man rättar innan något sparas | Finns |
| Välj märke och modell ur katalogen, med storlek på kläder, till en rad i en lista man tar in och till en egen sak i förrådet. Appen frågar när den känner igen modellen, och den egna vikten gäller före katalogens | Finns |
| Delade mallar | Senare |
| Dela packlistan med länk | Senare |

## Mat

| Funktion | Status |
|---|---|
| Matplan per dag, med flera rätter per måltid | Finns |
| Egna rätter med ingredienser | Finns |
| Matkatalog med frystorkade och lufttorkade påsar | Finns, fylls på med data från Astra |
| Egen sida för matkatalogen med sökning, filter, sortering och panel | Finns (`/matplanering/katalog`) |
| Butiksvaror och livsmedel i Matkatalogen: kort med bild, detaljvy med näringen per 100 g, förpackning, allergener och källa, favoriter (`varufavoriter`, filtret Favoriter) och Jämför | Finns (`?vara=`, `?livsmedel=`, `?favoriter=1`). Kortbilderna är rutornas bilder tills Astras kommer (`npm run katalogbilder -- --kort`). Favoriterna i ingredienssökningen kommer senare |
| Matkatalogen i tre delar: påsar, butiksvaror och livsmedel, med måltider och grupper som rutor | Finns, med Astras bilder i rutorna (`public/katalog/`, `npm run katalogbilder`) |
| Torka själv i Matkatalogen: 30 recept och 20 råvaruguider att torka hemma, och Kom igång med grundmetod och säkerhet | Finns (`?del=torka`, och ett recept eller en råvara öppnas i den stora detaljvyn med `?torka=<namn>`. Den gamla adressen `/matplanering/katalog/torka-sjalv/<namn>` leder dit), innehållet i `src/moduler/mat/logik/torkasjalvdata.ts`. Äpple och banan har en gemensam sida med receptet |
| Mina matplaner: nästa tur överst och hur många måltider som saknas i varje tur | Finns (`/matplanering`) |
| Inköpslista med ansvarig | Finns |
| Turen som utskrift och PDF | Finns (`/tur/:id/utskrift`, länk på översikten och i turens huvud från sm): en daterad kopia med kartan, höjdkurvan, etapper och nätter med höjdmeter, maten per dag med vem som bär och äter, kostbehoven som personerna har samtyckt till att visa, och vad var och en tar med med bockrutor och rader där vikt saknas |
| Kcal, protein och matvikt per person och dag | Finns |
| Kostbehov och allergier per deltagare, med samtycke | Finns. Okänt innehåll och okända spår står alltid i matsedeln för den som inte tål allergenen, med (uppgift saknas). Varningarna gäller också Snacks och basvaror. Baljväxter, bovete och pinjenötter går att välja, och ett eget fält som gruppen ser men som appen inte varnar för |
| Varning när en påse inte passar någon i gruppen | Finns |
| Fliken Mat: turens smala rad, Matsedel och Inköpslista med personvalet (en rullgardin: Hela gruppen eller en person, de andras rätter nedtonade) på samma rad, statusraden med måltider planerade och högst två saker och "+2 till", rutnät på dator och en dag i taget i mobil, den öppnade måltiden, vilka som äter bara när det avviker ("O, E", "3 av 4", "2 var"), Kostbehov och Summering ihopfällda | Finns |
| Vem bär maten: ta, släpp och fördela rätterna, med matvikten per person och Hela turen för sig | Finns, i raden Vem bär maten under packlistan på fliken Packning |
| Alla delar: var och en som äter bär sin egen del av det som är i portioner (standard för påsar som flera äter och för Snacks och basvaror per person och dag, ett val för egna rätter, aldrig för det som är för hela gruppen). Räknas i inköpslistan, vikten per person och Fördela jämnt | Finns |
| Hela turen: snacks, fika och basvaror som inte hör till en måltid, med snabbval som chips (ett tryck visar snabbvalet utan märke och butiksvarorna av samma sort), förval och en sammanfattning med Ändra efter ett val, antal med minus och plus, butiksvaror i förpackningar (1 st per person för hela turen), samma sökning som ingredienserna, mängd per person och dag, per person för hela turen eller för hela gruppen, och Alla, Bara jag eller valda personer. I inköpslistan och vikten, och energin för sig i Summering | Finns |
| Förslag med näringsvärden från Livsmedelsverket när man skriver ingredienser i egna rätter och recept | Finns |
| Kostinformation för egna rätter | Senare |
| Skafferi: påsar hemma med antal och bäst före, och favoriter | Finns (`/matplanering/skafferi`), personligt. Samma påse med olika bäst före är egna rader, och datumet kan vara upp till 5 år bakåt. Hemma, Favoriter och Recept som tre delar, sortering och kompakta rader som fälls ut |
| Skafferi: egna rätter hemma och favoritrecept | Finns. En egen rätt hemma har portioner och bäst före och kan kopplas till ett recept. Läggs till i skafferiet eller med Lägg i skafferiet på ett recept, och väljs bland förslagen i Lägg till: den läggs i turen utan ingredienser och bärs av den som väljer den. Stjärna på egna recept och MinVandrings recept |
| Ny egen rätt och Ändra rätten: bara namnet krävs, ingredienserna fälls ut med Lägg till ingredienser för inköpslistan, en rad per ingrediens med näringen från valet under (Ange näring själv annars), och mängderna för dem som äter. I dagvyn och mobilens blad har en egen rätt Lägg till ingredienser eller Ändra rätten. Egna recept har samma fält, per portion | Finns |
| Lägg till i en måltid: fältet Vad blir det? med förslag (hemma, turens egna rätter, påsar och recept, det som passar gruppens kost först och resten märkt Passar inte), det man skrivit alltid först som en egen rätt, och sedan Vem äter (alla förvalda), Vem bär (man själv förvald, Alla delar för en påse som flera äter), Samma på fler dagar och ingredienser för en ny egen rätt | Finns |
| Reservdagen syns som reserv: blågrått band utan årstidsbild med etiketten Reserv och "Äts bara om turen drar ut", streckade kolumner och rutor, aldrig rost status. Två rader i samma måltid med samma namn får märket under namnet | Finns |
| Inköpslistan efter butiksavdelning: runda avbockningsrutor, mängden nära namnet, vem som köper på raden och Hela gruppen eller Mina inköp | Finns |
| Inköpslistan: varor för hand (batterier, tändstickor), Hemifrån med namn (räknas som klar) och Köpt och hemifrån ihopfällt längst ner | Finns |
| Favoriter och det man har hemma först i Lägg till, och "Köp 15 påsar Krispig granola" med "16 behövs till turen, 1 finns hemma" på ens egna rader i inköpslistan | Finns |
| Samma rätt på flera dagar i ett steg i Lägg till (Samma på fler dagar, hopfälld från början), med samma bärare och ätare alla dagar | Finns. Frågan Lägg till ändå kommer bara när rätten redan ligger i samma måltid på en av de valda dagarna (`dubbletterPaDagar` i `src/moduler/mat/logik/mat.ts`) |
| MinVandrings recept bland förslagen i Lägg till, bredvid ens egna | Finns. Ett tryck kopierar receptet till turen (eller använder en rätt med samma ingredienser) och lägger det på vald dag och måltid |
| Egna recept på kontot, att lägga in i vilken tur som helst (kopieras till turen) | Finns (`/matplanering/recept`), personligt |
| Spara en egen rätt i en tur som recept | Finns |
| Tips om mat med källor: energi, vatten och bränsle, packning, kcal per 100 g | Finns som artiklar (`/matplanering/tips/<namn>`) med lästid, viktiga siffror och delar som fälls ut. Bilderna är platshållare |
| MinVandrings recept: 29 recept med ingredienser, steg hemma och på turen och källa, kostfilter, Lägg i turen och Spara som eget recept | Finns (`/matplanering/recept?recept=<id>`, i detaljvyn, och den gamla adressen leder dit), migreringen `receptkatalog` behöver köras. Bilderna är platshållare |
| Gas till köket: patroner som räcker på sommaren och med snösmältning, enligt Primus veckosiffror | Finns, i raden under packlistan på fliken Packning och som förslaget Gas |
| Räcker gasen: gasen i packlistan jämförs med förslaget. Storleken kommer från katalogen eller namnet, och saknas den säger appen det | Finns, i raden Gas till köket. Ett tryck lägger till gasen som fattas |
| Dela recept med andra användare | Senare |
| Proviantering i STF-stugor | Senare |

## Gruppen

| Funktion | Status |
|---|---|
| Deltagare med roller, hund utan konto | Finns |
| Notisklockan uppe till höger: när någon går med i turen via länken | Finns |
| Vänner: förfrågan via mejladress, vänlänk att dela eller kopiera, godkänn och neka i notisklockan (`/vanner`) | Finns |
| Lägg till vänner i en tur, och vänner eller samma vänner som i en tidigare tur när en ny tur skapas | Finns |
| Grupper: spara vänner som en grupp, ny tur med gruppen och gruppen i en tur | Finns |
| Mejl och påminnelser | Nästa, i steg enligt planen för notiser |
| Att göra med ansvarig och datum | Finns: Att göra i gruppen på turens översikt, med förslag |
| Omröstningar om datum, led eller något eget | Finns på turens översikt: alla med konto svarar Passar, Kanske eller Passar inte, och datumen som valdes går att lägga in i turen. De andra i turen får en notis i klockan när någon skapar en omröstning. Mejl om omröstningar kommer senare |
| Senaste i gruppen | Senare |
| Delade kostnader | Senare |

## Säkerhet

| Funktion | Status |
|---|---|
| Färdplan till någon hemma | Finns (`/tur/:id/fardplan`, länk i översikten): avresa, hemkomst och när den hemma ska ringa 112 (dagen efter planerad hemkomst och reservdagarna kl. 18.00), vilka som är med, leden på kartan med höjdkurva och etapperna med nätter. Telefon och bilens plats fylls i för hand. Kontaktperson som sparas i appen kommer senare |
| Kontaktperson och hemkomst | Senare |
| Nödinformation, 112 och täckning | Senare |
| Lavinprognos för vinterturer | Idé |
| Fellista till oss | Byggd, väntar på migreringen `20261229160000_appfel.sql`, hemligheten `FELLISTA_TILL` och att `skicka-mejl` publiceras om. Fel hos inloggade samlas utan vem det gällde och mejlas högst en gång om dagen |

## Karta och leder

| Funktion | Status |
|---|---|
| Etapperna på kartan: rita dagens linje, km från linjen | Byggd (Norge i detalj, Sverige med Thunderforest-nyckel) |
| Planera efter leden: ett förslag dag för dag med var man sover, för leder från en punkt till en annan och för rundor | Byggd (`/tur/:id/etapper?led=`, knappen när en led är markerad): man väljer var man börjar och slutar, stuga, tält eller blandat och antal dagar, byter sovplats per dag och använder förslaget. Båtar, bussar och regler för tältning är inlagda för Kungsleden, Padjelantaleden, Höga Kusten-leden och Södra Kungsleden. 25 rundor, som Jämtlandstriangeln, går att dela på dagar varvet runt |
| GPX-import till etapperna: leden fördelas på dagarna, filen laddas aldrig upp | Byggd |
| Ladda ner turen som GPX, med ett spår per dag, höjder och en punkt där varje dag slutar | Byggd på Etapper (Ladda ner GPX, för alla i turen). I mobilen öppnas delningen när den går |
| Dra en punkt när man ritar en dag: punkten flyttas dit man släpper den, med Ångra, och dagen intill följer med när de satt ihop | Byggd |
| Hur ni bor i listan Alla dagar: stuga, tält eller annat, och om det är bokat | Byggd |
| Maten i korthet på översikten: hur många måltider som är planerade, nästa att planera och en ruta per dag med frukost, lunch och middag, fylld för det som är klart. Ett tryck på en dag öppnar det som saknas där | Byggd |
| Samma mat på fler dagar: en dag i matsedeln kopieras till tomma måltider på andra dagar, med Ångra | Byggd |
| Äter hemma och Äter ute: en måltid man inte behöver ta med mat till räknas som klar, utan inköp, vikt och bärare | Byggd |
| Turen i korthet överst i översikten: kartan med etapperna, och bredvid den sträckan, höjdkurvan, längsta dagen, högsta punkten, hur ni sover och nätter som inte är bokade eller har stängd stuga | Byggd, när någon dag har en linje. Ett tryck på en dag öppnar den på Etapper |
| Bilvägar, parkeringar, hållplatser, stationer och båtar på kartan, så att man ser var turen börjar och hur man tar sig dit (`logik/anslutning.ts`) | Byggd på Etapper, och vägarna också i översikten och Ny tur. I 3D syns samma sak. Avgifter, tider och vinterstängda vägar finns inte |
| Leder och platser på kartan: sök en led och se den markerad, stugor, vindskydd, tältplatser, vatten, eldplatser och mer ur OpenStreetMap för Sverige och Norge | Byggd på Etapper |
| Byta stuga eller slutmål på en dag och vända hela turen | Byggd på Etapper, för den som får ändra turen. Föreslår stugor inom 35 km längs lederna och visar sträcka, höjdmeter och nästa dag innan man byter. Nästa dag ritas som en egen blå linje bredvid. En dag över 25 km går att dela vid en stuga på vägen, också med Dela upp dagen. Stugor inom 20 km fågelvägen som ingen led går till visas med en orange triangel, och då ritar man vägen själv. För de vanligaste paren står det vad som gäller, med källa (`utanledfakta.ts`). Rita egen väg öppnar ritandet för dagen, och en bit utanför de markerade lederna ger en varning. Går att ångra. Gäller dagar som är planerade efter en led, inte ritade dagar och GPX |
| Etapperna på kartan med höjdkurva: leden ritas upp, tryck på en dag och se sträcka, höjdmeter, en kort text och var man sover | Byggd på Etapper när någon dag har en linje (`?dag=`). Höjder finns för dagar som är planerade efter en led som går att dela på dagar (212 leder) och för ritade dagar och GPX, även helt utanför led, egna texter för varje sträcka på Kungsleden och Padjelantaleden, en text om hela leden för 68 till, och annars en text som räknas ut ur höjderna. Varnar när en fjällstation eller stuga från STF är stängd (`stugtider.ts`, tiderna för 2027) |
| Välja stuga, tält eller annat och bocka i Bokad direkt på dagen | Byggd på Etapper, för den som får ändra turen. Stannar man flera dagar gäller valet hela vistelsen |
| Börja planera etapperna: ett sökfält för led eller plats, välj på kartan, fyll i själv med km, rita eller GPX | Byggd på Etapper när inga dagar är ifyllda |
| Förslag på stugor och platser i Från och Till, med km längs lederna | Byggd i formuläret för en dag. Nästa dag följer med när man byter slutmål |
| Gå en del av en led: Från och till i Ny tur och på Etapper visar stugorna man når längs lederna med hur långt det är, och en vald led ritas ut och går att ändra i samma fält. Sökfältet på Hem och i Hitta förstår också två stugor ("Saltoluokta Kvikkjokk") | Byggd (`VarSok`, `FranTill`, `logik/strackor.ts`). Stugorna måste ligga på samma led. En runda går man hela |
| Korta turen: välj var den börjar och slutar bland dagarna som finns, och resten tas bort | Byggd på Etapper (`kortaTuren` i `logik/dagval.ts`). Säger till om bokade nätter, och det går att ångra. Hemkomsten flyttas inte |
| Stanna flera dagar på samma ställe och gå samma väg tillbaka | Byggd på Etapper, även för ritade dagar. Hemkomsten flyttas, och det går att ångra |
| Hundinformation | Senare |
| Leddatabas med svenska leder | Idé |

## Efter turen

| Funktion | Status |
|---|---|
| Anteckningar | Finns (`/tur/:id/anteckningar`): egna anteckningar per tur, delade med gruppen eller bara för en själv. En påbörjad anteckning ligger som utkast på telefonen tills den är sparad |
| Sex frågor efter turen, en i taget: vad användes inte (ur ens egen packlista per kategori och underkategori, eller med egna ord), vad saknades (flera rader), räckte maten, räckte gasen, vad är bra att komma ihåg (flera rader) och vilket betyg får turen (1 till 5). Ett kort på Hem och överst i översikten i 30 dagar efter hemkomsten, tills man har svarat, kryssat bort kortet eller valt Vill inte svara (sparas på enheten). Svaren blir ens egna lärdomar, och de visas överst på Packning och Mat i nästa tur | Finns (`logik/efterTuren.ts` i turer) |
| Kom ihåg till nästa vandring | Finns (`/kom-ihag` och under Anteckningar i turen): personliga lärdomar som visas i nästa tur. Sidan visar vad man ska lämna hemma och ta med (och hur många turer det gäller), mat och gas, bra att veta och ett kort per tur med betyget. En påbörjad lärdom ligger som utkast på telefonen |
| Vad användes och vad inte | Senare |
| Dagbok och bilder | Idé |
| Statistik över åren | Idé |

## Appen

| Funktion | Status |
|---|---|
| Mobil först och datorvy | Finns |
| Hem: nästa tur med dagar kvar, Hitta din nästa vandring med sökning och foton, Fyll på ditt förråd med sex saker i grunden, veckans led, veckans recept och Vem går du med | Finns |
| Hitta: drygt 1 000 leder i hela Sverige med längd, dagar och höjdkurva, de 27 förslagen först. Man väljer landskap, hur länge man vill vara ute, om man vill börja och sluta på samma ställe, och län. Ett tryck visar leden på kartan med etapperna, höjdkurvan och Följ leden, utan att man har någon tur, och Planera turen öppnar Ny tur med leden ifylld. Veckans led på Hem och en led i sökningen öppnas på samma sätt (`?karta=`) | Finns |
| Meny med fem sidor, Hem, Mina turer, Matplanering, Mitt förråd och Vänner, och Ny tur: ett plus i mitten i mobil (där Vänner är en ikon högst upp) och överst i sidomenyn på dator. Kom ihåg är en flik i Mina turer, och Sparade listor och Katalog är flikar i Mitt förråd. Inställningar nås från profilbilden | Finns |
| Fungerar som app på telefonen (PWA) | Finns |
| Ljust och mörkt läge, val under Inställningar som sparas på kontot | Finns |
| Inställningar i en kolumn: profilkortet (namn och bild), mejl, utseende, logga ut på den här enheten eller överallt. Sidan Profil finns inte längre, `/profil` leder hit | Finns |
| Radera kontot i appen: säger vilka turer som raderas och vilka som får en ny ägare, och raderar när man har skrivit ordet radera. Profilbilden tas bort samtidigt | Finns (Inställningar, Edge Function `radera-konto`) |
| Kostbehov på profilen: samtycke en gång, följer med in i varje tur (Från din profil), turens egna går före och de går att dölja i en tur, och den som läggs till av någon annan visar dem först när hen själv öppnar turen | Finns |
| Alltid med: egna saker (medicin, övrigt) som står sist i ens egen packlista i varje tur, bara synliga för en själv, och andra ser bara summan av vikten (Privat 120 g) | Finns |
| Om dig: hemkommun, vandringsnivå och Visa i första hand (herr- eller dammodeller förvalda i katalogen och Mitt förråd) | Finns |
| Fiske och jakt i förrådet | Idé |
