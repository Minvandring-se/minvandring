// Valen ovanför träffarna i katalogsöket: sort, märke och hur stor ryggsäcken är. De räknas ur träffarna, så att inget
// val ger en tom lista.
import { underkategoriFor, kategoriForUnder } from './forrad'
import { markenMedAntal, type Marke, type Modell } from './produktsok'
import type { Valchip } from '@/components/ui/valchips'

/** Valen står först när listan är så lång att den är jobbig att läsa igenom. */
export const MANGA_TRAFFAR = 6

export const VOLYMER = [
  { nyckel: 'liten', namn: 'Under 30 liter', fran: 0, till: 30 },
  { nyckel: 'mellan', namn: '30 till 49 liter', fran: 30, till: 50 },
  { nyckel: 'stor', namn: '50 till 64 liter', fran: 50, till: 65 },
  { nyckel: 'storst', namn: '65 liter eller mer', fran: 65, till: Infinity },
] as const

export interface Traffval {
  sort: string
  marke: string
  volym: string
}
export const INGA_VAL: Traffval = { sort: '', marke: '', volym: '' }

const sortFor = (m: Modell) => m.varianter[0].underkategori
const arRyggsack = (m: Modell) => sortFor(m) === 'ryggsack' || sortFor(m) === 'dagsryggsack'

function harVolym(m: Modell, nyckel: string): boolean {
  const grupp = VOLYMER.find((v) => v.nyckel === nyckel)
  return !!grupp && m.varianter.some((v) => {
    const l = v.egenskaper?.volym_l
    return typeof l === 'number' && l >= grupp.fran && l < grupp.till
  })
}

/** Sorterna bland träffarna, vanligast först. */
function sorterna(modeller: readonly Modell[]): Valchip[] {
  const antal = new Map<string, number>()
  for (const m of modeller) antal.set(sortFor(m), (antal.get(sortFor(m)) ?? 0) + 1)
  return [...antal].sort((a, b) => b[1] - a[1]).map(([nyckel, n]) => {
    const kategori = kategoriForUnder(nyckel)
    return { nyckel, namn: `${(kategori && underkategoriFor(kategori.nyckel, nyckel)?.etikett) ?? nyckel} (${n})` }
  })
}

/**
 * Träffarna efter valen, och det som går att välja. Ett val som inte finns bland träffarna räknas inte, till exempel
 * märket Osprey när man har bytt från ryggsäck till tält. Val med bara ett alternativ är tomma.
 */
export function valjBlandTraffar(modeller: readonly Modell[], val: Traffval): { modeller: Modell[]; val: Traffval; sorter: Valchip[]; marken: Marke[]; volymer: { nyckel: string; namn: string }[] } {
  const sort = modeller.some((m) => sortFor(m) === val.sort) ? val.sort : ''
  const avSorten = modeller.filter((m) => !sort || sortFor(m) === sort)
  const marke = avSorten.some((m) => m.marke === val.marke) ? val.marke : ''
  const avMarket = avSorten.filter((m) => !marke || m.marke === marke)
  const volymer = avSorten.length > 0 && avSorten.every(arRyggsack) ? VOLYMER.filter((v) => avMarket.some((m) => harVolym(m, v.nyckel))).map(({ nyckel, namn }) => ({ nyckel, namn })) : []
  const volym = volymer.some((v) => v.nyckel === val.volym) ? val.volym : ''
  const sorter = sorterna(modeller)
  const marken = markenMedAntal(avSorten.filter((m) => !volym || harVolym(m, volym)))
  return {
    modeller: avMarket.filter((m) => !volym || harVolym(m, volym)),
    val: { sort, marke, volym },
    sorter: sorter.length > 1 ? sorter : [],
    marken: marken.length > 1 || marke ? marken : [],
    volymer: volymer.length > 1 || volym ? volymer : [],
  }
}
