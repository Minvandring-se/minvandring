# komihag

Kom ihåg till nästa vandring: personliga lärdomar med ett ämne och, om man vill, turen de kom från. Turens översikt och Hem visar dem också.

## Sidor

- `/kom-ihag`: Kom ihåg (`KomIhag`).

## Tabeller i databasen

`lardomar`, personliga med `user_id = auth.uid()`. `tur_namn` sätts av databasen och blir kvar när turen tas bort.

## Det viktigaste

- `logik/lardomar.ts`: ämnena (`AMNEN`, samma som checken i databasen), `delaUpp` och `franText`.
- `hookar/useLardomar.ts`: hämtar och sparar.
- `komponenter/LardomFormular.tsx` och `komponenter/Lardomsrad.tsx`: formuläret och raden, som också används i turen.
- `komponenter/LardomarFran.tsx`: lärdomarna i vissa ämnen, överst på turens Packning och Mat.
- `logik/svar.ts`: svaren på de sex frågorna efter turen är också lärdomar, med en inledning per fråga (`INLEDNING`). `sammanstall` ordnar allt för sidan: Lämna hemma, Ta med, Mat och gas, Bra att veta och Så gick turerna.
- `komponenter/Lardomsdel.tsx` och `komponenter/Turminneskort.tsx`: en del av sidan och kortet för en tur.
