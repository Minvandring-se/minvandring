# Målbild: Förrådet och Packlistan

Etapp 2 av 3. Bygger på `docs/analys.md` och på `main` vid `222bfae` (#297, Mitt förråd: sökfält och verktyg på en rad). Ingen kod för målbilden är skriven.

**Dina beslut från etapp 1**

- Appen frågar om kommande turer ska uppdateras när en sak ändras i förrådet. Tidigare turer ändras aldrig.
- Packlistan ska gå att använda utan nät.
- Mat och gas avvaktar, eftersom det är Oscars del. Deras innehåll är därför orört här.
- Problemen från riktiga turer kommer senare och kan ändra prioriteringen.

Förslagen är **[Bedömning]** om inget annat sägs. Det som bör prövas med användare är märkt **[Hypotes]**. Skisserna är förenklade: turens huvud och appens bottenmeny ändras inte, och turer, vikter och antal är exempel.

## Fem principer

1. **Listan är sidan.** Allt annat får motivera sin plats ovanför den.
2. **En rad, en sak.** Raden visar namn och vikt. Allt man kan göra med saken ligger bakom ett tryck på raden.
3. **Planera och packa är två olika stunder.** Vid köksbordet jämför man vikter. På golvet bland prylarna bockar man av.
4. **Förrådet fyller i åt mig.** Appen frågar bara när det finns flera att välja på.
5. **En kopia är en kopia.** Turen minns var saken kom från, men ändras aldrig utan att någon har sagt ja. Undantaget är en ny kopia: när man kopierar en tur eller använder en sparad packlista följer ens egna saker förrådet, men aldrig en vikt eller storlek man har ändrat själv.

## Packlistan

![Packlistan i mobilen](skisser/malbild-packlistan-mobil.png)

### Planera

- **Startvikten** är sidans enda stora siffra. Ett tryck visar delarna och det tyngsta i ryggsäcken.
- **Listan börjar** direkt under, uppskattningsvis 450 px ner i stället för dagens 1 460 till 2 120 px.
- **Raden** visar namn, storlek eller version och vikt. "Du", krysset och kryssrutan är borta härifrån.
- **Sortering** efter kategori eller tyngst först. Det ersätter ett eget läge för viktoptimering.
- **Mat och gas** ligger kvar på sidan med samma innehåll, men under listan.

### Tryck på en rad

Panelen börjar med Byt, eftersom det är det vanligaste ärendet. **[Hypotes]** Den visar mina andra saker av samma sort, lättast först, med skillnaden i gram och den nya startvikten. Ett tryck byter direkt, med Ångra. Var saken packad blir den nya opackad.

Under Byt finns antal, vikt, var saken bärs och Ta bort. Är ni flera finns också vem som tar med den.

### Packa

- Bara listan, framsteget och stora rader. Inga vikter och inget som kan tas bort av misstag.
- Bocken syns direkt och sparas i bakgrunden.
- Packade saker stannar på sin plats. Flyttar de sig trycker man lätt fel. **Visa kvar** döljer dem när man vill.
- Appen minns vilket läge man senast hade i turen.

### Utan nät

| Går utan nät | Kräver nät |
|---|---|
| Öppna packlistan för kommande turer man har öppnat tidigare på telefonen | Öppna en tur för första gången |
| Bocka av sina egna saker | Lägga till, byta och ta bort |
| Se vikterna som de var senast | Se vad andra har packat sedan dess |

- Raden "3 ändringar sparas när du är uppkopplad igen" syns bara när något väntar.
- Har samma sak bockats på två telefoner gäller den bock som sparas sist, alltså den från telefonen som får nät sist.
- Har raden tagits bort under tiden försvinner bocken utan fel.
- Det som sparats på telefonen raderas när man loggar ut.

### När ni är flera

![Packlistan för en grupp](skisser/malbild-packlistan-grupp-mobil.png)

- **Alla har var sin** visar behovet på raden, till exempel Sovsäck, och min egen sak under. Min vikt påverkar aldrig någon annans startvikt.
- **Det gruppen saknar** står överst med en knapp, och bara när något saknas. Det ersätter rutan Det gruppen behöver.
- **Frågan om dubbletter** ("två kök, behövs båda?") visas på samma plats, en i taget.
- **Mitt, Gemensamt och Alla** och frågan om vem som tar med saken visas bara när ni är minst två.

### Dator

![Packlistan på dator](skisser/malbild-packlistan-dator.png)

Vikten följer med till höger när man rullar. Kategorierna där är också genvägar till sin del av listan.

## Förrådet

![Förrådet i mobilen](skisser/malbild-forradet-mobil.png)

**Redan löst i #297:** sök, filter, sortering och Viktöversikt på en rad, bara en fylld knapp, totalvikten längst ner och Granska vikter i Filter. Listan börjar nu cirka 270 px ner. Målbilden behåller allt det. **[Testat]**

Det som återstår:

- **Lägg till i packlista** ovanför listan tas bort. Knappen gör inget förrän man har markerat något, och då finns samma val i raden längst ner.
- **Hopfällda kategorier** förblir hopfällda på samma telefon.
- **Ändra** öppnas i en panel, som allt annat, i stället för mitt i listan.
- **Version och storlek** visas överallt där saken visas, också i packlistan.

![Förrådet på dator](skisser/malbild-forradet-dator.png)

På dator öppnas saken bredvid listan. **Ligger i** visar vilka turer den är med i. Det syns bara för mig.

### När en sak ändras eller tas bort

- **Vikt, namn eller storlek ändras:** appen frågar om kommande turer, med alla förvalda. Frågan visas bara när saken ligger i en kommande tur och uppgiften skiljer sig.
- **Saken tas bort:** "1 sak borttagen. Ligger kvar i 2 turer." med Ångra. Ingen extra fråga.
- **Turer utan datum** räknas som kommande.
- **Läsare i en tur** kan bara uppdatera sin egen modell, inte gruppens rader. Turer där man inte får ändra raden visas inte i frågan.

## Lägga till

![Registrera, välja och börja](skisser/malbild-lagga-till-mobil.png)

### Registrera i förrådet

- Sökfältet ligger överst sedan #297, men första träffen börjar 518 px ner på en skärm på 844 px. **[Testat]** Tangentbordet lär alltså fortfarande täcka träffarna.
- Kategori, sort och märke flyttar därför in bakom Filter när man söker, och hjälptexterna mellan fältet och träffarna tas bort. Målet är fyra träffar ovanför tangentbordet. **[Hypotes]** Måste prövas på riktiga telefoner.
- Kategoriknapparna visas som nu innan man har sökt.
- **Lägg till som egen sak** är alltid sista raden, med det man har skrivit som namn.
- Ett tryck lägger till. Raden visar Tillagd och Ångra, och panelen står kvar.
- Kläder frågar efter storlek i raden i stället för i ett nytt steg.

### Välja till packlistan

- Samma panel, med förrådet först och katalogen sedan i samma sökning.
- Det som redan ligger i listan är markerat. Två storlekar av samma modell går att skilja åt.
- Väljer man ur katalogen finns rutan **Spara också i Mitt förråd**, förvald. De flesta lägger till något de äger. **[Hypotes]**

### Börja en packlista

En tom packlista visar fyra vägar: tidigare tur, sparad lista, färdig lista eller lägga till själv. För varje behov i listan gäller:

| I mitt förråd finns | Så blir raden |
|---|---|
| En sak av sorten | Den fylls i |
| Flera | "Välj bland 3" |
| Ingen | Raden står kvar som behov, med Lägg till |

**Packlistor** i menyn byter namn till **Sparade listor**, så att ordet packlista bara betyder turens lista. **Kopiera turen** finns kvar i översikten, eftersom den också tar med mat och etapper.

## De viktigaste flödena

Antalet tryck för målbilden är räknat i skisserna, inte testat.

| Flöde | Steg | Tryck | I dag |
|---|---|---|---|
| Byta tält | Tryck på tältet, välj ett annat | 2 | 5 och en sökning |
| Lägga till tre saker ur förrådet | Lägg till, markera tre, Lägg till | 5 | 6 |
| Första packlistan | Från en färdig lista, välj lista, välj där det finns flera | 2 och 1 till 2 per oklar rad | 2 och minst 2 på alla 33 rader |
| Börja från förra turen | Från en tidigare tur, välj tur | 2 | Kopiera hela turen, längst ner i översikten |
| Packa hemma | Packa, bocka | 1 och 1 per sak | 1 per sak, men man rullar förbi allt annat |
| Ändra vikt i alla turer | Saken, Ändra, Spara, Uppdatera 2 turer | 4 | Går inte. Varje rad tas bort och läggs till igen |
| Hitta det tyngsta | Sortera på tyngst först | 2 | Går inte i packlistan |

## Det som krävs i databasen

En ny, privat tabell som minns vilken av mina saker en rad kommer från, här kallad `packrad_sak`:

| Kolumn | Innehåll |
|---|---|
| `packrad_id`, `tur_id` | Raden i turens packlista. Kopplingen försvinner med raden |
| `user_id`, `sak_id` | Min sak i förrådet. Kopplingen försvinner med saken, men raden i turen står kvar |

**Det här ersätter förslaget i analysen**, som var en kolumn i `packrader`. Alla i turen läser `packrader`, så en egen tabell med åtkomst bara för ägaren är säkrare. Den fungerar också lika för mina egna rader, gemensamma rader och sådant alla har var sin av.

- Sparade listor får motsvarande koppling i `packmallrader`, som redan är privat.
- Rader som finns i dag får en koppling när det bara kan vara en av mina saker (samma namn, produkt och storlek). För de andra gissar appen på produkt och namn, som nu.
- Version visas via produkten. Ingen ny kolumn behövs.
- Inga befintliga rader ändras eller tas bort.

## Val jag har gjort

| Val | Alternativ | Varför |
|---|---|---|
| Två lägen | En lista med både bockar och vikter | Raderna blir lugnare i båda, och inget tas bort av misstag under packningen |
| Byt i radens panel | Dra i raden eller en knapp på varje rad | Syns utan att man känner till det, och raden hålls ren |
| Appen frågar innan turer uppdateras | Automatisk uppdatering | Ditt beslut. Gruppens lista ändras inte i tysthet |
| Bara avbockning utan nät | Allt går att ändra utan nät | Bockarna är personliga och krockar sällan. Att slå ihop ändringar från flera är mycket dyrare |
| Förrådets topp från #297 | Kategoriknappar på sidan | Den är ny och lugn. Med en sökning som hittar "sovsäck" behövs knapparna inte |
| En tät lista i förrådet | Kort med bilder | Bilderna är ritningar per sort och hjälper inte till att skilja två tält åt |

## Att pröva innan allt byggs

1. **Planera och Packa:** förstår en ny användare skillnaden utan förklaring?
2. **Tryck på raden:** hittar man Byt, eller letar man efter en knapp?
3. **Förvald ruta för förrådet:** sparar folk saker de inte äger?
4. **Tangentbordet:** syns träffarna på en liten telefon?

En riktig packning hemma, med dig och Oscar, räcker långt för 1 och 2.

## Beslut

Godkänt av Andreas 22 december 2026:

1. Packlistan ligger ovanför Vem bär maten och Gas till köket. Innehållet i dem ändras inte.
2. Planera och Packa är två lägen.
3. Packlistor heter Sparade listor.
4. Spara också i Mitt förråd är förvalt för saker ur katalogen.

Vägen dit står i `docs/implementeringsplan.md`.
