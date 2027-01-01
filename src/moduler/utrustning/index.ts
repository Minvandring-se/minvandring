// Modulens ingång. Andra moduler och ramen använder bara det som exporteras här (se src/moduler.test.ts).
// Raderna skrivs av scripts/flytta.mjs, med vilka som använder dem.

// Används av jamfor, packning.
export { Kategoriikon } from './komponenter/Kategoriikon'
// Används av packning.
// Används av jamfor.
export { KOLUMNER } from './komponenter/PassarMed'
// Används av konto.
// Används av jamfor.
export { SakPanel } from './komponenter/SakPanel'
// Används av packning.
export { Sortval } from './komponenter/Sortval'
export { ValjSak } from './komponenter/ValjSak'
// Används av det gemensamma, jamfor, mat, packning, start, turer.
export { arKategori, arPar, faltFran, formateraVikt, MAX_NAMN, katalogvikt, forvaldTyp, KATEGORIER, kategoriFor, medKategori, medUnderkategori, tolkaSak, TYPNAMN, TYPVAL, typEfterVal, underkategorierFor, underkategoriFor } from './logik/forrad'
export type { KategoriNyckel, SakVarden, UnderkategoriNyckel } from './logik/forrad'
// Används av packning.
export { useEgnaKok } from './hookar/useEgnaKok'
// Används av packning.
export { anvandsIText, kokssaker } from './logik/egnaKok'
export type { Kok } from './logik/egnaKok'
// Används av packning.
export { matcharSok } from './logik/forradslista'
// Används av packning.
export { granskning } from './logik/granskning'
// Används av packning.
export { listnamn, patrontext, styckvikt, versionstext, versionUtanGas } from './logik/forradsrad'
export { konEtikett, storlekarFor, storlekHjalp, utanKon, viktstorlek } from './logik/kladstorlek'
// Används av jamfor, packning.
export { arKlader, egenskaperFor, visaEgenskaper } from './logik/produktegenskaper'
// Används av jamfor.
export { gArAttSoka, sokfilter } from './logik/katalogsokning'
export { forvalFranProdukt } from './logik/produktsok'
// Används av packning.
export { IngaTraffar } from './komponenter/IngaTraffar'
export { useKatalogsok, type Katalogsvar } from './hookar/useKatalogsok'
export { produktnamn, sakFranProdukt, variantnamn, varianterEfterModellval, varianterText } from './logik/produktsok'
export type { Modell } from './logik/produktsok'
// Används av start.
export { useGrunden } from './hookar/useGrunden'
export { grundAdress, grundlage } from './logik/grunden'
export type { Grunddel } from './logik/grunden'
