# app

Ramen som sätter ihop modulerna: routingen, ramen för de inloggade sidorna, menyerna och notisklockan. Ramen har ingen egen affärslogik.

## Filerna

- `App.tsx`: routingen. Varje modul har sina sidor i `rutter.tsx`, och här sätts de ihop. `Inloggad` skickar till inloggningen och tillbaka.
- `AppSkal.tsx`: ramen för de inloggade sidorna, med sidomenyn på dator och bottenmenyn i mobil.
- `Sidomeny.tsx`, `Bottenmeny.tsx`, `Menyikon.tsx`, `Menykurvor.tsx` och `DinaTurer.tsx`: menyerna. Vilka sidor som står där står i `src/lib/meny.ts`.
- `Notisklocka.tsx`: klockan uppe till höger, med notiserna från modulen vanner.
- `DetaljerDarManStar.tsx` och `DetaljvyerDarManStar.tsx`: en påse, en vara, ett livsmedel eller ett recept öppnas i en detaljvy på sidan man är på (adressparametrarna, se `useDetaljParam`).
- `Layout.tsx`, `Sidfot.tsx`, `Felgrans.tsx` och `RullaUpp.tsx`: sidans form, sidfoten, felgränsen och rullningen vid sidbyte.

## Regler

Ramen får använda det gemensamma, modulernas `index.ts` och deras `rutter.tsx`. Ingen modul och inget gemensamt får använda ramen (`src/moduler.test.ts`).
