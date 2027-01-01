// Modulens ingång. Andra moduler och ramen använder bara det som exporteras här (se src/moduler.test.ts).
// Raderna skrivs av scripts/flytta.mjs, med vilka som använder dem.

// Används av turer.
export { usePacklista } from './hookar/usePacklista'
export type { Packlista } from './hookar/usePacklista'
// Används av utrustning.
export { laggTillMallrader, skapaMall, usePackmallar } from './hookar/usePackmallar'
// Används av start, turer, utrustning.
export { attPacka, packat, statusKarta, statusnyckel, tyngstForst, utanBarare, viktrader } from './logik/packlista'
// Används av utrustning.
export { MALLNAMN_MAX, mallraderFranForrad, sakerText, tolkaMallnamn } from './logik/packmallar'
export type { Mallvem } from './logik/packmallar'
// Används av start, turer, utrustning.
export { basPerKategori, inteMed, packvikter, radvikt, startvikter, vikterSaknas, viktMedLuckor } from './logik/vikt'
export type { Deltagare, Kategorivikt, Matbord, Packrad, Startvikt, Typ } from './logik/vikt'
// Används av konto (Inställningar).
export { useVantandeBockar } from './hookar/useBockar'
export { AlltidMedLista } from './komponenter/AlltidMedLista'
// Används av utrustning (Mitt förråd).
export { useTillPacklistan } from './hookar/useTillPacklistan'
export { Packplanfot, Packplanrader } from './komponenter/Packplan'
export { hamtaTurfraga, sparaKopplingar, useSakernasTurer } from './hookar/kopplingar'
export type { Turfraga } from './logik/sakensTurer'
export { UppdateraTurer } from './komponenter/UppdateraTurer'
export { borttagenText, liggerI, skiljerText, turerAttUppdatera } from './logik/sakensTurer'
export type { SakITur } from './logik/sakensTurer'
// Används av appens ram.
export { useBockarIBakgrunden } from './hookar/useBockar'
// Används av turer.
export { useAlltidMed, useAlltidMedITur } from './hookar/useAlltidMed'
export { granstext, overGrans } from './logik/viktgrans'
export { medPrivatVikt, privataVikter } from './logik/alltidMed'
export type { PrivatVikt } from './logik/alltidMed'
// Används av utrustning.
export { MAX_VIKT_G, tolkaVikt, visaTolkning } from './logik/viktfalt'
