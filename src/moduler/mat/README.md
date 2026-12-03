# mat

Maten: matplanen i turen och inköpslistan, och Matplanering med matkatalogen, butiksvarorna, livsmedlen, skafferiet, egna recept, MinVandrings recept och tipsen.

## Sidor

- `/tur/:id/mat`: maten i turen (`TurMat`) i två delar, Matsedel (`Matsedel`) och Inköpslista (`?del=inkop`). Matsedeln är ett rutnät på dator (`Matrutnat`) och dagvyn (`?dagen=2` eller `?dagen=2-lunch`, `Dagvy` med `Maltidskolumn` och `Rattrad`). I mobil är det en dag i taget (`Mobildag`) och ett blad per måltid. Personfiltret (`Personfilter`, `?visa=`) visar en person åt gången med de andras rätter nedtonade, och `Rutforklaring` förklarar initialen (bär) och texten till höger (äter). Den går att stänga, och valet sparas på enheten (`useForklaringDold`). Vem bär maten (`VemBarMaten`) visas på fliken Packning.
- `/tur/:id/mat/inkopslista`: inköpslistan (`TurInkopslista`), per person och butiksavdelning.
- `/matplanering`: Matplanering (`Matplanering`), med `katalog` (`Matkatalog`), `skafferi` (`Skafferi`), `recept` och `recept/:id` (`Recept`, `Receptsida`) och `tips` och `tips/:nyckel` (`Mattips`, `Mattipsartikel`).
- `/matplanering/katalog/torka-sjalv/:slug`: den gamla adressen till Torka själv, som leder vidare (`Torkapost`).
- `/kallor`: källorna (`Kallor`), som Livsmedelsverkets licens kräver.

## Tabeller och funktioner i databasen

I turen: `maltider`, `maltid_atare`, `ratter`, `varor`, `ingredienser`, `inkop_klart` och `kostbehov`. Personligt: `skafferi`, `skafferiratter`, `matfavoriter`, `recept`, `receptrader`, `receptfavoriter` och `varufavoriter`. Katalogerna, som bara fylls via migreringar: `matprodukter`, `varukatalog`, `livsmedel`, `receptkatalog`, `receptkatalog_ingredienser` och `receptkatalog_steg`. Funktionerna `spara_egen_ratt`, `ta_bort_egen_ratt`, `spara_recept`, `ta_ratt`, `slapp_ratt` och `bocka_inkop`.

En måltid ligger på `maltider.dag` och `maltider.reservdag`: Dag 3 är (3, false) och Reservdag 1 är (1, true), så att den stannar på sin dag när turens dagar ändras. I appen blir det en nyckel, 3 och -1 (`dagnyckel` och `dagIDatabasen` i `logik/mat.ts`). Måltider på dagar som inte längre finns i turen visas för sig under Inte längre i turen (`MaltiderUtanforTuren`) och räknas inte i planen, vikten eller inköpslistan.

## Det viktigaste

- `logik/mat.ts`: måltiderna, matdagarna (`matdagar`), dagssummorna (`dagssummor`) och `matstatus`.
- Välj rätt (`komponenter/ValjRatt.tsx`) och Samma på fler dagar (`komponenter/FleraDagar.tsx`): en rätt läggs på flera dagar dag för dag i `LaggTillRatt` (`laggPaDagar`), med samma bärare som för en dag (`taPaseSjalvPaDagar` i `logik/skafferi.ts`), och dubblettfrågan gäller bara samma måltid (`dubbletterPaDagar`).
- `logik/matsedel.ts`: vad som står i en ruta (`rutinnehall`), vem som saknar mat, kostvarningarna för dem som äter (`varningarForRad`), `dagsstatus` och `statusdelar`. Reservdagarna räknas inte som saknade eller i energisnittet, men i inköp och vikt.
- `logik/handlingslista.ts`: inköpslistan efter vem som bär och vem som äter, och `matviktPerDeltagare`.
- `logik/matvikt.ts`: hur matens vikt delas mellan deltagarna (`matandelar`, `matvikter`). Packning läser från mat, och mat använder aldrig packning (`src/moduler.test.ts`).
- `logik/handla.ts`: enheterna (`ENHETER`) och butiksavdelningarna (`AVDELNINGAR`).
- `logik/kost.ts`: allergener och kostval, och `varningarForRatt`.
- `logik/recept.ts` och `logik/receptkatalog.ts`: att kopiera ett recept till turen, och allergener och kost från kopplingarna.
- `logik/skafferi.ts` och `logik/skafferiratter.ts`: vad man har hemma, och en rätt hemma i turen.
- `logik/bransle.ts`: gasbehovet (`gasbehov`, `patronforslag`). Gas till köket visas på fliken Packning.
- `logik/tips.ts`: tipsen under Matplanering, med källor.
- `logik/*import.ts`: läser katalogernas CSV-filer och skriver seed-migreringarna.
- `hookar/useMatplan.ts`: hämtar och sparar matplanen och lyssnar på Realtime.
