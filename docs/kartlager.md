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

4. Gör kartfilerna: `npm run kartlager -- C:\Users\andre\osm-leder\resultat`. Jämför antalen som skrivs ut med tabellen nedan.
5. Titta på kartan i appen och skapa en PR.

Skripten skriver inget om datan ser fel ut, till exempel om någon av de nio stora lederna saknas.

## Vad som är med

- **Leder:** `route=hiking` med `network` iwn, nwn eller rwn. En lokal etapp (lwn) som ingår i en sådan led följer med. Europalederna E1 och E6, Nordsjöleden och sträckorna som binder ihop dem är borttagna (`arEgenLed`): de går genom hela landet längs andra leder, så att allt såg ut som en enda led. En led utan `name` får namnet på svenska eller norska, eller var den börjar och slutar. En etapp som saknar allt det får namnet på leden den hör till.
- **Stugor, vindskydd, tältplatser och vatten:** alla. Vatten som är märkt som ej drickbart är borttaget.
- **Toppar:** bara de med namn.
- **Eldplatser, rastplatser, utsiktsplatser, vadställen och toaletter:** bara de inom 1 km från en led, eftersom de annars mest ligger vid vägar och i städer.

Hämtat 2026-12-03: 3 355 leder, 2 575 stugor, 4 765 vindskydd och väderskydd, 2 853 tältplatser, 2 386 vatten, 3 697 eldplatser, 1 532 rastplatser, 30 183 toppar, 2 010 utsiktsplatser, 5 866 vadställen och 3 856 toaletter. Tillsammans 6 MB, 2,4 MB komprimerat.

## Filerna

- `index.json`: dagen datan hämtades och vilka rutor som finns.
- `oversikt.json`: de nationella och internationella lederna, förenklade till cirka 200 m. Visas utzoomat.
- `rutor/<x>_<y>.json`: alla leder (cirka 10 m) och platser i en ruta på 1° × 0,5°. Hämtas från zoom 9, bara de som syns.

Formatet står i `src/moduler/turer/logik/kartlager.ts` och görs av `kartlagerimport.ts` bredvid. Stugorna visas från zoom 9 och de andra platserna från zoom 11, högst 300 åt gången.

## Licensen

Datan är © OpenStreetMap-bidragsgivarna och används under ODbL 1.0 (https://www.openstreetmap.org/copyright).

- Källan anges på kartan, på sidan Källor och i varje fil.
- ODbL kräver att den som vill kan få utdraget eller sättet att skapa det. Repot är publikt med både filerna och skripten. Görs repot privat måste de publiceras på annat sätt.
- Utdraget hålls åtskilt från vår egen data. Ingen geometri och inga id kopieras därifrån till `etapper.linje`, katalogerna eller leddatabasen. Trycker man på en stuga medan man ritar hamnar punkten där man trycker, aldrig på stugans plats i utdraget.
