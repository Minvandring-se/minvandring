# vanner

Vänner, vänlänken, grupper av vänner och notiserna i notisklockan. Härifrån läggs vänner och grupper till i en tur.

## Sidor

- `/vanner`: Vänner (`Vanner`), med förfrågningar, vänlänken och grupperna. `/kompisar` leder hit.
- `/van/:kod`: bli vän via länken (`VanLank`).

## Tabeller och funktioner i databasen

`notiser`, `grupper` och `gruppmedlemmar`. Vänskaperna (`vanforfragningar`, `vanskap`, `vanlankar` med flera) nås bara genom funktionerna, till exempel `mina_vanner`, `mina_forfragningar`, `mina_skickade`, `min_vanlank`, `ny_vanlank`, `vanlank_info`, `bli_van_via_lank`, `vandrat_ihop`, `lagg_till_vanner` och `spara_grupp`.

## Det viktigaste

- `logik/vanner.ts`: texterna och felen (`vanfel`), `vanlankAdress` och `turerMedVanner`.
- `logik/delaLank.ts`: att dela vänlänken med enhetens delningsmeny (`delaVanlank`).
- `logik/grupper.ts`: att välja en grupp (`valjGrupp`).
- `logik/notiser.ts`: vilka notiser som syns (`synligaNotiser`), `olastaSiffra` och `notistid`. Notistyperna (`NOTISTYPER`) ligger i `src/lib/typer.ts`, eftersom ramen använder dem.
- `hookar/useVanner.ts`, `hookar/useGrupper.ts` och `hookar/useNotiser.ts`: hämtar och sparar. Notiserna lyssnar på Realtime.
