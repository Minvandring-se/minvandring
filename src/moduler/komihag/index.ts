// Modulens ingång. Andra moduler och ramen använder bara det som exporteras här (se src/moduler.test.ts).
// Raderna skrivs av scripts/flytta.mjs, med vilka som använder dem.

// Används av start, turer.
export { laggTillLardomar, useLardomar } from './hookar/useLardomar'
// Används av mat, packning.
export { LardomarFran } from './komponenter/LardomarFran'
// Används av turer.
export { LardomFormular } from './komponenter/LardomFormular'
// Används av turer.
export { Lardomsrad } from './komponenter/Lardomsrad'
// Används av turer.
export { delaUpp, franText, MAX_LARDOM } from './logik/lardomar'
export { arBetyg, arSvar, INLEDNING } from './logik/svar'
export type { Amne } from './logik/lardomar'
