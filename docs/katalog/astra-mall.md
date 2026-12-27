# Promptmall till Astra

Kopiera allt under linjen, fyll i platserna i {klammer} och skicka. En kategori och en butik per körning. Utgå från den här mallen, inte från en gammal prompt: reglerna här är de som gäller nu.

Så tar du fram listan över det som redan finns: se `manual.md`, steg 1.

Formatet (kolumnerna) skiljer sig per kategori. Klistra in rätt block under "Format per kategori" längst ned på platsen {FORMAT}.

## Platser som skiljer sig per kategori

| Plats | Tält och vindskydd | Sovsäckar och quilts | Liggunderlag | Ryggsäckar | Kök | Kängor |
|---|---|---|---|---|---|---|
| {KATEGORI_BESKRIVNING} | tält, tarpar och vindsäckar som passar för vandring | sovsäckar och quilts | liggunderlag | vandringsryggsäckar och dagsryggsäckar för vandring | kök och brännare för vandring: toppmonterade gaskök, slangkök, systemkök, stormkök, spritkök, multibränslekök, vedkök och kök för fast bränsle | vandringskängor och vandringsskor för herr och dam |
| {UTELAMNA} | biltält, taktält, campingtält, familjetält, glamping- och bomullstält, festtält, strandtält, popup-tält, isfiske- och bastutält, separata innertält och tillbehör. Riktmärke: tält tyngre än cirka 5 kg för två personer är oftast campingtält | campingsovsäckar, rektangulära täcken, sovsäckslakan, liners, resekuddar och tillbehör | luftmadrasser och bäddar för bil eller camping, tillbehör (reparationssatser, pumpar, lakan, kuddar) | vardags-, pendlar-, dator-, skol-, rese-, cykel-, löpar-, skid- och klätterryggsäckar, duffelväskor, midjeväskor, packpåsar, regnskydd och andra tillbehör | kök för gasolflaska (med slang och regulator), campingkök med två eller fler lågor, grillar, bordsspisar, gaspatroner och bränsle, kåsor och muggar, och tillbehör (vindskydd, patronstativ, tändare, reservdelar, brännare som säljs som reservdel). Stormkök med gasbrännare för skruvpatron (EN 417) ska med | barnskor, sandaler och vattenskor, löparskor (också trailskor som säljs för löpning), vinterkängor och vinterstövlar med foder för snö, gummi- och jaktstövlar, approach- och klätterskor, tekniska bergsstövlar för alpin klättring och isklättring, vardags- och fritidsskor, tofflor och tillbehör (sulor, skosnören, damasker, skovård) |
| {MINVIKTSREGEL} | tält och tarpar gäller: anger tillverkaren bara en minimivikt (utan pinnar, linor, lock) och ingen totalvikt, ta med produkten utan vikt, även om butiken anger en vikt: `packvikt_g` och `minvikt_g` tomma och kommentaren "Vikt saknas hos tillverkaren och butiken. Tillverkaren anger bara minvikten 1 450 g." | sovsäckar gäller: bara en minimivikt och ingen totalvikt betyder att produkten tas med utan vikt, med minvikten i kommentaren som för tält. Bara en vikt utan packpåse går in i `packvikt_g` med kommentar. | liggunderlag gäller: bara en minimivikt och ingen totalvikt betyder att produkten tas med utan vikt, med minvikten i kommentaren som för tält. Bara en vikt utan packpåse eller pumpsäck går in i `packvikt_g` med kommentar. | ryggsäckar gäller: anger tillverkaren bara en minimivikt (utan höftbälte, lock eller ram) och ingen totalvikt, ta med produkten utan vikt med minvikten i kommentaren som för tält. | kök gäller: `packvikt_g` är hela förpackningen utan bränsle. Anger tillverkaren bara brännarens vikt för ett kök som säljs med kokkärl, och ingen totalvikt, ta med produkten utan vikt med brännarens vikt i kommentaren. Skriv i kommentaren vad vikten omfattar. | kängor gäller: `packvikt_g` är ett par. Anger tillverkaren vikten per sko: dubbla den och skriv det i kommentaren. Framgår det inte om vikten gäller en sko eller ett par: skriv vikten som den står och skriv det i kommentaren. |

---

Hej Astra! Vi fyller på produktkatalogen för MinVandring.se med produkter från **{BUTIK}** ({BUTIKENS_ADRESS}). Den här gången gäller det kategorin **{KATEGORI}**.

## Uppgift

1. Gå igenom {BUTIK}s sortiment av {KATEGORI_BESKRIVNING} (kategorin {KATEGORISIDA}). Butikens sida används för att se vilka produkter och storlekar som finns, och bara för det, förutom enligt reservregeln nedan.
2. Hämta ALLA uppgifter från tillverkarens egen, nuvarande produktsida, aldrig från andra butiker, prisjämförelser, tester, forum eller arkiverade kopior (till exempel web.archive.org). Länken till tillverkarens sida för just produkten skrivs i kolumnen `kalla`, utan spårningsparametrar (till exempel `referralCode`, `nosto`, `refSrc`, `_pos`, `?color=`, `?variant=` som bara väljer färg, `setLanguage`). Använd samma regionssida för alla rader av ett märke, helst `se-en` eller `en-se`.
3. Jämför med listan "Redan i katalogen" längst ned. Samma märke, modell och version (storlek) som redan finns ska INTE med i CSV:n. Den räknas som "redan fanns". Samma produkt kan heta lite olika i butiken och hos tillverkaren: matcha på modell, storlek och gärna EAN.
4. Lämna ute (och redovisa som utelämnade): barnprodukter, och för den här kategorin: {UTELAMNA}.
5. Vikten hämtas från tillverkaren eller enligt reservregeln. Saknas vikten helt, också hos butiken: ta ändå med produkten om den klarar alla andra regler, lämna `packvikt_g` och `minvikt_g` tomma och börja kommentaren med "Vikt saknas hos tillverkaren och butiken." Lämna ute den bara om modellen inte går att knyta till en sida. Anger tillverkaren en vikt men inte vad den omfattar: skriv den i `packvikt_g` och skriv i `kommentar` att det inte framgår vad vikten omfattar. Lägg aldrig vikten bara i kommentaren.
6. Anger tillverkaren samma vikt för flera storlekar utan att säga vilken storlek den gäller: ge vikten till den storlek den kan knytas till, och ta med de andra utan vikt med kommentaren "Vikt saknas hos tillverkaren och butiken. Tillverkaren anger 1 200 g utan att säga vilken storlek vikten gäller." (med tillverkarens tal).
7. Hitta aldrig på värden. Anger tillverkaren inget lämnar du fältet tomt. Räknar du om eller härleder ett värde (från oz, lb, tum eller Fahrenheit) förklarar du det i `kommentar`.
8. Använd tillverkarens modellnamn, inte butikens. Lägg inte till ord som bara butiken använder (till exempel "Ultralight", "Sleeping Bag", "Tent" eller "Backpack" om de inte ingår i tillverkarens namn) och skriv namnet utan produkttyp. Skriv i samma stil som befintliga rader av samma märke i listan.
9. Skriv märkesnamnet exakt som det står i listan längst ned. För nya märken: skriv som tillverkaren själv skriver det i löptext. Stavas ett märke olika i olika källor: skriv det under en egen rubrik "Frågor" i svaret, så avgör vi.

## Vikt och utelämnade, så här gäller reglerna

- **Tillverkarens vikt gäller alltid.** Butikens vikt ställs aldrig mot tillverkarens. Lämna aldrig ute en produkt för att butikens vikt skiljer sig från tillverkarens. Skillnaden får gärna nämnas i kommentaren.
- **Butikens sida som reserv.** Saknar tillverkaren produktsida, eller saknar sidan vikt, får {BUTIK}s produktsida användas för vikt, temperaturer och mått. `kalla` pekar då på butikens sida, och `kommentar` börjar med "Vikt och uppgifter från {BUTIK}. Tillverkaren saknar produktsida." eller "Vikt och uppgifter från {BUTIK}. Tillverkaren saknar vikt på produktsidan." Gäller inte barnprodukter, camping-, rese-, vardags-, cykel-, löpar-, skid- och klätterprodukter, och inte när tillverkarens egna sidor anger olika vikter.
- **Olika vikter.** Anger två giltiga källor olika vikter för samma produkt och storlek (två ställen på tillverkarens sida, eller två av tillverkarens regionsidor): lämna ute produkten och ange båda vikterna i skälet. Två tal som blir samma när man avrundar till hela gram (till exempel 11 och 11,2 g) är ingen konflikt: använd det mest exakta. En arkiverad sida, en butik som tillverkaren motsäger, en annan AI eller en sammanställning är ingen källa.
- **Bara minvikt.** För {MINVIKTSREGEL}
- **Utgångna produkter.** Att tillverkaren anger att en produkt har utgått är inget skäl att lämna ute den, så länge tillverkarens sida finns kvar med uppgifterna. Skriv i `kommentar`: "Tillverkarens sida anger att produkten har utgått." Finns tillverkarens sida inte längre men butikens sida finns: ta med raden enligt reservregeln och börja kommentaren med "Utgången. Tillverkarens produktsida finns inte längre." Finns ingen av sidorna: redovisa den som utelämnad.
- **Barnprodukter** lämnas alltid ute, även med reservregeln.

## Format

{FORMAT}

## Leverera fyra saker

1. **CSV:n** med de nya produkterna i ett kodblock, med exakt kolumnerna ovan.
2. **Redan fanns:** en lista över produkter hos {BUTIK} som redan finns i katalogen (märke, modell, storlek).
3. **Utelämnade:** en lista över produkter du lämnade ute, med skäl och länk för var och en.
4. **Frågor:** allt du var osäker på.

Avsluta med en sammanfattning på en rad: antal produkter och storlekar hos {BUTIK} totalt, antal nya, antal som redan fanns och antal utelämnade. Summan av de tre sista ska bli totalen. Räkna efter.

## Redan i katalogen (märke | modell | version)

{REDAN_LISTA}

---

## Format per kategori

Kolumnerna i CSV:n du levererar. Lämna `kontrollerad_datum` tomt. Det är Claude Code som fyller i de kolumner som tillkommer i katalogen.

### Tält och vindskydd

```
marke;modell;version;underkategori;personer;sasong;konstruktion;fristaende;kraver_stavar;packvikt_g;minvikt_g;golvyta_m2;absidyta_m2;ingangar;absider;innerhojd_cm;langd_cm;yttertalt_forst;material_typ;material_beskrivning;vattenpelare_duk_mm;vattenpelare_golv_mm;packmatt_cm;pris_sek_ca;ean;kalla;kontrollerad_datum;kommentar
```

- `underkategori`: `talt`, `tarp` eller `vindsack` (vindsack betyder nödskydd, utan egna bågar)
- `personer`: heltal. `sasong`: `3` eller `4`, tomt om det inte anges
- `konstruktion`: `tunnel`, `kupol`, `geodetiskt`, `pyramid`, `stavtalt` eller `annat`
- `fristaende`: `ja`, `nej` eller `halvt` (innertältet står självt men absiden måste pinnas). `kraver_stavar`: `ja` (reses med vandringsstavar) eller `nej`
- `packvikt_g`: total vikt i gram. `minvikt_g`: bara om tillverkaren anger en separat lägre vikt (trimvikt), och då tillsammans med packvikten
- `absidyta_m2`: summan av alla absider (skriv i kommentaren att det är en summa)
- `material_typ`: `Kerlon`, `silnylon`, `silpoly`, `nylon`, `polyester`, `DCF`, `bomull` eller `annat`
- Mått i centimeter och kvadratmeter, decimaltal med komma. `packmatt_cm`: till exempel `43 x 17`, största måttet först
- `pris_sek_ca`: tillverkarens ordinarie svenska pris i kronor, heltal, inte reapris. Tomt om det inte finns
- `ean`: bara om tillverkaren anger den

### Sovsäckar och quilts

```
marke;modell;version;underkategori;packvikt_g;minvikt_g;komfort_temp_c;limit_temp_c;extrem_temp_c;temperaturstandard;fyllning;fillpower_cuin;fyllnadsvikt_g;form;max_langd_cm;dragkedja;material_beskrivning;packmatt_cm;pris_sek_ca;ean;kalla;kontrollerad_datum;kommentar
```

- `version`: storleken eller varianten (`Regular`, `Long`, `W`, `190 cm`). En rad per storlek.
- `underkategori`: `sovsack` eller `quilt`
- `packvikt_g`: total vikt i gram. `minvikt_g`: bara om tillverkaren anger en separat lägre vikt
- Anger tillverkaren bara en vikt utan packpåse (eller utan kompressionsöverdrag): skriv den i `packvikt_g` med kommentaren "Vikt utan packpåse enligt tillverkaren." Anger tillverkaren bara en minimivikt och ingen totalvikt: ta med produkten utan vikt, med minvikten i kommentaren.
- Temperaturer i hela °C (räkna om från °F och säg det). Limit får inte vara högre än komfort, extrem inte högre än limit. `temperaturstandard`: `iso` bara om tillverkaren anger ISO 23537 eller EN 13537, annars `ej_angiven`
- `fyllning`: `dun`, `syntet` eller `blandning`. `fillpower_cuin` bara för dun eller blandning
- `form`: `mumie`, `rektangular`, `quilt` eller `annat`. `max_langd_cm`: användarens längd, 140 till 230. `dragkedja`: `vanster`, `hoger` eller `ingen`, tomt om det inte framgår
- Marmots sovsäckar har °F i modellnamnet (till exempel "Hibernest 15°F"). Mammut skriver gradtalet som -15C.

### Liggunderlag

```
marke;modell;version;underkategori;packvikt_g;minvikt_g;typ;r_varde;r_varde_standard;langd_cm;bredd_cm;tjocklek_cm;form;ventil;pumpsack_ingar;material_beskrivning;packmatt_cm;pris_sek_ca;ean;kalla;kontrollerad_datum;kommentar
```

- `version`: storleken eller varianten. En rad per storlek.
- `underkategori`: alltid `liggunderlag`
- `packvikt_g`: total vikt. `minvikt_g`: vikt utan packpåse eller pumpsäck om tillverkaren anger båda. Anger tillverkaren bara en vikt utan packpåse eller pumpsäck: skriv den i `packvikt_g` med kommentaren "Vikt utan packpåse enligt tillverkaren."
- `typ`: `luft`, `sjalvuppblasande`, `skum` eller `annat`. `r_varde`: 0,1 till 12 med komma. `r_varde_standard`: `astm` bara om tillverkaren anger ASTM F3340, annars `ej_angiven`
- `langd_cm` 100 till 230, `bredd_cm` 30 till 150 (heltal), `tjocklek_cm` med komma
- `form`: `rektangular`, `mumie` eller `annat`. `ventil`: `platt`, `traditionell`, `ingen` eller `annat`. `pumpsack_ingar`: `ja` eller `nej`, tomt om det inte framgår
- Luftmadrasser och bäddar för bil eller camping, och tillbehör (reparationssatser, pumpar, lakan), lämnas ute.

### Ryggsäckar

```
marke;modell;version;underkategori;packvikt_g;minvikt_g;volym_l;passform;torso_min_cm;torso_max_cm;justerbar_rygg;ram;max_last_kg;hoftbalte;atkomst;regnskydd_ingar;material_beskrivning;pris_sek_ca;ean;kalla;kontrollerad_datum;kommentar
```

- `version`: storleken (`S/M`, `M/L`, `One Size`). En rad per storlek, eftersom vikt och rygglängd skiljer sig.
- `underkategori`: `ryggsack` (flerdagars, oftast från cirka 35 liter) eller `dagsryggsack`
- `packvikt_g`: total vikt. `minvikt_g`: bara om tillverkaren anger en separat lägre vikt, och då tillsammans med packvikten. Anger tillverkaren bara en minimivikt (utan pinnar, lock eller höftbälte) och ingen totalvikt: ta med produkten utan vikt, med minvikten i kommentaren.
- `volym_l` 1 till 150. `passform`: `dam`, `herr` eller `unisex`. `torso_min_cm` och `torso_max_cm`: rygglängden storleken passar (25 till 75). `justerbar_rygg`: `ja` eller `nej`
- `ram`: `intern`, `ingen`, `extern` eller `annat`. `hoftbalte`: `fast`, `avtagbart`, `enkelt` eller `inget`. `atkomst`: `topp`, `topp_och_front`, `topp_och_sida`, `front` eller `annat`
- `regnskydd_ingar`: `ja` eller `nej`, tomt om det inte framgår
- Vardags-, pendlar-, dator-, skol-, rese-, cykel-, löpar-, skid- och klätterryggsäckar, duffelväskor, packpåsar, regnskydd och andra tillbehör lämnas ute. En ryggsäck utan riktigt höftbälte och utan tydlig koppling till vandring lämnas ute.

### Kök

```
marke;modell;version;underkategori;packvikt_g;minvikt_g;typ;bransle;personer;effekt_w;koktid_1l_min;forbrukning_g_h;regulator;kokkarl_l;tandare;patronfaste;packmatt_cm;pris_sek_ca;ean;kalla;kontrollerad_datum;kommentar
```

- `version`: varianten (`1,0 l`, `Duo`, `UL`, `HA`). En rad per variant, eftersom vikt och kokkärl skiljer sig.
- `underkategori`: `komplett_kok` när kokkärl ingår (systemkök, stormkök och kit med kastrull), annars `brannare`. Ett komplett kök har alltid `kokkarl_l`, en brännare aldrig
- `packvikt_g`: hela förpackningen utan bränsle, i gram: brännare, kokkärl, vindskydd och det som följer med. Skriv i `kommentar` vad som ingår. `minvikt_g`: bara om tillverkaren anger en separat lägre vikt, till exempel bara brännaren, och då tillsammans med packvikten
- `typ`: `toppmonterat` (skruvas på patronen), `slangkok` (brännaren står på marken med slang till patron eller flaska), `systemkok` (brännare och kokkärl sitter ihop, till exempel Jetboil), `stormkok` (vindskydd och kastruller i ett set, till exempel Trangia) eller `annat`
- `bransle`: `gas`, `sprit`, `multibransle`, `ved`, `fast_bransle` eller `annat`
- `personer`: heltal, det tillverkaren anger
- `effekt_w`: heltal i watt. Räkna om från BTU/h (1 W = 3,412 BTU/h) eller kcal/h och säg det i kommentaren
- `koktid_1l_min`: minuter för 1 liter vatten, med komma (3:30 skrivs 3,5). Anger tillverkaren bara tiden för 0,5 liter: lämna fältet tomt och skriv tiden i kommentaren
- `forbrukning_g_h`: gram per timme på full effekt. Anger tillverkaren förbrukningen på annat sätt (liter vatten per patron, minuter per patron): lämna fältet tomt och skriv uppgiften i kommentaren
- `regulator` och `tandare`: `ja` eller `nej`, bara för gas och multibränsle, tomt om det inte framgår
- `kokkarl_l`: volymen på det största kokkärlet som ingår, med komma. Tomt om inget kokkärl ingår. Ska alltid anges för stormkök
- `patronfaste`: fri text, till exempel `EN 417` eller `EN 417 och bränsleflaska`
- `packmatt_cm`: till exempel `12 x 16`, största måttet först
- `kokkarl_l`: ska alltid anges för systemkök och stormkök, eftersom kokkärlet ingår
- `system`: kokkärlssystemet köket hör till, se Kokkärl nedan. Tomt för en brännare med vanliga pannstöd

### Kokkärl

Lösa kastruller, kittlar, stekpannor och kokset utan brännare går i samma fil som köken (`kok.csv`) med `underkategori` `kastrull`. Kåsor, muggar och bestick har en egen fil, se nedan.

```
marke;modell;version;underkategori;packvikt_g;typ;packmatt_cm;system;volym_l;material;varmevaxlare;lock;antal_delar;bara_system;pris_sek_ca;ean;kalla;kontrollerad_datum;kommentar
```

- `underkategori`: alltid `kastrull`
- `packvikt_g`: allt som ingår (kastruller, lock, handtag, påse)
- `typ`: `kastrull`, `kittel`, `stekpanna`, `kokset` (flera delar) eller `annat`
- `volym_l`: volymen på det största kärlet, med komma
- `material`: `aluminium`, `hardanodiserad_aluminium`, `titan`, `rostfritt_stal` eller `annat`
- `system`: bara när tillverkaren själv säger vilka kök kokkärlet är gjort för: `jetboil_fluxring`, `msr_windburner`, `msr_reactor`, `primus_lite`, `primus_primetech`, `trangia_25`, `trangia_27` eller `trangia_28`. Skriv i kommentaren vad tillverkaren säger. Tomt för en vanlig kastrull som passar alla öppna brännare. Passar kokkärlet ett system som inte finns i listan: lämna tomt och skriv det i kommentaren
- `varmevaxlare` och `lock`: `ja` eller `nej`, tomt om det inte framgår
- `antal_delar`: heltal, kastruller, lock och stekpannor räknade för sig
- `bara_system`: `ja` bara när tillverkaren säger att kokkärlet enbart fungerar med sitt eget kök (MSR skriver till exempel att Reactor-kastrullerna bara passar Reactor). Kräver `system`. Annars tomt

### Kåsor, muggar och bestick

Kåsor, muggar och bestick går i en egen fil, `kasor-och-bestick.csv`, som skapas vid den första genomgången.

```
marke;modell;version;underkategori;packvikt_g;typ;volym_l;material;lock;langd_cm;hopfallbar;antal_delar;pris_sek_ca;ean;kalla;kontrollerad_datum;kommentar
```

- Det man äter och dricker ur och med på tur, för en person. Lämna ute termosar och flaskor (de hör till Vatten), tallrikar och skålar, campingset för flera personer, knivar för friluftsliv, glas och vardagsmuggar.
- `version`: varianten när samma modell finns i flera storlekar (`0,3 l`, `Long`). En rad per variant, eftersom vikten skiljer sig.
- `underkategori`: `kasa` för kåsor och muggar, `bestick` för bestick
- `packvikt_g`: vikten i gram för det som säljs, med lock om locket ingår
- `typ` för `kasa`: `kasa` (med handtag i samma stycke, oftast trä eller plast), `mugg`, `termosmugg` (dubbla väggar eller isolering) eller `hopfallbar` (silikon eller tyg som går att trycka ihop)
- `typ` för `bestick`: `spork` (sked och gaffel i ett), `sked`, `gaffel`, `set` (flera delar som säljs tillsammans) eller `annat`
- `volym_l`: bara för `kasa`, i liter med komma (250 ml skrivs `0,25`)
- `material` för `kasa`: `tra`, `plast`, `silikon`, `titan`, `rostfritt`, `aluminium` eller `annat`. För `bestick`: `titan`, `aluminium`, `rostfritt`, `plast`, `tra` eller `annat`
- `lock`: bara för `kasa`, `ja` eller `nej`, tomt om det inte framgår
- `langd_cm`, `hopfallbar` och `antal_delar`: bara för `bestick`. Längden i cm med komma, `hopfallbar` `ja` eller `nej`, och `antal_delar` heltal (en spork är 1)

### Bränsle

Gaspatroner, sprit, bensin, fotogen och fast bränsle går i samma fil som köken (`kok.csv`) med `underkategori` `bransle`. Kolumnerna `bransle_g`, `tomvikt_g` och `gasblandning` läggs till i `kok.csv` vid den första bränslegenomgången. Bränsle kopplas till brännarna i katalogen efter `typ` här och `bransle` och `patronfaste` på brännaren.

```
marke;modell;version;underkategori;packvikt_g;typ;bransle_g;tomvikt_g;volym_l;gasblandning;pris_sek_ca;ean;kalla;kontrollerad_datum;kommentar
```

- `underkategori`: alltid `bransle`
- `packvikt_g`: förpackningen full, i gram. Anger tillverkaren bara bränslets vikt och den tomma förpackningens vikt, skriv summan och förklara den i kommentaren
- `typ`: `skruvpatron` (gänga EN 417), `sprit`, `bensin`, `fotogen`, `fast_bransle` eller `annat` (till exempel stickpatroner, som inte kopplas till någon brännare)
- `bransle_g`: mängden bränsle i gram, till exempel 100, 230 eller 450 för en patron
- `tomvikt_g`: den tomma förpackningens vikt, tomt om det inte framgår
- `volym_l`: bara för sprit, bensin och fotogen, med komma
- `gasblandning`: bara för skruvpatroner, fri text som tillverkaren skriver, till exempel `propan, butan och isobutan`
- En storlek per rad. Version är storleken, till exempel `230 g`

### Kängor

```
marke;modell;version;underkategori;packvikt_g;minvikt_g;kon;viktstorlek;typ;membran;material;sula;pris_sek_ca;ean;kalla;kontrollerad_datum;kommentar
```

- En rad per modell och kön, inte per storlek eller färg. Samma modell för herr och dam blir två rader. Mid, Low och en bred läst (Wide) är egna modeller när tillverkaren har dem som egna produkter, och skrivs i modellnamnet som tillverkaren skriver dem.
- `version`: tomt, om inte tillverkaren har flera varianter under samma namn som inte syns i modellnamnet
- `underkategori`: alltid `kangor`
- `packvikt_g`: ett par, i gram. Avgör per märke hur tillverkaren anger vikten och gör likadant på alla märkets rader. `minvikt_g`: lämna tomt
  - Tillverkaren anger vikten per sko (till exempel "per shoe", "1/2 pair" eller "single shoe"): dubbla den och skriv "Tillverkaren anger X g per sko, packvikten är ett par."
  - Tillverkaren anger vikten per par: skriv vikten som den står.
  - Tillverkaren säger inte om vikten gäller en sko eller ett par: räkna vikten som en sko, dubbla den och skriv "Tillverkaren anger X g utan att säga om vikten gäller en sko eller ett par. Vikten räknas som en sko och packvikten är ett par." Raden får ingen granskad-nivå, eftersom antagandet inte är läst hos tillverkaren. Beslutet togs av grundarna 2026-12-05.
- `kon`: `herr`, `dam` eller `unisex`
- `viktstorlek`: storleken vikten gäller, med storlekssystemet som tillverkaren skriver det, till exempel `EU 42`, `UK 8` eller `US 9`. Tomt om tillverkaren inte anger storleken, och skriv då "Tillverkaren anger inte vilken storlek vikten gäller." i kommentaren
- `typ`: `kanga` (skaftet går över fotleden, oftast Mid eller High), `vandringssko` (lågt skaft, oftast Low) eller `trailsko` (lätt, löparinspirerad sko som tillverkaren säljer för vandring)
- `membran`: tillverkarens namn på membranet, till exempel `GORE-TEX` eller `OutDry`. `Inget` när tillverkaren säger att skon saknar membran. Tomt om det inte framgår
- `material`: ovandelen: `lader`, `syntet` eller `blandat` (läder och textil)
- `sula`: fri text som tillverkaren skriver den, till exempel `Vibram Megagrip`
- `pris_sek_ca`: tillverkarens ordinarie svenska pris i kronor, heltal. Tomt om det inte finns
- Skriv i samma stil som befintliga rader av märket: Hanwag skriver damskorna med "Lady" i namnet, Salomon och Merrell skriver ut "GORE-TEX".
- Byt i prompten punkt 3 och 6 under Uppgift, eftersom skor har en rad per modell och kön:
  - 3: "Samma märke, modell och kön som redan finns ska INTE med i CSV:n. Matcha på modell, kön och gärna EAN (till exempel "GTX" och "GORE-TEX", eller "W" och "Lady")."
  - 6: "Vikten gäller den storlek tillverkaren anger, och den skrivs i `viktstorlek`. Lämna inte ute en sko för att vikten bara anges för en storlek."
  - Rubriken "Bara minvikt" blir "Vikten för kängor", och listan "Redan i katalogen" har kön i stället för version.

### Tröjor och t-shirts

```
marke;modell;version;underkategori;packvikt_g;minvikt_g;kon;viktstorlek;plagg;material;tygvikt_gm2;huva;tyg;pris_sek_ca;ean;kalla;kontrollerad_datum;kommentar
```

- T-shirts, långärmade tröjor och skjortor för vandring. Det tillverkaren säljer som underställ eller baslager hör till underställen, och fleece, mellanlager och dunjackor hör till sina kategorier. Lämna ute löpar-, tränings-, cykel-, jakt- och vardagsplagg, tröjor med tryck som säljs som vardagsplagg, stickade tröjor och barnplagg.
- En rad per modell och kön, inte per storlek eller färg.
- `underkategori`: alltid `trojor`
- `packvikt_g`: vikten i gram för storleken i `viktstorlek`. Anger tillverkaren flera storlekar: ta den som står först av M, L och S. `minvikt_g`: lämna tomt
- `kon`: `herr`, `dam` eller `unisex`
- `viktstorlek`: storleken vikten gäller, som tillverkaren skriver den. Tomt om den inte anges, och skriv då "Tillverkaren anger inte vilken storlek vikten gäller." i kommentaren
- `plagg`: `tshirt` (kortärmad, även linne), `langarmad` (långärmad tröja utan krage, även med huva eller halv dragkedja) eller `skjorta` (krage och knappar, kort- eller långärmad)
- `material`: `ull` (mest ull, till exempel merino), `syntet` (polyester, polyamid), `blandat` (ull eller bomull med syntet) eller `annat` (ren bomull, lyocell, hampa, linne). Skriv materialet i kommentaren när det är `annat`
- `tygvikt_gm2`: tygets vikt i g/m², till exempel `150` för merino. Tomt om den inte anges
- `huva`: `ja` eller `nej`
- `tyg`: tillverkarens namn på tyget, fri text. Tomt om det saknas
- `pris_sek_ca`: tillverkarens ordinarie svenska pris i kronor, heltal. Tomt om det inte finns

### Gemensamt för underkläder, strumpor, mössor, handskar och lägerskor

Platserna i prompten för de fem kategorierna:

- {KATEGORI_BESKRIVNING}: se varje kategori nedan.
- {UTELAMNA}: se varje kategori nedan.
- {MINVIKTSREGEL}: "de här kategorierna gäller: tillverkarna anger sällan en minimivikt. Gör de det och ingen annan vikt: ta med produkten utan vikt med minvikten i kommentaren som för tält."

Vikten gäller alltid **ett plagg** för underkläder och mössor och **ett par** för strumpor, handskar och lägerskor:

- **Alltid ett par eller ett plagg, aldrig ett flerpack.** Man använder ett i taget. Säljs det i flerpack: dela både vikten och priset med antalet, avrunda till hela gram och kronor och skriv "Vikten är omräknad till ett plagg." och "Priset är omräknat till ett plagg." (eller "ett par") i kommentaren. Antalet i förpackningen står aldrig i modellnamnet.
- Anger tillverkaren vikten för en strumpa, en handske eller en sko: dubbla den och skriv "Tillverkaren anger X g per strumpa, packvikten är ett par." (eller handske, sko).
- Framgår det inte om vikten gäller ett eller flera plagg, eller en eller två strumpor: skriv vikten som den står och skriv det i kommentaren.
- Modellen är en rad, också när den säljs i flera förpackningar.

Byt punkt 3 och 6 under Uppgift som för kängor ("Samma märke, modell och kön som redan finns ska INTE med", och "Vikten gäller den storlek tillverkaren anger, och den skrivs i `viktstorlek`"), utom för mössor, som inte har kön eller storlek.

Underkläder, strumpor, mössor och handskar går i `klader.csv`. Lägerskor går i `kangor.csv`. Claude Code lägger till kolumnerna som saknas i filen.

### Underkläder

```
marke;modell;version;underkategori;packvikt_g;minvikt_g;kon;viktstorlek;plagg;material;tygvikt_gm2;tyg;pris_sek_ca;ean;kalla;kontrollerad_datum;kommentar
```

- {KATEGORI_BESKRIVNING}: kalsonger, trosor och bh för herr och dam, både för friluftsliv och träning och de vanligaste vardagsmodellerna, eftersom många vandrar i dem
- {UTELAMNA}: underställ (långärmade tröjor, linnen och långkalsonger som säljs som underställ eller baslager, de hör till underställen), badkläder, shapewear, pyjamas, spets- och finunderkläder, cykelbyxor med pad och barnplagg. Av vardagsmärkena tas bara basmodellerna med, en rad per modell oavsett mönster och antal i förpackningen
- En rad per modell och kön, inte per storlek, färg eller antal i förpackningen.
- `underkategori`: `underklader` för kalsonger, `trosor` för trosor och damboxer och `bh` för bh och sport-bh
- `kon`: `herr`, `dam` eller `unisex`. `viktstorlek`: storleken vikten gäller, som tillverkaren skriver den
- `plagg`: `kalsonger` (också boxer och briefs), `trosor`, `bh` eller `annat`
- `material`: det plagget mest består av, mer än hälften: `ull`, `syntet`, `bomull` eller `viskos` (också bambu, modal och lyocell). `blandat` när inget material är mer än hälften, annars `annat`. Några procent elastan räknas inte
- `tygvikt_gm2`: tygets vikt i g/m², till exempel `150`. Tomt om den inte anges
- `tyg`: tillverkarens namn på tyget, fri text. Tomt om det saknas

### Strumpor

```
marke;modell;version;underkategori;packvikt_g;minvikt_g;kon;viktstorlek;hojd;tjocklek;material;tyg;pris_sek_ca;ean;kalla;kontrollerad_datum;kommentar
```

- {KATEGORI_BESKRIVNING}: vandringsstrumpor och friluftsstrumpor för herr och dam
- {UTELAMNA}: löpar-, cykel-, skid- och kompressionsstrumpor, vardagsstrumpor, sockor av ren bomull, tunna linerstrumpor som säljs bara som innerstrumpa, vattentäta strumpor och barnstrumpor
- En rad per modell och kön. Anger tillverkaren vikten för flera storlekar: ta den mellersta.
- `underkategori`: alltid `strumpor`
- `packvikt_g`: ett par
- `kon`: `herr`, `dam` eller `unisex`. `viktstorlek`: storleken vikten gäller, till exempel `M` eller `42-44`
- `hojd`: `lag` (slutar under fotknölen), `mellan` (ovanför fotknölen, crew) eller `kna` (knästrumpa)
- `tjocklek`: `tunn` (light, ingen eller lite stoppning), `mellan` (medium cushion) eller `tjock` (heavy, full cushion)
- `material`: `ull` (mest ull), `syntet` eller `blandat`
- `tyg`: materialinnehållet som tillverkaren skriver det, till exempel `64 % merinoull, 34 % polyamid, 2 % elastan`

### Mössor och kepsar

```
marke;modell;version;underkategori;packvikt_g;minvikt_g;typ;material;tyg;pris_sek_ca;ean;kalla;kontrollerad_datum;kommentar
```

- {KATEGORI_BESKRIVNING}: mössor, kepsar, solhattar, buffar (halsdukar i tub) och pannband för vandring och friluftsliv
- {UTELAMNA}: balaklavor och skidmössor med hjälmfäste, pälsmössor, modemössor utan friluftsprofil, cykel- och löparkepsar, lag- och supporterkepsar, myggnät (de har en egen kategori) och barnmössor
- En rad per modell. `version`: tomt, om inte modellen finns i flera varianter med olika vikt (till exempel `Lightweight` och `Midweight`)
- `underkategori`: `huvudbonad` för mössor, `keps` för kepsar och hattar, `buff` för buffar och halsvärmare och `pannband` för pannband
- `typ`: `mossa`, `keps`, `hatt` (sol- och regnhattar), `buff` (halsdukar i tub), `pannband` eller `annat`
- `material`: det den mest består av, mer än hälften: `ull`, `syntet` eller `bomull`. `blandat` när inget material är mer än hälften, annars `annat`. Några procent elastan räknas inte
- `tyg`: tillverkarens namn på tyget eller materialinnehållet, fri text

### Handskar och vantar

```
marke;modell;version;underkategori;packvikt_g;minvikt_g;kon;viktstorlek;typ;material;vattentat;membran;pris_sek_ca;ean;kalla;kontrollerad_datum;kommentar
```

- {KATEGORI_BESKRIVNING}: handskar, vantar, tunna innerhandskar och skalvantar för vandring och friluftsliv för herr och dam
- {UTELAMNA}: skid- och skoterhandskar med tjock isolering, arbets-, cykel- och klätterhandskar, värmehandskar med batteri, pekskärmshandskar utan friluftsprofil och barnhandskar
- En rad per modell och kön
- `underkategori`: alltid `handskar`
- `packvikt_g`: ett par
- `kon`: `herr`, `dam` eller `unisex`. `viktstorlek`: storleken vikten gäller, som tillverkaren skriver den
- `typ`: `handske`, `vante` (även tumvante), `liner` (tunn innerhandske) eller `overdrag` (skal att ha utanpå)
- `material`: `ull`, `syntet`, `fleece`, `lader` eller `blandat`
- `vattentat`: `ja` bara när tillverkaren skriver att den är vattentät (inte vattenavvisande), annars `nej`. Tomt om det inte framgår
- `membran`: tillverkarens namn på membranet, till exempel `GORE-TEX`. Tomt om det saknas

### Lägerskor och sandaler

```
marke;modell;version;underkategori;packvikt_g;minvikt_g;kon;viktstorlek;typ;pris_sek_ca;ean;kalla;kontrollerad_datum;kommentar
```

- {KATEGORI_BESKRIVNING}: sandaler, lägerskor och lätta tofflor att ha i lägret, vid vadning eller som andra par på tur, för herr och dam
- {UTELAMNA}: vandringsskor och kängor (de har en egen kategori), flip-flops utan friluftsprofil, badtofflor, inomhustofflor, dunbooties för sovsäcken, vattensportskor för dykning och barnskor
- En rad per modell och kön
- `underkategori`: alltid `lagerskor`
- `packvikt_g`: ett par, som för kängor
- `kon`: `herr`, `dam` eller `unisex`. `viktstorlek`: storleken vikten gäller, till exempel `EU 42`
- `typ`: `sandal`, `lagersko` (lätt sko att ha i lägret, till exempel en mjuk sneaker eller en sko med öppen häl), `toffel` (öppen bak, till exempel en clog) eller `annat`
