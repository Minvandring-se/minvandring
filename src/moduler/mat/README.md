# mat

Maten: matplanen i turen och inköpslistan, och Matplanering med matkatalogen, butiksvarorna, livsmedlen, skafferiet, egna recept, MinVandrings recept och tipsen.

## Sidor

- `/tur/:id/mat`: maten i turen (`TurMat`) i två delar, Matsedel (`Matsedel`) och Inköpslista (`?del=inkop`). Matsedeln är ett rutnät på dator (`Matrutnat`) och dagvyn (`?dagen=2` eller `?dagen=2-lunch`, `Dagvy` med `Maltidskolumn` och `Rattrad`). I mobil är det en dag i taget (`Mobildag`) och ett blad per måltid. Personfiltret (`Personfilter`, `?visa=`) visar en person åt gången med de andras rätter nedtonade. Varje rad visar vilka som äter till vänster (`Atare`: Alla, initialerna eller 3 av 4) och bäraren med en ryggsäck till höger (`Barare`). Vem bär maten (`VemBarMaten` och `VemTarMedVad`) visas på fliken Packning (`#vem-bar-maten`): Vikt per person (`Personvikter`, en staplad stapel med utrustningen från packlistan och maten, `viktPerPerson`), Ingen bär än med Vem bär? och en initial per person att trycka på (den lättaste har en ring), Fördela jämnt på totalvikten med ett förslag först, och Ångra. Det som ingen bär, vikten per rad och förslaget räknas i `logik/vemBar.ts`, och statusraden räknar samma rader (`ingenBar`).
- `/tur/:id/mat/inkopslista`: inköpslistan (`TurInkopslista`), per person och butiksavdelning.
- `/matplanering`: Matplanering (`Matplanering`), med `katalog` (`Matkatalog`), `skafferi` (`Skafferi`), `recept` och `recept/:id` (`Recept`, `Receptsida`) och `tips` och `tips/:nyckel` (`Mattips`, `Mattipsartikel`).
- `/matplanering/katalog/torka-sjalv/:slug`: den gamla adressen till Torka själv, som leder vidare (`Torkapost`).
- `/kallor`: källorna (`Kallor`), som Livsmedelsverkets licens kräver.

## Tabeller och funktioner i databasen

I turen: `maltider`, `maltid_atare`, `ratter`, `varor`, `ingredienser`, `inkop_klart` (med `hemifran`), `inkopsvaror` (varor för hand) och `kostbehov`. Personligt: `profilkostbehov` och `profilkost_dold` (kostbehov på profilen, läses i turen med `kostbehov_i_tur`, se `hookar/useProfilkost.ts` och `komponenter/ProfilKostbehov.tsx`, som Inställningar visar), `skafferi`, `skafferiratter`, `matfavoriter`, `recept`, `receptrader`, `receptfavoriter` och `varufavoriter`. Katalogerna, som bara fylls via migreringar: `matprodukter`, `varukatalog`, `livsmedel`, `receptkatalog`, `receptkatalog_ingredienser` och `receptkatalog_steg`. Funktionerna `spara_egen_ratt`, `ta_bort_egen_ratt`, `spara_recept`, `ta_ratt`, `slapp_ratt`, `bocka_inkop` och `bocka_inkopsvara`.

En måltid ligger på `maltider.dag` och `maltider.reservdag`: Dag 3 är (3, false) och Reservdag 1 är (1, true), så att den stannar på sin dag när turens dagar ändras. I appen blir det en nyckel, 3 och -1 (`dagnyckel` och `dagIDatabasen` i `logik/mat.ts`). Måltider på dagar som inte längre finns i turen visas för sig under Inte längre i turen (`MaltiderUtanforTuren`) och räknas inte i planen, vikten eller inköpslistan.

Snacks och fika (Hela turen i koden, `SNACKS_OCH_FIKA` i `logik/helaTuren.ts`) är rader i `maltider` med `maltid = 'turen'` och ingen dag, med `delas` när mängden gäller hela gruppen och `per_tur` när den gäller per person för hela turen. Annars gäller mängden per person och vandringsdag (`Turlage`, `turlage` och `turportioner` i `logik/mat.ts`). `useMatplan` delar raderna med `paDagar` (måltiderna, `plan.maltider`) och `iHelaTuren` (`plan.turmat`). Alla andra som hämtar `maltider` går också igenom `paDagar`. Hela turen visas i `komponenter/HelaTuren.tsx` under dagarna (i mobil knappen Fika, `?dag=turen`), läggs till med `komponenter/LaggTillHelaTuren.tsx` (snabbval, samma sökning som ingredienserna och Vem ska ha det), ändras och tas bort från `RadPanel` (ikonknapparna i huvudet), står under dagens måltider i dagvyn och i mobil i samma stil som måltidskolumnerna (`komponenter/HelaTurenBand.tsx`, `helaTurenPaDagen`), med lika breda kort som bryts till nästa rad och Lägg till som sista kort, där ett kort öppnar panelen och Lägg till lägger till utan att lämna dagen, och räknas i `logik/helaTuren.ts` (snabbvalen, mängden och energin per person och dag). Inköpslistan, vikten och Vem bär maten tar med den.

Alla delar (`maltider.alla_delar`, `ALLA_DELAR` och `barandelar` i `logik/mat.ts`) är ett val under Vem bär för det som är i portioner: var och en som äter raden bär och köper sin egen del, och raden har ingen bärare för hela raden. Det är standard för påsar som flera äter (`standardBarare` i `logik/laggtill.ts`) och för Snacks och fika per person och dag (`standardTurbarare` i `logik/helaTuren.ts`). Det som är för hela gruppen (`delas`) har alltid en bärare, och databasen stoppar Alla delar där. Egna rätter bärs av den som lägger till, med Alla delar som val. Appen håller valet som en sträng (`bararval` och `barkolumner`), så att `RadPanel`, `VemAterOchBar` och `sattBarare` hanterar en deltagare, Alla delar och Ingen än på samma sätt. Inköpslistan och vikten per person räknar varje persons del (`handlingslista`), `vemBarVad` ger varje ätare en rad med sin del (`del`), och bokningen ur skafferiet tar med ens egen del (`useSkafferi`).

## Det viktigaste

- `logik/mat.ts`: måltiderna, matdagarna (`matdagar`), dagssummorna (`dagssummor`) och `matstatus`.
- Lägg till (`komponenter/LaggTill.tsx`): fältet Vad blir det? med förslag (`forslag` och `forslagUtanSok` i `logik/laggtill.ts`), där det man har skrivit alltid står först som en egen rätt. Steg 2 har Vem äter och Vem bär (`VemAterOchBar`, samma som i `RadPanel`), Samma på fler dagar (`FleraDagar`) och ingredienser för en ny egen rätt. `LaggTillRatt` sparar dag för dag, och dubblettfrågan gäller bara samma måltid (`dubbletterPaDagar`). Påslistan med kostfilter för sidan Skafferi ligger i `komponenter/Pasar.tsx`.
- Ny och ändrad egen rätt: `Ingredienslista` (en rad per ingrediens med sökfält, mängd och enhet, och näringen under) i steg 2 i Lägg till, i `RattPanel` (Ändra rätten, från pennan i Lägg till och från Lägg till ingredienser eller Ändra rätten i dagvyn via `AndraRatt`) och i receptformuläret (`EgenRattFormular`). Mängderna skrivs för dem som äter och sparas per portion (`tolkaRattformular` och `raderTillFalt` med portioner, avrundning i `avrundadMangd`).
- `komponenter/Rattnamn.tsx`: rättens namn i rutor och rader bryts bara mellan ord, och ett för långt ord kortas med "…".
- `logik/matsedel.ts`: vad som står i en ruta (`rutinnehall`), vem som saknar mat, kostvarningarna för dem som äter (`varningarForRad`), `dagsstatus` och `statusdelar`. Reservdagarna räknas inte som saknade eller i energisnittet, men i inköp och vikt.
- `logik/handlingslista.ts`: inköpslistan efter vem som bär och vem som äter, och `matviktPerDeltagare`. På fliken visas den efter butiksavdelning (`avdelningsgrupper`) med mängden nära namnet (`kopradtext`: "Köp 15 påsar Krispig granola" och "16 behövs till turen, 1 finns hemma" på ens egna rader) och vem som köper till höger, med den runda `Avbockning` ur `src/components/ui/`. Ägare och redigerare lägger till varor för hand överst (`inkopsvaror`, typen `hand`, ingen vikt). Ett tryck på vem som köper öppnar `Varupanel`, där man väljer Tas med hemifrån och vem (`inkop_klart.hemifran`, och `inkopsvaror.hemifran` för varor för hand). Det som tas med hemifrån räknas som klart (`arAvklarad`), och det köpta och det som tas med hemifrån ligger ihopfällt längst ner (`delaKlara`).
- `logik/matvikt.ts`: hur matens vikt delas mellan deltagarna (`matandelar`, `matvikter`). Packning läser från mat, och mat använder aldrig packning (`src/moduler.test.ts`).
- `logik/handla.ts`: enheterna (`ENHETER`) och butiksavdelningarna (`AVDELNINGAR`).
- `logik/kost.ts`: allergener och kostval, och `varningarForRatt`.
- `logik/recept.ts` och `logik/receptkatalog.ts`: att kopiera ett recept till turen, och allergener och kost från kopplingarna.
- `logik/skafferi.ts` och `logik/skafferiratter.ts`: vad man har hemma, och en rätt hemma i turen.
- `logik/bransle.ts`: gasbehovet (`gasbehov`, `patronforslag`). Gas till köket visas på fliken Packning.
- `logik/tips.ts`: tipsen under Matplanering, med källor.
- `logik/*import.ts`: läser katalogernas CSV-filer och skriver seed-migreringarna.
- `hookar/useMatplan.ts`: hämtar och sparar matplanen och lyssnar på Realtime.

## Vanliga ingredienser

`data/vanliga-ingredienser.csv` är cirka 280 vanliga ingredienser med enkla namn (Ägg, Mjölk, Vetemjöl), var och en med ett livsmedel för näring och allergener, en förvald enhet och vikten per st och dl. Den läses med `logik/vanligaIngredienser.ts` och `hookar/useVanligaIngredienser.ts` (näringen hämtas från `livsmedel` med numren) och står först i ingrediensfältets förslag. Ingen tabell och ingen migrering. Formatet och hur listan kontrolleras står i `docs/katalog/vanliga-ingredienser.md`.

## Sökordningen

`sokniva` i `src/lib/sok.ts` ger ordningen i all sökning i matdelen: exakt, sammansatt ord som slutar på sökningen, ord som börjar på den och sist namn som bara innehåller den. Ingrediensfältet blandar källorna med `blandaForslag` i `logik/ingrediensforslag.ts`.

## Lägg till

`komponenter/LaggTill.tsx` har tre filter på en rad under sökfältet: Recept, Frystorkat (påsarna) och Mitt skafferi (`FLIKAR`, `forslagIFlik` och `grupperIFlik` i `logik/laggtill.ts`). Inget valt filter visar allt, också butiksvarorna och turens egna rätter, och ett tryck på det valda filtret tar bort det. Fritexten står först utan filter och sist i filtren. En butiksvara läggs i turen som en egen rätt med varan som enda ingrediens, i gram per portion efter antalet förpackningar (`raderForButiksvara`), så att allergener, inköpslista, vikt och energi följer med.
