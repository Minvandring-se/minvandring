# Vanliga ingredienser

`src/moduler/mat/data/vanliga-ingredienser.csv` är listan med vanliga ingredienser som står först när man skriver en ingrediens i en egen rätt eller ett recept. Väljer man en fylls den förvalda enheten i, och vikten räknas från mängden (2 st ägg blir ca 100 g), så att energin räknas utan att man skriver vikten.

Listan ligger i koden, inte i databasen. Ändra CSV:n och gör en PR. Ingen migrering behövs.

## Kolumnerna

Semikolon mellan kolumnerna, komma eller punkt som decimaltecken.

| Kolumn | Innehåll |
|---|---|
| `namn` | Det enkla namnet som visas och sparas på raden, unikt (Ägg, Mjölk laktosfri) |
| `livsmedel` | Numret i `supabase/katalog/livsmedel/livsmedel.csv`. Ger kcal, protein och allergener |
| `enhet` | Den förvalda enheten, en av g, kg, dl, ml, st, msk, tsk och krm |
| `g_per_st` | Vikten i gram för en st, utan skal och kärnor |
| `g_per_dl` | Vikten i gram för en dl. Msk, tsk, krm och ml räknas från den |
| `laktosfri` | `ja` när varan passar den som inte tål laktos fast livsmedlet innehåller mjölk |
| `kalla` | Var vikten kommer från (se nedan). Tom bara när raden saknar vikt per st och dl |
| `kalla_ref` | Tabell, sida och antal mätningar, så att siffran går att hitta |
| `saker` | `ja` när vikten kommer från en uppmätt eller beräknad källa som går att lita på |
| `anteckning` | Varför vikten är osäker, eller annat att veta. Krävs när `saker` är `nej` |

## Källorna

1. **Livsmedelsverket PM 2024**, *Volymvikter, viktförändringsfaktorer och avfall*: uppmätta vikter per st, tsk, msk och dl med antal mätningar. Säker.
2. **Beräknad** från densiteten, för vatten, buljong, kaffe och te (1 dl = 100 g). Säker. Olja och smör (0,92 och 0,91 g/ml) är beräknade men märkta osäkra tills densiteten har en källa.
3. **EU 589/2008**, äggens viktklasser. Vikten utan skal är uppskattad.
4. **Uppskattning**: vanliga måttabeller och storlekar. Osäker.

## Kontroll

Testet `src/moduler/mat/logik/vanligaIngredienser.test.ts` kontrollerar att numren finns, att namnen är unika, att vikterna är rimliga, att den förvalda enheten har en vikt och att varje vikt har en källa och varje osäker vikt en anteckning.

De osäkra vikterna kontrolleras av grundarna. Sätt `saker` till `ja` och fyll i `kalla` och `kalla_ref` när en vikt har en källa. Ändringen påverkar bara nya ingredienser: sparade rätter har sin vikt.
