# packning

Packlistan i turen och vikten, och Sparade listor: egna mallar och MinVandrings färdiga listor att lägga i en tur.

## Sidor

- `/tur/:id/packning`: packlistan i turen (`TurPackning`) i två lägen (`logik/packlage.ts`, Packa öppnas av sig självt från två dagar före avresan). Planera (`PlaneraVy`) har startvikten och listan med vem som bär vad, i smala kategoriband (`Kategoriband`, också i Packa och Lägg till utrustning). Raderna under listan (`Merrader`) säger läget och öppnar resten i en panel: Vem bär maten (`VemBarMaten` från mat, `?barmat=1`), Gas till köket (`Gasbehov`, `?gas=1`, i `logik/gaslage.ts`: gasen i packlistan mot Primus förslag, med storleken ur katalogen eller namnet, aldrig gissad), Det gruppen behöver (`Gruppbehov`, `?saknas=1`) och Sparade listor (`Packlistval`). Packa (`PackaVy`) har bockarna för det man själv ska packa. Antalet kvar står i knappen Packa (`packaText`), och i mobil står också stapeln och Visa bara det som är kvar vid valet av läge.
- `/packlistor`: Sparade listor (`Packlistor`), ens egna mallar och MinVandrings listor.
- `/packlistor/:id` och `/packlistor/minvandring/:id`: en lista (`Packlista`).

## Tabeller och funktioner i databasen

`packrader`, `packstatus`, `packmallar` och `packmallrader`, Alltid med i `alltid_med` och `alltid_med_packad` (personliga, med summan för andra via `privat_vikt_i_tur`), och sakerna i `forradssaker` när de kopieras in. `packrad_sak` minns vilken av ens egna saker en rad kommer från (personlig). Funktionerna `ta_med_gemensam`, `spara_packmall`, `anvand_packmall`, `uppdatera_turer_fran_sak` och `folj_forradet` (nya kopior får förrådets uppgifter, utom det man har ändrat själv, `packrad_sak.kopierad`).

## Det viktigaste

- `logik/vikt.ts`: `packvikter`, `startvikter`, `basPerKategori` och `radvikt`, alltså basvikt, förbrukning och total startvikt per deltagare.
- `logik/packlista.ts`: vem som bär en rad (`viktrader`, `statusKarta`, `packat`), `dubbletter`, `detSomSaknas` (bandet överst i listan, `komponenter/Saknasrad.tsx`), `behovstext` (raden Det gruppen behöver under listan), `bandvikt` (vikten i kategoribandet) och `packradFranSak`.
- `komponenter/BorjaMedTyngsta.tsx` och `borjaMed` i `logik/packlista.ts`: ryggsäck, sovsäck och liggunderlag att välja överst i Planera tills något man bär har en vikt, i stället för "minst 0 g".
- `logik/packmallar.ts`: att spara och använda en mall (`tolkaMallnamn`, `mallraderFranForrad`).
- `logik/startmallar.ts`: MinVandrings färdiga listor (`STARTMALLAR`, `startmallTillPackrader`).
- `logik/alltidMed.ts`: Alltid med, `privataVikter` och `medPrivatVikt`. Listan under Inställningar är `komponenter/AlltidMedLista.tsx`, och gruppen i packlistan `komponenter/AlltidMedIPacklistan.tsx`.
- Viktgränsen: `logik/viktgrans.ts` och `komponenter/Viktgrans.tsx`. Var och en sätter sin egen gräns i kilo (`deltagare.max_barvikt_kg`, `satt_viktgrans`), och alla i turen ser den. I appen heter den maxvikt. Den egna står med en stapel direkt i Planera, och allas i viktpanelen. Är någon över den säger också översikten det, och panelen visar det gemensamma som någon annan kan ta.
- `logik/viktfalt.ts`: `tolkaVikt`, att läsa en vikt som skrivs in.
- `komponenter/Packsummering.tsx` och `komponenter/ViktPanel.tsx`: startvikten överst i Planera, på samma rad som Lägg till, och delarna, det tyngsta (`tyngst` i `logik/vikt.ts`) och basvikten per kategori. Från xl står det bredvid listan.
- Version och storlek (`versionstext` och `listnamn` från utrustning) visas under namnet i Planera, i väljaren och i panelerna. `iPacklistan` jämför produkten när både saken och raden har en.
- `logik/byt.ts` och `komponenter/Bytlista.tsx`: byt en sak mot en annan ur förrådet, med skillnaden i vikt och Ångra (`useAngra` i `src/hooks/` och `Angrarad` i `src/components/app/`). En rad utan sak leder också till katalogen (`ValjSak` från utrustning), där valet sparas i förrådet och på raden på en gång. På en gemensam rad som ingen tar med (`kanFylla`) väljer man först hur många och vem, i `komponenter/TaMedSak.tsx`.
- `komponenter/LaggTillUtrustning.tsx` och `logik/valdaSaker.ts`: välj ur förrådet med plus och minus på raden (`Antalsval`). Antalet man väljer följer med till raden, inte antalet i förrådet, och ett eget kök väljer alla sina delar. I en tur visar Nästa vad som händer med varje sak (`Packplanrader`), och där väljs vem som tar med den. I en egen packlista väljs det längst ner och gäller allt i samma omgång.
- `logik/behov.ts`: Alla har var sin. Raden är behovet ("Sovsäck") utan vikt, och min sak sparas som min egen modell, i turen (`nyaRader`), i packlistorna och när en rad byter till eller från Alla har var sin (`medSaken`).
- `logik/radandring.ts`: texten under namnet i Planera (`radtext`) och ändringarna från radens panel (`tolkaRadfalt`, `komponenter/RadPanel.tsx`): namn, sort, antal, vikt och vem som tar med den. Spara i Mitt förråd också (`sakandring`, `sparaRadOchSak` i `hookar/usePacklista.ts`) ger ens egen sak i förrådet radens namn och vikt, när raden är kopplad till den.
- `komponenter/Packlistestart.tsx`: den tomma packlistan för ägaren, Vad vill du utgå från? En egen lista kan bli gruppens (`mallSomGruppensLista` i `logik/packmallar.ts`): det man bar själv blir något alla har var sin av, med ens egen sak redan vald. Det man inte har valt än är gruppens förslag (`vantarPaMig` och `minaVal` i `logik/packlista.ts`).
- Behövs inte för mig: `packstatus.behovs_inte`, `behoverInte` i `logik/packlista.ts` och knappen i `komponenter/RadPanel.tsx`.
- `logik/minLista.ts` och `komponenter/MinLista.tsx`: den som går med lägger in sin egen packlista. Sakerna fyller i hens val på gruppens rader, och resten läggs till hos hen. Gruppens rader och de andras val ändras aldrig.
- `logik/tillPacklistan.ts`, `hookar/useTillPacklistan.ts` och `komponenter/Packplan.tsx`: saker ur förrådet till turens packlista. `sakforslag` säger om saken redan är med, vilka öppna rader den passar på (samma sort, aldrig bara samma kategori) och om någon annan har en likadan. `attSpara` ger det som ska sparas. En rad fylls bara om den är som man såg den, och en ny rad har samma id varje gång man försöker, så inget skrivs över eller läggs till två gånger. Har man redan valt antal eller rad skickas det med (`Forhandsval`). Används av Mitt förråd, `LaggTillUtrustning` och `TaMedSak`.
- `logik/bockar.ts` och `hookar/useBockar.ts`: bocken syns direkt och sparas i bakgrunden. Kön är en för hela appen. Utan nät väntar bocken på telefonen, och appens ram (`useBockarIBakgrunden`) skickar den när nätet är tillbaka. En hämtning som började innan bocken sparades skriver aldrig över den.
- Turen minns saken: `logik/sakensTurer.ts` (vilka turer en sak ligger i och vad som skiljer) och `hookar/kopplingar.ts`. Kopplingen sparas när en rad läggs till ur förrådet eller byter sak (`laggTillNyaRader`, `sparaByte`), alltid efter raden. Frågan Uppdatera dina turer? är `komponenter/UppdateraTurer.tsx` och visas i Mitt förråd, både efter en ändring och från Skiljer sig i sakens vy. Antal, sort och var saken bärs följer bara med när raden har kvar det den fick (`kopierad`).
- Utan nät: `usePacklista` sparar listan på telefonen (`src/lib/utanNat.ts`) och visar kopian när nätet saknas eller är långsamt (`src/lib/hamtaMedReserv.ts`). Turen sparas i `TurRam`. Alltid med sparas aldrig, bara summan av vikten.
- `hookar/usePacklista.ts` och `hookar/usePackmallar.ts`: hämtar, sparar och lyssnar på Realtime. Spara också i Mitt förråd för en ny egen sak är `sparaIForradet` i en tur och `laggTillNySak` i en sparad packlista.
