# utrustning

Mitt förråd, ens egna saker med vikt, och Utrustningskatalogen med MinVandrings produkter.

## Sidor

- `/forrad`: Mitt förråd (`Forrad`): lägga till från katalogen eller skapa en egen produkt, ändra, se vikten per kategori, egna kök och lägga saker i en tur.
- `/utrustning`: Utrustningskatalogen (`Utrustningskatalog`), med sök och filter.

## Tabeller i databasen

`forradssaker` (bara ägaren når sina), `kok` och `kokdelar` (egna kök, bara ägaren), `produkter` (katalogen, fylls bara via migreringar från `supabase/katalog/`), `kategorier` och `underkategorier`. När saker läggs i en tur skrivs de till `packrader` och `packstatus`.

## Det viktigaste

- `logik/forrad.ts`: kategorierna (`KATEGORIER`, samma nycklar som i databasen), `tolkaSak` och `formateraVikt`.
- `logik/egnaKok.ts` och `hookar/useEgnaKok.ts`: egna kök med namn och delar ur förrådet (`kok` och `kokdelar`). `komponenter/EgnaKokDel.tsx` visar köken i förrådets lista och `komponenter/EgnaKok.tsx` köket i detaljvyn, Bygg ett kök och Dina kök i en saks detaljvy. Ta med på tur öppnar `LaggIPacklista` med kökets delar. Köket är aldrig en egen rad i turen, så bara delarnas vikt räknas.
- `logik/katalogsokning.ts`: vad en söktext betyder i katalogen (vardagsord, stavning utan prickar, antal personer) och filtret till databasen. Förstår också liter (`60 l`, ungefär), dam och herr, och hoppar över småord. Ett nytt vardagsord läggs i `VARDAGSORD`, och testet kör sökningarna mot CSV-filerna.
- `logik/narmast.ts` och `hookar/hamtaNarmaste.ts`: det som ligger närmast när en sökning inte ger något, med rättad stavning och närmaste litertal. Katalogen hämtas då en gång och jämförs i webbläsaren.
- `logik/traffval.ts`: valen ovanför träffarna: sort, märke och högst två till per sort (`EGENVAL`), till exempel ryggsäckens storlek, hur många tältet rymmer och plagg och dam eller herr. De räknas ur träffarna. Utan text bläddrar man från kategori till sort i `ProduktSok.tsx`.
- `logik/produktsok.ts`: ordningen på träffarna och `grupperaModeller` för herr och dam.
- `komponenter/ProduktSok.tsx`: katalogsöket i Lägg till utrustning, som också används för att välja en produkt till något annat. Ångra på raden visas bara när `onAngrad` finns. Själva sökningen är `hookar/useKatalogsok.ts`, som också Lägg till utrustning i packlistan använder.
- `logik/kladstorlek.ts`: ens storlek mot produktens viktstorlek.
- `logik/produktegenskaper.ts`: egenskaperna som visas för en produkt, per underkategori.
- `logik/egenProdukt.ts`: Skapa egen produkt: vilka egenskaper man kan fylla i för sorten, hur de tolkas och sorten som föreslås från namnet. `komponenter/SakFormular.tsx` är formuläret, med `Sortval.tsx` och `Egenskapsfalt.tsx`. Egenskaperna sparas i `forradssaker.egenskaper`.
- `logik/listimport.ts` och `komponenter/FranLista.tsx`: Ta in en lista. Läser en inklistrad lista eller en CSV-fil (kalkylark, andra packappar, vanlig text) i webbläsaren och visar raderna att kontrollera innan de sparas i `forradssaker`.
- `logik/produktmatch.ts`, `hookar/hamtaKatalogforslag.ts` och `komponenter/BytTillProdukt.tsx`: Välj märke och modell till en rad i listan eller en egen sak i förrådet. Namnen i en lista jämförs i webbläsaren, och bara märkena som hittas skickas till databasen, eftersom en lista kan innehålla mediciner.
- `komponenter/FyllIVikter.tsx`, `logik/fyllIVikter.ts` och `hookar/sparaVikter.ts`: Fyll i vikter, alla saker utan säker vikt med ett viktfält per rad. Vikten sparas också i `forradssaker.vagd_g`, och `viktstatus` räknar den som säker så länge den är samma som `vikt_g`.
- `komponenter/LaggIPacklista.tsx` och `logik/forradTillTur.ts`: Lägg till i packlista, från de valda sakerna, en enda sak eller ett eget kök. Först vart (`turerAttPackaI`, `givenTur` när bara en tur är möjlig), sedan vad som händer med varje sak, som packning räknar ut och sparar (`useTillPacklistan`, `Packplanrader`, `Packplanfot`).
- `logik/katalogimport.ts` och `logik/granskning.ts`: läser katalogens CSV-filer, och granskningsnivåerna.
- `komponenter/Forradstopp.tsx`, `Forradssok.tsx`, `Forradsval.tsx` och `Kategorival.tsx`: antalet, vikten och Lägg till utrustning överst, sökningen, panelen Visa och sortera och kategorierna som runda ikoner. `SaknadeSaker.tsx` är de tunga sakerna man inte har än, och `TaMed.tsx` det man har valt att ta med på tur.
- `komponenter/Forradsbild.tsx` och `forradskonturer.ts`: bilden att trycka i, med vandraren och hyllan, och konturerna runt det som går att trycka på. `logik/zoner.ts` avgör vilken zon en sak hör till (`sakensZoner`) och vad som går att trycka på (`BILDPLATSER`), och samma zoner står i `Kategorival.tsx`. `Fininval.tsx` är sorterna på samma rad som rubriken.
- `komponenter/Kategoridel.tsx`, `EgnaKokDel.tsx`, `Sakrader.tsx` och `Sakrad.tsx`: förrådets lista, med `Listrad.tsx` som raden de delar. `logik/forradslista.ts` avgör kategorierna med antal (`menyval`) och filtren i adressen, och `logik/forradsrad.ts` namnet, raden under (`detaljrad`), antalet och vikten per styck (`antalsrad`, `styckvikt`) och gasen i en patron (`patrontext`).
- `komponenter/SakPanel.tsx`: panelen för en sak, som andra moduler också visar.
