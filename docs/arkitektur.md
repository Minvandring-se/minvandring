# Så är MinVandring byggd

En sida för dig som är ny i koden. Läs den först, och läs sedan README.md i den modul du ska arbeta i.

## Vad appen gör

MinVandring är en mobilanpassad webbapp där vänner planerar flerdagsvandringar tillsammans: turen och dagsetapperna, deltagarna och deras roller, packlistan och vikten, matplanen och inköpslistan, anteckningar och lärdomar till nästa gång. Man har också ett eget förråd med sin utrustning, ett skafferi, egna recept, packlistor att återanvända och vänner att bjuda in.

Vad som finns och vad som är planerat står i [funktioner.md](funktioner.md). Den långsiktiga visionen står i [vision.md](vision.md).

## Tekniken

- **Klienten:** React, Vite, TypeScript, Tailwind CSS v4 och lucide-react. Routing med React Router (paketet `react-router`). Appen är en PWA via `vite-plugin-pwa`.
- **Backend:** Supabase i Stockholm (eu-north-1): inloggning med mejl och lösenord, Postgres med Row Level Security, Realtime och Storage för profilbilderna. Det finns ingen egen server: klienten pratar direkt med Supabase, och databasen bestämmer vem som får göra vad.
- **Hosting:** Vercel. En merge till `main` publiceras automatiskt på www.minvandring.se.
- **Tester och lint:** Vitest och oxlint. Åtkomstreglerna testas mot en Postgres i minnet (PGlite).

## Mapparna

```
src/
  app/            ramen: routing, sidomeny, bottenmeny, notisklocka
  moduler/        en mapp per del av appen (se nedan)
  components/     det gemensamma: ui/ (Panel, Sektion, SokFalt …) och app/ (SidRubrik, TomtLage, Laddar …)
  hooks/          gemensamma hookar, till exempel useApp och useDetaljParam
  lib/            gemensamma rena funktioner och typer (typer.ts, datum.ts, supabase.ts …)
supabase/
  migrations/     alla schemaändringar, i ordning
  katalog/        CSV-filerna som fyller katalogerna
  rls.test.ts     testerna av åtkomsten
scripts/          katalogskripten, bildskripten och flyttskriptet
docs/             den här filen, designriktningen, katalogmanualen och funktionslistan
.claude/          skills, granskningsagenter och skyddsregler för Claude Code
```

Varje modul har samma form:

```
src/moduler/<modul>/
  sidor/          sidorna, en fil per sida
  komponenter/    delarna som sidorna är byggda av
  hookar/         hämtar och sparar data i Supabase
  logik/          rena funktioner, med testerna bredvid (*.test.ts)
  rutter.tsx      modulens sidor, som ramen sätter ihop
  index.ts        modulens enda ingång för andra moduler
  README.md       vad modulen gör
```

## Modulerna

| Modul | Vad den gör |
|---|---|
| [turer](../src/moduler/turer/README.md) | Mina turer, turens ram och översikt, dagsetapper, deltagare och roller, inbjudningar, att göra och anteckningar |
| [packning](../src/moduler/packning/README.md) | Packlistan i turen, vikten per deltagare och Sparade listor (mallar) |
| [mat](../src/moduler/mat/README.md) | Matplanen i turen, inköpslistan, Matplanering med katalogen, skafferiet, recepten och tipsen |
| [utrustning](../src/moduler/utrustning/README.md) | Mitt förråd och Utrustningskatalogen |
| [jamfor](../src/moduler/jamfor/README.md) | Jämför: en lista att jämföra saker, påsar och varor sida vid sida |
| [vanner](../src/moduler/vanner/README.md) | Vänner, vänlänken, grupper och notiserna |
| [komihag](../src/moduler/komihag/README.md) | Kom ihåg till nästa vandring |
| [konto](../src/moduler/konto/README.md) | Konto, inloggning, profil, profilbild och inställningar |
| [start](../src/moduler/start/README.md) | Startsidan, Hem för inloggade, integritetssidan och de planerade sidorna |

[src/app](../src/app/README.md) är ramen som sätter ihop modulerna.

### Vilka som använder vilka

En pil betyder att modulen använder något från den andra modulens `index.ts`.

```mermaid
graph LR
  app[app, ramen] --> start & turer & packning & mat & utrustning & vanner & komihag & konto
  start --> turer & packning & mat & utrustning & vanner & komihag & konto
  turer --> packning & mat & utrustning & vanner & komihag & konto
  packning --> turer & mat & utrustning
  mat --> turer & packning & utrustning & jamfor
  utrustning --> turer & packning & jamfor
  jamfor --> mat & utrustning
  vanner --> turer & konto
```

`konto` och `komihag` använder inga andra moduler. Alla moduler använder det gemensamma i `src/components`, `src/hooks` och `src/lib`.

### Reglerna mellan modulerna

`src/moduler.test.ts` stoppar en ändring som bryter mot dem:

1. En modul använder det gemensamma, sina egna filer och andra modulers ingång (`@/moduler/<modul>`), aldrig deras inre filer eller ramen. Behöver du något från en annan modul, exportera det från dess `index.ts`.
2. Det gemensamma använder ingen modul, inte heller typer. En typ som både det gemensamma och en modul behöver ligger i `src/lib/typer.ts`.
3. Ramen använder det gemensamma, modulernas ingång och deras `rutter.tsx`.

Ny kod läggs i den modul den hör till. Kod som flera moduler behöver och som inte hör till någon av dem läggs i det gemensamma.

## Så går data från sidan till databasen

Exempel: packlistan i en tur.

```mermaid
graph LR
  sida["sidor/TurPackning.tsx<br/>visar och sparar"] --> hook["hookar/usePacklista.ts<br/>hämtar, sparar, lyssnar på Realtime"]
  sida --> logik["logik/vikt.ts<br/>räknar vikten, rena funktioner"]
  hook --> sb["src/lib/supabase.ts<br/>klienten med publishable key"]
  sb --> pg[("Postgres<br/>packrader, packstatus")]
  pg --> rls{"RLS-policyer<br/>ar_medlem, kan_andra"}
```

1. **Sidan** (`sidor/`) visar data och skickar det användaren gör vidare. Den räknar inget själv.
2. **Hooken** (`hookar/`) hämtar raderna med `supabase.from(...)` eller anropar en funktion i databasen med `supabase.rpc(...)`, och lyssnar på ändringar via Realtime där flera ändrar samtidigt (`lyssnaPaTuren` i `src/lib/turkanal.ts`). Det flera kan ändra hämtas också igen när man kommer tillbaka till appen (`useHamtad` och `useHamtaIgen` i `src/hooks/`). Med en minnesnyckel visar `useHamtad` det man såg senast direkt, medan det hämtas igen, så att turens flikar inte väntar på nätet varje gång. Minnet ligger i `src/lib/senastSett.ts`, bara i appen och aldrig på telefonen, och en ändring glömmer det som kan ha ändrats. En ny tabell som bara ändrar en sorts data skrivs in i `ANDRAR` där, och annars glöms allt. Ett formulär sparar bara det som är ändrat, och det man skriver står kvar när nya uppgifter kommer (`useFoljMed`).
3. **Logiken** (`logik/`) är rena funktioner: vikter, matmängder, inköpslistan, validering. De har tester bredvid sig och vet inget om React eller Supabase.
4. **Supabase** tar emot anropet med den inloggades token. Klienten har bara den publika nyckeln, aldrig en secret- eller service_role-nyckel.
5. **RLS** avgör i databasen vad den inloggade får läsa och ändra. Allt som hör till en tur läses med `public.ar_medlem(tur_id)`, ändras med `public.kan_andra(tur_id)` (ägare och redigerare) och det som bara ägaren får göra skyddas med `public.ar_agare(tur_id)`. Det som ska ske i flera steg på en gång, eller som en läsare får göra trots att hen inte får ändra tabellen, är funktioner i databasen (till exempel `spara_egen_ratt`, `ta_med_gemensam` och `bocka_uppgift`).

En kontroll i klienten är bara för att visa rätt knappar. Behörigheten garanteras alltid av RLS.

## Var reglerna står

- **[CLAUDE.md](../CLAUDE.md):** tekniken, databasen tabell för tabell, säkerheten, prioriteringen och arbetssättet. Den gäller både människor och Claude Code.
- **[docs/design/riktning.md](design/riktning.md):** designriktningen och listan ”Bygger du X, använd Y” med de gemensamma komponenterna. `src/standarder.test.ts` stoppar egna varianter av dem.
- **Skills i [.claude/skills/](../.claude/skills/):** `ny-funktion` (checklistan för en ny sida eller funktion), `ny-migrering` (GRANT, RLS och test), `klar-for-pr` (kontrollerna före en PR), `kor-appen` (starta appen och titta i mobilbredd), `katalog` (fylla på produktkatalogen) och `frontend-design`.
- **Agenter i [.claude/agents/](../.claude/agents/):** granskare för RLS, synlig text, mobil och katalog. De ändrar inget, de rapporterar.
- **Katalogerna:** [docs/katalog/README.md](katalog/README.md) och [docs/katalog/manual.md](katalog/manual.md).
- **Det som väntar:** [docs/att-ta-senare.md](att-ta-senare.md).

## Vanliga uppgifter

### Starta appen

```bash
npm install
cp .env.example .env.local   # fyll i VITE_SUPABASE_URL och VITE_SUPABASE_ANON_KEY från Supabase
npm run dev
```

### Köra testerna

```bash
npm test          # alla tester, också RLS-testerna mot Postgres i minnet
npm run lint
npm run build     # typkontroll och bygge
npm run prov3d    # klickar runt i kartan i 3D, när den har ändrats (prov/3d)
```

Kör de tre första innan du säger att något är klart.

### Fylla på katalogen

Produktkatalogen fylls från CSV-filerna i `supabase/katalog/`, som är huvudlistan. Ändra aldrig tabellen för hand.

```bash
npm run katalog                          # visar fel och varningar i CSV:n
npm run katalog -- --skriv katalog_namn  # skapar seed-migreringen
```

Matkatalogen, butiksvarorna, livsmedlen och recepten fylls på samma sätt med `npm run matkatalog`, `npm run varukatalog`, `npm run livsmedel` och `npm run receptkatalog`. Hur steg för steg står i [docs/katalog/manual.md](katalog/manual.md).

### Skapa en migrering

1. Skriv en ny fil i `supabase/migrations/` med datum och tid först, till exempel `20261201120000_namn.sql`. Ändra aldrig en migrering som redan är körd.
2. En ny tabell behöver GRANT till `authenticated` och RLS-policyer. Skillen `ny-migrering` är checklistan.
3. Skriv tester för policyerna i `supabase/rls.test.ts` och kör `npm test`.
4. Visa SQL:n och vänta på ok. Bara en av grundarna kör migreringar åt gången, från `main`:

```bash
npx supabase migration list
npx supabase db push --remote
```

### Bygga en ny funktion

Läs listan i [riktning.md](design/riktning.md), följ skillen `ny-funktion`, lägg koden i rätt modul och uppdatera modulens README.md.
