---
name: ny-funktion
description: Checklista för att bygga en ny sida eller funktion i MinVandring så att den beter sig som resten av appen. Använd den varje gång en ny sida, lista, vy eller funktion ska byggas, till exempel en önskelista, och innan du skriver den första komponenten.
---

# Ny funktion

Målet är att det nya beter sig som resten av appen utan att något byggs på nytt. Reglerna står i `CLAUDE.md` och `docs/design/riktning.md`. Det här är ordningen att göra det i.

## 1. Läs först

- `docs/design/riktning.md`: **Det viktigaste i korthet** (designen från 1 januari 2027), listan **Bygger du X, använd Y** och **Så ska det kännas**.
- Den sida i appen som liknar det du ska bygga mest, till exempel `src/moduler/mat/sidor/Matkatalog.tsx` för en katalog med filter, eller `src/moduler/mat/sidor/Skafferi.tsx` för en personlig lista.

## 2. Välj komponenter ur listan

Skriv ner vilka gemensamma komponenter du använder innan du börjar. Behövs något som inte finns: säg det och föreslå en ny gemensam komponent i `src/components/ui/`. Skriv ingen egen variant i sidan.

## 3. Checklistan

- [ ] **Designen följs**: band från kant till kant (`Band`) i stället för kort med ramar, högst en fylld knapp per del, rost bara för nästa steg och det som är kvar, och stor skillnad i storlek.
- [ ] **Adressparameter** för det som öppnas (`useDetaljParam`), och för filter. En ny parameter läggs till under Adressparametrar i `riktning.md`.
- [ ] **Tomt läge, laddning och fel** överallt där något hämtas (`TomtLage`, `Laddar` med `Skelett`, `Laddfel`).
- [ ] **Ljust och mörkt läge**, bara med färgvariablerna.
- [ ] **390 px** utan sidscroll, tryckytor minst 44 px.
- [ ] **Rätt modul.** Sidan, komponenterna, hookarna och logiken läggs i modulen de hör till i `src/moduler/<modul>/` (`sidor/`, `komponenter/`, `hookar/`, `logik/`), och sidan i modulens `rutter.tsx`. Det andra moduler behöver exporteras från modulens `index.ts`. `src/moduler.test.ts` stoppar en import av en annan moduls inre fil.
- [ ] **Logiken i modulens `logik/`** som rena funktioner med test bredvid (`*.test.ts`), eller i `src/lib` när flera moduler använder den. Använd `datum.ts`, `texter.ts` och `sok.ts` i `src/lib` i stället för egna kopior.
- [ ] **Databas**: ny tabell eller policy görs med skillen `ny-migrering`.
- [ ] **Så ska det kännas** fungerar: animation in och ut, drag nedåt i mobil, bakåtknappen och Esc stänger, fokus tillbaka, minska rörelse, hovring och synligt fokus, utskrift för läsvyer.
- [ ] **Testa i telefonen** det som rör drag och animationer, och skriv det som en egen punkt i PR:ens testlista ("Testa i telefonen: …"). Tester och skärmbilder visar inte hur ett drag känns.
- [ ] `npm test` går igenom, också `src/standarder.test.ts`, som stoppar egna sökfält, dialoger, överlägg, ikonknappar, hårdkodade färger och knappar utan hovring.

## 4. Exempel: en önskelista

En önskelista med saker man vill köpa, kopplad till katalogen:

1. **Logik och data.** Tabellen görs med `ny-migrering` (personlig, `user_id = auth.uid()`). Sortering och summor läggs som rena funktioner i `src/moduler/utrustning/logik/onskelista.ts`, med `onskelista.test.ts`, och sidan i `src/moduler/utrustning/sidor/` och modulens `rutter.tsx`.
2. **Sidan.** `SidRubrik` med huvudknappen "Lägg till", ett `Band` med listan, och `TomtLage` när listan är tom.
3. **Öppna en sak.** Varje rad är en länk som öppnar produkten i detaljvyn där man står, utan att lämna sidan:

   ```tsx
   <DetaljLank param="produkt" varde={rad.produkt_id} className={cn(textlankStil, 'font-medium')}>
     {rad.namn}
   </DetaljLank>
   ```

   `?produkt=` visas av Utrustningskatalogen. Ska den öppnas på önskelistan läggs `produkt` till i `DetaljerDarManStar` (`src/app/`) och i `EGEN_SIDA` i `src/lib/detaljvy.ts`, så att alla sidor får den.
4. **Jämför.** Lägg `JamforKnapp` med `produktTillSak(produkt)` (`src/moduler/jamfor/logik/jamfor.ts`, importeras från `@/moduler/jamfor`) på raden eller i detaljvyns fot. Lägg `<Jamforlist />` på sidan, så får den listen längst ner och `?jamfor=1` med jämförelsen.
5. **Favorit och ikonknappar.** Stjärnan är `FavoritKnapp`, och ta bort är en `IkonKnapp`. Inga egna knappar.
6. **Klar.** Gå igenom checklistan ovan och kör sedan skillen `klar-for-pr`.
