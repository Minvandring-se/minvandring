# Kartlagren: leder, stugor och platser

På Etapper visar kartan leder, stugor, vindskydd, tältplatser, vatten, eldplatser och andra platser i Sverige och Norge. Allt kommer från OpenStreetMap och ligger som filer i `public/osm`. Appen anropar aldrig OpenStreetMap.

## Uppdatera datan

En av grundarna gör det ungefär en gång i månaden under säsong. Det tar runt 20 minuter, mest nedladdning.

1. Hämta filerna för Sverige och Norge från Geofabrik (https://download.geofabrik.de/europe/sweden.html och https://download.geofabrik.de/europe/norway.html) till en mapp utanför repot, till exempel `C:\Users\andre\osm-leder`. De är tillsammans 2,4 GB och får aldrig committas.
2. Installera pyosmium en gång: `pip install osmium`.
3. Läs ut lederna, stugorna och platserna (under två minuter). Resultatet hamnar i mappen `resultat` bredvid filerna:

   ```
   python scripts/osm/osm_leder.py C:\Users\andre\osm-leder\sweden-latest.osm.pbf C:\Users\andre\osm-leder\norway-latest.osm.pbf
   python scripts/osm/osm_platser.py C:\Users\andre\osm-leder\sweden-latest.osm.pbf C:\Users\andre\osm-leder\norway-latest.osm.pbf
   ```

4. Gör kartfilerna: `npm run kartlager -- C:\Users\andre\osm-leder\resultat`. Saknar `resultat.json` dagen filerna hämtades skrivs den sist i kommandot, till exempel `2026-12-03`. Jämför antalen som skrivs ut med tabellen nedan.
5. Titta på kartan i appen och skapa en PR.

Skripten skriver inget om datan ser fel ut, till exempel om någon av de nio stora lederna saknas.

## Vad som är med

- **Leder:** `route=hiking` med `network` iwn, nwn eller rwn. En lokal etapp (lwn) som ingår i en sådan led följer med. Europalederna E1 och E6, Nordsjöleden och sträckorna som binder ihop dem är borttagna (`arEgenLed`): de går genom hela landet längs andra leder, så att allt såg ut som en enda led. En led utan `name` får namnet på svenska eller norska, eller var den börjar och slutar. Etapperna läggs ihop till sin led (`ledOchEtapp`): "Kungsleden Etapp 1" hör till Kungsleden, och en etapp som bara heter "Ammenäs – Saxenhov" får sin led från OpenStreetMap, här Kuststigen. En etapp som flera leder delar hör till alla (`ledernaForEtapp`): Padjelantaleden och Nordkalottleden går ihop mellan Låddejåkkå och Stáloluokta. Lösa sträckor mellan två platser, som är vanliga i Norge, syns på kartan men går inte att söka på.
- **Stugor, vindskydd, tältplatser och vatten:** alla. Vatten som är märkt som ej drickbart är borttaget.
- **Toppar:** bara de med namn.
- **Eldplatser, rastplatser, utsiktsplatser, vadställen och toaletter:** bara de inom 1 km från en led, eftersom de annars mest ligger vid vägar och i städer.

Hämtat 2026-12-03: 3 354 leder och etapper, varav 257 leder att söka på, 2 575 stugor, 4 765 vindskydd och väderskydd, 2 853 tältplatser, 2 386 vatten, 3 697 eldplatser, 1 532 rastplatser, 30 183 toppar, 2 010 utsiktsplatser, 5 864 vadställen och 3 856 toaletter. Tillsammans 6 MB, 2,4 MB komprimerat.

## De lokala lederna

Kartan visar de stora lederna. De markerade lederna nära hemma (Åkulla bokskogar, Tyresta, Billingen) är för många för den: de skulle göra kartan plottrig och nätet av leder långsamt. De har i stället en egen fil var, går att söka på, syns i Hitta och går att planera som alla andra leder. 1 januari 2027: 901 stycken, varav drygt 600 är rundor.

- `slingor.json`: listan, med länet, platsen den ligger vid och orten där den börjar och slutar.
- `slingor/<led>.json`: leden med stugorna och tältplatserna intill, i samma format som en ruta.
- `hitta.json`: alla svenska leder i Hitta, också de stora, med längd, högsta punkt, landskap, län och om man börjar och slutar på samma ställe.

De görs för sig, ungefär en gång om året, och tar en kvart. `<mapp>` ligger utanför repot och behöver 2 GB:

```
pip install pyarrow shapely numpy osmium
python scripts/osm/hamta.py <mapp>
npm run ledhojder -- punkter <mapp>
python scripts/osm/slingor.py <mapp>
python scripts/osm/naturvard.py <mapp> Leder.geojson
npm run slingor -- <mapp>
npm run ledhojder -- punkter <mapp> nya
python scripts/terrang/terrang.py <mapp> leder
npm run ledhojder -- skriv <mapp> nya
npm run hitta -- <mapp>
```

- **Källan:** lederna kommer ur OpenStreetMaps planetfil och vägarnas form ur Overture Maps, som bygger på samma data. Båda är ODbL. Ingen led är hämtad ur en bok eller från en annan sajt.
- **Med är** märkta leder (`route=hiking` eller `foot`) på minst 4 km som går att gå från ena änden till den andra eller runt.
- **Korta leder** som många åker dit för, till exempel Njupeskärsslingan och Urskogsstigen, är med fast de är kortare. De står i `KORTA` i `slingor.py`.
- **Sju leder** som saknas i OpenStreetMap kommer från Naturvårdsverkets öppna data (CC0) med `naturvard.py`, bland annat Vålådalsfyrkanten och Hovfjällsrundan. Lagret Leder laddas ner från geodata.naturvardsverket.se. Klintkustleden finns bara i två delar där, och heter därför så. Skriptet stannar om en led har hål eller om längden inte stämmer.
- **Borta är** elljusspår, motionsspår, tillgängliga spår, etapper, länkar och leder där vägen har hål. Lederna som har många grenar utan en tydlig runda går inte att planera och är också borta.
- **Namnen:** heter leden bara en färg får den reservatet eller orten efter sig, till exempel "Gul led, Malmslätt". Saknar den namn heter den "Vandringsled vid" och orten.
- **En runda** (`ledvag.ts`) får vara hälften av ledens hela längd, eftersom lokala leder ofta har genvägar och ett spår till parkeringen.
- **Landskapet:** fjäll är leder norr om Dalarnas södra del som når 650 m, kust är de där minst hälften ligger inom 2 km från havet, och resten är skog.

## Stugorna vi har lagt till

Stugor som saknas i OpenStreetMap, eller som står där utan namn, ligger i `src/moduler/turer/logik/egnastugor.ts` och läggs på kartan när en ruta hämtas. De ligger alltså inte i utdraget, och `npm run kartlager` tar inte bort dem. Med är bara stugor där läget är bekräftat av Naturvårdsverkets öppna data eller av den som sköter stugan, och där man får sova. Varje stuga har en länk till sidan med uppgifterna. Gå igenom listan en gång om året. Har en stuga kommit med i OpenStreetMap med namn tas den bort här. Kör `npm run slingor` och `npm run hitta` efter en ändring.

Kör `npm run hitta` också efter `npm run kartlager`, annars stämmer inte längderna i Hitta.

## Vägar, parkeringar, hållplatser och båtar

Kartan visar hur man tar sig till leden. Filerna ligger i `public/osm/anslutning`, en `<ruta>.json` med de större vägarna, båtlinjerna och platserna, och en `<ruta>-sma.json` med de små vägarna, som bara hämtas från zoom 11,5. Källan är OpenStreetMap via Overture Maps (ODbL). Parkeringar vid naturreservat och nationalparker som saknas där läggs till ur Naturvårdsverkets öppna data (Anordningar, CC0), 341 stycken i januari 2027. Gör om dem efter `npm run kartlager` och `npm run slingor` (ungefär en minut, och första gången några minuter för nedladdningen, 700 MB):

```
pip install pyarrow shapely numpy pyproj
python scripts/osm/anslutning.py <mapp>
```

- **Parkeringar och busshållplatser** är med inom 400 m från en led, och inom 1,5 km från en leds ände. **Stationer och båtar** är med inom 1,5 km, och 3 km från en ände. Privata parkeringar, kundparkeringar, garage och gatuparkering är borta. Ligger flera inom 250 till 300 m blir de ett märke.
- **Vägarna:** större vägar överallt i rutorna. Små vägar inom 4 km från en led, och gator och infarter bara vid en parkering som är med. Vägar som är stängda för bilar är borta. Skogsbilvägar som är märkta som traktorväg är inte med.
- **På etappkartan** (`anslutningsmarken.ts`) visas bara det som ligger nära turens egen linje, och utzoomat bara där turen börjar och slutar. Det som skulle hamna bakom en siffra läggs på rad under den (`placeraMarken` i `logik/anslutning.ts`). De små kartorna i översikten och Ny tur har bara vägarna.
- **På kartan där man söker och ritar** går Parkeringar, Tåg, buss och båt och Bilvägar att slå av under Leder och platser. Den detaljerade kartan har egna vägar.
- **Vi vet inte** vad det kostar, om vägen är öppen på vintern eller vilka tider bussen och båten går. Rutan säger åt en att kolla det. Skriv aldrig ut avgiften ur kartdatan.

2 januari 2027: 12 958 parkeringar, 11 542 busshållplatser, 660 stationer och 560 båtplatser. 24 MB, och ungefär 10 till 200 kB per ruta med gzip.

## Filerna

- `index.json`: dagen datan hämtades och vilka rutor som finns.
- `leder.json`: lederna som går att söka på, de längsta först, med land, område och vilka rutor de går i.
- `rutor/<x>_<y>.json`: alla leder (cirka 10 m) och platser i en ruta på 1° × 0,5°. Hämtas från zoom 9, bara de som syns.

Utzoomat ritas inga leder, eftersom alla på en gång ser ut som ett enda nät. Man söker fram en led i fältet under kartan, eller trycker på en när man har zoomat in, och då markeras hela leden medan de andra tonas ner.

Formatet står i `src/moduler/turer/logik/kartlager.ts` och görs av `kartlagerimport.ts` bredvid. Stugorna visas från zoom 9 och de andra platserna från zoom 11, högst 300 åt gången.

## Planera efter leden

Appen räknar fram en leds väg ur filerna när man trycker på Planera efter leden (`src/moduler/turer/logik/ledvag.ts`). Av 260 leder i listan går 187 från en punkt till en annan och kan delas på dagar. Dessutom går 25 rundor att dela på dagar, till exempel Jämtlandstriangeln. Resten är så korta att de går på en dag eller har många grenar.

- Bitarna läggs ihop till den längsta vägen utan omvägar. Glapp under 500 m lagas. Större glapp räknas inte in i avståndet, och dagen får en text om att kartan saknar en bit.
- Stugor, tältplatser och vindskydd inom 800 m från leden är sovplatser. Raststugor och rastskydd (`shelter_type=basic_hut`, eller med det i namnet) är till för pauser och nödfall och föreslås aldrig.
- En runda läggs ihop varvet runt (`varv` i `ledvag.ts`). Stugor som ligger på ett stickspår upp till 5 km från rundan nås fram och tillbaka, som Sylarna på Jämtlandstriangeln. Var man börjar är turens startpunkt eller `BORJAR_I` i `ledfakta.ts`.
- `src/moduler/turer/logik/ledfakta.ts` har det kartan inte vet, med källa: ändarnas namn, båtar och bussar, och områden där man bara får tälta på anvisade platser. En ny led läggs till där när den har jämförts med en officiell källa.
- Efter `npm run kartlager`: kör `npm test`. `ledvag.test.ts` säger till om en stuga som `ledfakta.ts` pekar på har försvunnit eller bytt namn, eller om avstånden skiljer mer än 3 km från källorna.

Jämfört 2026-12-28: Kungsleden mot STF och Padjelantaleden mot Länsstyrelsen Norrbotten, etapp för etapp. Kartan ger oftast någon kilometer kortare än källorna. Höga Kusten-leden är 136 km på kartan och 129 km enligt Höga Kusten Turism, och Södra Kungsleden 346 km mot ungefär 350 km. För de två är bara hela längden jämförd.

## Ställena längs lederna

`public/osm/ledstallen.json` har stugorna och orterna längs varje led med hur långt det är dit, för sökningen mellan två stugor (`logik/strackor.ts`). Den görs med `npm run ledstallen`, efter `npm run kartlager` och `npm run kartnamn` och när en stuga har lagts till i `egnastugor.ts`. Testet i `strackor.test.ts` säger till när filen inte stämmer med kartan längre.

## Ledernas etapper

När man väljer en led i Ny tur visas dess etapper med stugorna, tältplatserna och vindskydden på vägen (`Ledetapper`), och Planera efter leden följer dem när man går hela leden, eller en del som börjar och slutar vid etapper, och turen har lika många dagar eller inga. Etapperna ligger i `public/osm/etapper.json` och görs med `npm run etapper`, efter `npm run kartlager` och `npm run slingor`. Testet i `ledetapper.test.ts` säger till när filen inte stämmer med kartan längre.

- De flesta ligger i OpenStreetMap som delar av leden med egna namn. `logik/etappimport.ts` lägger ut dem på leden och tar bara med leder där de täcker minst 85 procent, ligger efter varandra och har rätt längd. Skriptet skriver ut varför en led inte kom med.
- Några är skrivna av för hand från dem som sköter leden, i `scripts/osm/etapper-kallor.json`: bara orterna, längden och en länk till källan. Kopiera aldrig texter. Går något inte att kontrollera, lämna det utanför.
- Saknar etappen namn i kartan heter den efter orten, stugan eller platsen inom ungefär en kilometer, annars bara Etapp 7.
- Leder utan etapper får ett eget förslag, räknat som i Planera efter leden. Det heter alltid Vårt förslag på dagar, så att ingen tror att det är ledens egna.
- Leder som har egna etapper som vi inte har (`finns` i källfilen) får en länk till dem.

## Byta stuga och vända turen

I etappvyn byter man stugan där en dag slutar (`src/moduler/turer/logik/bytstuga.ts`). Då läggs alla leder i rutorna runt dagen ihop till ett nät (`lednat.ts`), och vägen är den kortaste längs markerade leder, också när den byter led på vägen. Så går det att gå via Kutjaure i stället för Kisuris på Padjelantaleden. En lös ände som slutar inom 300 meter från en annan led kopplas till den, också mitt emellan två punkter, och en stuga fäster hellre vid en riktig led än vid en lös slinga kortare än 2 km.

- Ligger båda platserna på en led som turen följer går vägen längs den, så att båtar och texter ur `ledfakta.ts` följer med.
- Bitar som går minst 300 m över vatten är båtar och räknas aldrig som väg. De hittas i höjdmodellen.
- Stugor inom 35 km längs lederna föreslås, men aldrig raststugor och rastskydd.
- I turen sparas som förut bara namn, km, boende och en led. Kartan hittar vägen igen ur namnen, om kilometrarna stämmer.
- Texter om sträckor som inte följer en led hela vägen står i `STUGTEXTER` i `ledfakta.ts`.

Jämfört 2026-12-29: Låddejåhkå till Kutjaure blir 17,0 km (Naturkartan 17,0 och ut.no 17,2) och Kutjaure till Vaisaluokta 17,0 km (Naturkartan 18,0 och ut.no 15,3). Höjdmetrarna blir ungefär 240 och 300 mot 319 och 347 på ut.no, så de är ungefärliga.

Medan man väljer stuga ritas nästa dag bredvid dagen där de går på samma led (`bredvid` i `logik/etappvy.ts`). Är dagen eller nästa dag över 25 km föreslås stugor som ligger på vägen (`delningar`, högst 10 procents omväg), och `delaDag` lägger in en dag till.

En stuga som ingen led når på 35 km men som ligger inom 20 km fågelvägen får `utanLed` i `bytesval`. Den går bara att välja genom att rita vägen, och linjen sparas med bytet (`ritaderader`).

En ritad dag jämförs med de markerade lederna i rutorna (`logik/utanforled.ts`). Ligger minst en kilometer mer än 300 meter från alla leder visas en varning, både när man ritar och på dagen. Linjen ritas alltid för hand, och punkter från kartdatan kopieras aldrig in i den.

## Förslag på platser i Från och Till

När man ändrar en dag föreslår fälten stugor, stationer och orter (`logik/platsnamn.ts`, `hookar/usePlatsforslag.ts`). De som går att nå längs lederna från där dagen börjar kommer först, med km. Namnen ligger i `public/osm/namn/platser.json`, och namnen på sjöar och toppar på kartan i `public/osm/namn/karta`. `npm run kartlager` rör dem inte. Så görs de om:

```
pip install pyarrow shapely
python scripts/osm/namn.py <mapp>
npm run kartnamn -- <mapp>
```

Datan är OpenStreetMap via Overture Maps (ODbL). Rutorna i `namn/karta` har sjöarna, topparna och orterna i hela Sverige och Norge, och `namn/orter.json` de större orterna för kartan när man har zoomat ut.

Kartan där man söker leder, ritar och läser in GPX (`Kartvy.tsx`) visar samma terrängkarta som etappvyn, med namn på orter, stugor, sjöar och toppar (`gallraNamn` i `logik/platsnamn.ts`). Detaljerad är Thunderforest eller Kartverket, med vägar och stigar. Den är alltid ljus.

## Vilodagar och samma väg tillbaka

En dag som slutar där den börjar (samma Från och Till, 0 km) är en dag man stannar (`arVila` i `logik/etapper.ts`). Stanna här och Gå samma väg tillbaka lägger in dagarna, flyttar resten av turen och ändrar hemkomsten, allt med Ångra (`logik/dagval.ts`). Det går också på ritade dagar och GPX. En dagstur har samma Från och Till men en sträcka (`arDagstur`), och står på kartan där man sover tills den ritas. Lägg till en dag lägger in en dag, vilodag eller dagstur var som helst (`laggInDag`).

Scrollhjulet zoomar etappkartan. Sidan rullar vidare när kartan glider in under pekaren och när man redan ser hela turen, och i översikten rullar hjulet alltid sidan.

## Stängda stugor

`logik/stugtider.ts` har öppettiderna för STF:s fjällstationer och stugor på de vanligaste lederna, med källa och dagen de kontrollerades. Etappvyn varnar när natten är utanför dem. Tiderna gäller ett år i taget: gör om dem när STF har lagt ut nästa år. En natt ett år som saknas ger ingen varning.

## Texterna i etappvyn

1. Kungsleden, Padjelantaleden och vägen via Kutjaure har egna texter för varje sträcka, i `src/moduler/turer/logik/ledfakta.ts`.
2. 68 leder till har en kort text om hela leden och en länk, i `ledtexter.ts`. Varje text är skriven efter sidan i länken. Skriv aldrig en text utan källa, och kopiera inte meningar.
3. En dag utan egen text får en som räknas ut ur höjdkurvan och platserna på leden (`dagstext.ts`): hur backig den är, var det är brantast och högst och vad man passerar.

## Höjderna och terrängkartan

Höjdkurvorna i etappvyn ligger i `public/osm/hojd`, en fil per led som går att dela på dagar, med höjden var 100:e meter. Höjderna för alla leder i nätet ligger i `public/osm/nat`, en fil per ruta med samma ordning på linjerna som i `rutor`. Terrängkartan ligger i `public/terrang`: gråskala i 512 px, hela Sverige och Norge till zoom 8 och runt lederna på zoom 9 och 10, tillsammans ungefär 44 MB. Appen hämtar bara rutorna som syns. Från zoom 11 räknar appen själv ut skuggorna och höjdkurvorna ur höjdrutorna i `public/hojd` (`logik/finterrang.ts`), i bakgrunden (`hookar/terrangko.ts` och `terrang.worker.ts`), så att kartan inte hackar, och vattnet tas från `public/vatten`. Appen färgar den med `--color-terrang-*` i `src/index.css`, så nya färger kräver inga nya filer. Allt är uträknat ur Copernicus DEM GLO-30, och sjöarna är från Copernicus och OpenStreetMap. Copernicus egen karta över vatten saknar mer än hälften av sjöarna med namn, även stora som Pieskehaure och Gjende, så `sjoar.py` fyller på dem, tillsammans med älvarna.

Gör om dem efter `npm run kartlager`. Annars visas ingen höjdkurva för en led vars längd har ändrats:

```
pip install numpy scipy pillow tifffile imagecodecs pyarrow shapely
npm run ledhojder -- punkter <mapp>
python scripts/terrang/terrang.py <mapp>
python scripts/terrang/sjoar.py <mapp>
python scripts/terrang/terrang.py <mapp> rita
npm run ledhojder -- skriv <mapp>
```

Mappen ska ligga utanför repot och behöver ungefär 8 GB. Det tar runt tio minuter. Ska bara bilderna göras om räcker raden med `rita`. Ska bara nätet göras om: lägg till `nat` i stället. Ska bara nya leder få höjder: `npm run ledhojder -- punkter <mapp> nya`, `terrang.py <mapp> leder` och `npm run ledhojder -- skriv <mapp> nya`.

Ritade dagar och GPX, också helt utanför led, får sina höjder när kartan öppnas (`logik/hojdrutor.ts`): webbläsaren läser `public/hojd`, och där en ruta saknas hämtas den från Mapzens Terrain Tiles genom vår egen adress `/hojdrutor` (`vercel.json`, och `vite.config.ts` lokalt), så att besökarens adress aldrig når dem. Höjderna sparas inte i databasen. De hämtas vid zoom 10 och inte 11: vid 11 är delar av norra Sverige från ArcticDEM, som ligger ungefär 30 meter för högt, och då blir det backar som inte finns.

Höjdrutorna i `public/hojd` är från Copernicus, i hela meter vid zoom 10: alla fjäll i Sverige och runt lederna, 1 564 rutor och ungefär 48 MB. De görs med `python3 scripts/terrang/hojdrutor.py` (en minut eller två). Terrängkartan ritas bara av dem, och där de saknas visas rutan ur `public/terrang` förstorad. Terrain Tiles får inte användas till kartan: de är ihopsatta av flera källor och ger raka streck där källorna möts, till exempel vid Låddejåhkå.

Vattnet nära ligger i `public/vatten`, en ruta för varje höjdruta, ungefär 24 MB: sjöar, hav, breda älvar och bäckar som linjer ur Overture Maps (OpenStreetMap). Från zoom 11 ritar appen kartan av dem och höjderna (`logik/vattenruta.ts`), så stränderna är skarpa. Bäckarna syns efter storlek: älvar från zoom 11, större bäckar från 12 och resten från 13. Längre ut kommer sjöarna och älvarna från `public/terrang`. Ordningen när vattnet görs om: `python3 scripts/terrang/vatten.py` (några minuter, behöver ungefär 5 GB minne) och sedan `python3 scripts/terrang/kart3d.py --vatten`, som byter vattnet i 3D utan att röra höjderna och bilderna.

Höjderna jämnas ut över 250 m, och skillnader under 5 m räknas inte som upp eller ner. Antalet höjdmeter beror mycket på hur man räknar, så appen kallar dem ungefärliga. Kontrollerat 2026-12-29: högsta punkten på Padjelantaleden blir 953 m, och STF anger 960 m.

Texterna om ledernas delar står i `ledfakta.ts`. De är skrivna av oss efter STF:s sidor, aldrig kopierade, och går att läsa åt båda hållen.

## Hund i nationalparker

När en hund är med på turen säger Etapper och 3D till om en dag går minst 1 km inne i en nationalpark där hund är förbjuden 1 maj till 31 december. Gränserna ligger i `public/osm/hundparker.json` och görs med `python3 scripts/osm/hundparker.py` (Overture Maps, förenklade). Reglerna är skrivna för hand i `logik/hundregler.ts` från Naturvårdsverkets föreskrifter (NFS 2013:10, ändrad genom NFS 2023:15). Gå igenom dem en gång om året. Parker utanför fjällen är inte med.

## Visa i 3D

Knappen Visa i 3D på Etapper visar turen på en karta i 3D (`komponenter/Visa3D.tsx`, `karta3d.ts`, `logik/kart3d.ts`). Där går det att lägga in en stuga som turen inte stannar vid (`stugforslag`) och byta en där den stannar (`bytesforslag`, högst tre, samma regler som Byt stuga på den vanliga kartan). Sök hittar stugorna och topparna i området också utan de samiska tecknen (`sokStugor`, `sokToppar`). Allt annat ändras på den vanliga kartan. Den är ritad direkt i WebGL 2, utan nytt paket.

- Kartan byggs av rutor i ett gemensamt nät för hela fjällen (`NIVAER` i `logik/rutor3d.ts`, samma i skriptet), i tre skärpor från 60 till 240 meter mellan höjdvärdena och ett grövre omland. Appen hämtar rutorna runt turen, minst 6 × 6 mil, och väljer en grövre skärpa för långa turer så att telefonen orkar. En tur kan gå över från ett område till ett annat.
- Knappen syns när det finns skarpa rutor längs hela turen (`omradeForTuren`), också för turer man har ritat själv. I dag finns hela de svenska fjällen, från söder om Sälen till Treriksröset, med fjällen på andra sidan gränsen där lederna går över, och Muddus nationalpark. Området är ungefär samma som Lantmäteriets fjällkarta. Går en dag utanför visas bara den vanliga kartan.
- Rutorna ligger i `public/3d/<nivå>` (höjder i `.bin`, bild i `.webp`) namnen i `public/3d/namn` och vattendragen i `public/3d/vatten`, och hämtas först när man trycker: ungefär 2 till 3 MB i telefonen. Listan `logik/rutor3d.json` har ett märke per ruta, som står i adressen. Görs en ruta om ändras märket, och därför kan telefonen spara rutorna ett år (`vercel.json`).
- Med satellitbild på hämtas bilden i full skärpa (tio meter per bildpunkt, `public/3d/skarp`) när man har zoomat in, en ruta i taget runt det man tittar på, ungefär 1 MB i telefonen per ställe (`komponenter/skarpbild3d.ts`). Kartan öppnas alltså lika snabbt som förut, och minnet på grafikkortet växer aldrig. Äldre telefoner, långsamma nät och den som sparar data får den vanliga bilden, liksom en telefon där minnet har tagit slut. Färgerna följer den vanliga bilden. Rutorna görs med `python scripts/terrang/kart3d.py <mapp> <område> --skarpt` och finns för alla rutor på nivå 0.
- Visa i 2D (`?vy=2d`) öppnar den vanliga kartan (`Etappkartvy` med `hel`) över hela skärmen, med samma panel som i 3D: dagarna, Sök, stugorna, förslagen på väg och Följ leden (`komponenter/karta2d.ts`, som styrs på samma sätt som `karta3d.ts`). Den detaljerade kartan visas först, och terrängkartan går att välja. Knappen finns för alla turer med en linje, också där det inte finns någon karta i 3D. Landskapet till 3D hämtas inte förrän man byter dit. Har man zoomat själv ligger zoomen kvar när man pausar, fortsätter och börjar följa leden, och ett tryck på kartan pausar och fortsätter.
- En led utan tur (`?karta=`, `LedPaKartan.tsx`) visas i samma vy med ledens etapper eller vårt förslag på dagar (`dagarForLeden`). En led utan etapper är en enda sträcka. De knappt 50 leder som har flera vägar, till exempel Sörmlandsleden, går inte att följa, och då leder en knapp till Ny tur.
- Följ leden stannar till där man sover och visar natten på skylten (`natter3D` i `logik/kart3d.ts`). Medan den går zoomar, vrider och lutar man utan att den pausar (`sikt` i `karta3d.ts`), och valet ligger kvar till nästa dag. Ett tryck pausar.
- Rutorna packas upp och sätts ihop i bakgrunden (`hookar/bygg3d.ts` och `bygg3d.worker.ts`), och på sidan om webbläsaren inte klarar det.
- Runt området ligger omlandet (nivå 3): samma landskap fast grövre, 13 till 25 mil åt varje håll, så att kartan inte tar slut. Det fyller också hörnen där skarpa rutor saknas. Höjderna är från Copernicus, och bilden och vattnet från ESA WorldCover. Bilden är årets medelvärde, så skriptet byter vårsnön mot barmark. Färgerna är desamma för hela fjällen (`scripts/terrang/omlandsfarg.json`), och ett nytt områdes satellitbild anpassas till dem. Vid kanten går det ena över i det andra i skuggaren (`karta3dSkuggare.ts`), och längst bort försvinner landet i diset.
- Man drar för att flytta, som på den vanliga kartan, och zoomar mot det man pekar på. Höger musknapp, skift eller två fingrar vrider och lutar, och två tryck zoomar in.
- Man väljer dag i raden i panelen eller genom att trycka på leden. Trycker man på en stuga flyger kartan dit, och knappen Följ dag 9 till Stáloluokta åker längs den dagen. Vilken dag det blir räknas ut ur dagen man har valt (`dagarFran`): den som börjar där, eller nästa när den valda slutar där. Kommer man dit flera gånger och har hela turen vald frågar den. Följ leden för hela turen går vidare dag för dag, men för en vald dag stannar den när dagen är slut. Rör man kartan medan den åker pausas den, och Fortsätt och Börja om ligger i panelen.
- Dagen är densamma i 3D och på den vanliga kartan: den står i adressen (`?dag=2&vy=3d`) och byts utan nya steg i historiken. Krysset, Esc och bakåtknappen går till samma dag på den vanliga kartan (`efter3D` i `Etappvy.tsx`).
- Pekar man i höjdkurvan (`Kurva3D.tsx`), eller trycker på till exempel 3 broar (`Langs3D.tsx`), visas platsen på kartan med avståndet från dagens start. Går dagen förbi samma plats två gånger är det två rader.
- Har turen ett datum och stugan är stängd då står det i rutan om stugan och i panelen, med samma tider som på den vanliga kartan (`stugtider.ts`). Saknas tider för året säger rutan att vi inte vet.
- I Ny tur visar Se leden i 3D den valda leden innan turen finns (`Led3D.tsx`). Där tittar man bara.
- Trycker man på en stuga står det när den är öppen (`logik/stugtider.ts`), vad som finns där och en länk till dess sida (`logik/stugfakta.ts`, skrivet för hand efter källan). En stuga utan egen text får det som kartdatan vet. Uppgifterna kollas om varje år tillsammans med öppettiderna.
- För en stuga utanför turen kommer vägarna dit direkt efter öppettiderna, och fakta om stugan under dem. En stuga som man bara når med båt (`hit` i `logik/stugfakta.ts`, som Ritsem) får en mening om båten i stället för vägar. Byt stuga syns bara när en annan stuga går att nå samma dag. Ett tryck på kartan bredvid allt stänger stugan, men inte ett förslag man läser.
- Stugorna är de i platslistan och våra egna (`allaStugor` i `logik/egnastugor.ts`), också när orten heter likadant.
- På skärmar från 64 rem ligger rutan om stugan till höger om den på kartan, som en pratbubbla som följer med när man flyttar kartan (`placeraBubbla` i `karta3d.ts`). Krysset stänger rutan och låter kartan ligga kvar. På mindre skärmar ligger samma innehåll i panelen längst ner. Kartan vrids så att vägarna till en stuga inte hamnar under rutan (`passa`).
- Stannar turen inte vid stugan visas högst tre sätt att gå dit (`stugforslag` i `logik/stugaitur.ts`): var man lämnar turen, stugorna på vägen och var man är tillbaka. Vägen räknas i nätet av leder, högst 35 km per dag. Turen kan också börja eller sluta på ett annat ställe som båten går till (`ANDRA_ANDAR`), så att man kan gå via Kutjaure till Vaisaluokta i stället för till Änonjálmme. Alla förslag ritas samtidigt, med var sitt nummer och sin färg (`--color-forslag-a` till `-c`), och bredvid varandra där de går samma väg. Man väljer ett i listan eller på kartan och ser då längd, höjdmeter, höjdkurva och varje dag. Förslaget läggs in med en knapp av den som får ändra turen, och det går att ångra. Dagar man har ritat själv och vilodagar ersätts aldrig. Finns ingen led dit får man rita egen väg på den vanliga kartan.
- Broar, vadställen, båtar, vindskydd, tältplatser, vatten, eldplatser, rastplatser och utsiktsplatser nära turen visas för dagen man har valt (`passerar3D`), med en ikon på håll och namnet när man har zoomat in. Broarna och båtarna ligger i `namn.json` och kommer från Overture Maps (OpenStreetMap), och resten från `public/osm/rutor`. Alla broar och vadställen finns inte i OpenStreetMap, så texten säger vad kartan visar. Ett vadställe som i själva verket är en bro tas bort i `BRO_INTE_VAD` (`logik/kartlager.ts`), med källan bredvid. Ta inte bort ett vad bara för att det ligger en bro i närheten.
- Alla toppar som har ett namn i OpenStreetMap finns med (ur Overture Maps). Kartan visar de som får plats, de högsta först, och fler när man zoomar in. Saknas höjden där står bara namnet.
- Bilvägarna, parkeringarna, hållplatserna, stationerna och båtarna kommer ur samma filer som på den vanliga kartan (`public/osm/anslutning`), så inget behöver göras om för 3D. Små vägar hämtas bara i rutorna där turen går. Märkena är det som ligger nära turen (`ankomster3D` i `logik/anslutning.ts`), och det som skulle hamna bakom stugan där turen börjar eller slutar läggs under eller bredvid den, ett av varje slag.
- Älvarna, jokkarna och bäckarna är linjer ur samma källa (`logik/vattendrag3d.ts`). De har tre storlekar: 3 för det som är älv eller jokk i kartdatan, 2 för bäckar som samlar mer än ungefär en mil vattendrag, och 1 för resten, som syns när man har zoomat in. Namnen syns på nära håll. Alla bäckar finns inte i OpenStreetMap, och en del torkar ut på sommaren.
- Områdets höjder är från Copernicus, sjöarna och de breda älvarna från `public/vatten`, sjönamnen ur `public/osm/namn/karta` och bilden från Sentinel-2. Färgerna är `--color-karta3d-*` i `src/index.css`.

Så läggs ett nytt område till: skriv en rad med namn och ram i `OMRADEN` i skriptet och kör det. Skriptet letar själv upp de molnfriaste dagarna i juli och augusti, säger till om det saknas något, och hoppar över rutor som redan finns (`--om` gör om dem). `<mapp>` är en tom mapp utanför koden för det som hämtas.

```
pip install numpy pillow rasterio pyarrow shapely mgrs
python scripts/terrang/kart3d.py <mapp> <område>
python scripts/terrang/kart3d.py --prova
```

`--prova` kontrollerar att rutorna sitter ihop i kanterna och att listan stämmer. Titta sedan på bilden efter moln och snö, skriv fakta om stugorna i `logik/stugfakta.ts` och öppettiderna i `logik/stugtider.ts`, och se till att årtalen på sidan Källor stämmer.

`npm run prov3d` klickar runt i kartan i en riktig webbläsare, i mobil- och datorstorlek (`prov/3d/klick.mjs`). Det körs på GitHub vid varje ändring. `npm run prov3d -- --bara=runda` kör bara de prov som heter så, och `npm run prov3d -- --bilder` sparar skärmbilder i `node_modules/.prov3d/bilder`.

## Licensen

Satellitbilderna i 3D är Copernicus Sentinel-2, gratis med källan "Contains modified Copernicus Sentinel data" och årtalen på sidan Källor. Omlandet är från ESA WorldCover (CC BY 4.0), som också har sin källtext där. Höjderna och terrängkartan bygger på Copernicus WorldDEM-30. De är gratis att använda, men källtexten och friskrivningen på sidan Källor måste stå kvar, liksom Copernicus på kartan. Sjöarna i terrängkartan är från OpenStreetMap, som också ska stå på kartan.


Datan är © OpenStreetMap-bidragsgivarna och används under ODbL 1.0 (https://www.openstreetmap.org/copyright).

- De lokala lederna är hämtade via Overture Maps (© OpenStreetMap contributors, Overture Maps Foundation), som också står på sidan Källor.
- Källan anges på kartan, på sidan Källor och i varje fil.
- ODbL kräver att den som vill kan få utdraget eller sättet att skapa det. Repot är publikt med både filerna och skripten. Görs repot privat måste de publiceras på annat sätt.
- Utdraget hålls åtskilt från vår egen data. Ingen geometri och inga id kopieras därifrån till `etapper.linje`, katalogerna eller leddatabasen. Trycker man på en stuga medan man ritar hamnar punkten där man trycker, aldrig på stugans plats i utdraget. Dagar som är planerade efter en led sparar ledens namn, orternas namn och avstånden, och linjen räknas fram varje gång den visas.
