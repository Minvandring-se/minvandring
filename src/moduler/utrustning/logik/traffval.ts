// Valen ovanför träffarna i katalogsöket: sort, märke och det som skiljer sakerna i sorten åt, till exempel hur stor
// ryggsäcken är eller hur många tältet rymmer. De räknas ur träffarna, så att inget val ger en tom lista.
import type { Valchip } from '@/components/ui/valchips'
import type { Produkt } from '@/lib/typer'
import { kategoriForUnder, underkategoriFor, type UnderkategoriNyckel } from './forrad'
import { valnamn } from './produktegenskaper'
import { markenMedAntal, type Marke, type Modell } from './produktsok'

/** Valen visas först när listan är så lång att den är jobbig att läsa igenom. */
export const MANGA_TRAFFAR = 6

interface Grupp {
  nyckel: string
  namn: string
  /** Från och med, till men inte med. Ett tal som saknas passar ingen grupp. */
  fran: number
  till: number
}

interface Egenval {
  /** Egenskapen i produkter.egenskaper. */
  egenskap: string
  etikett: string
  /** Texten när inget är valt. */
  alla: string
  sorter: readonly UnderkategoriNyckel[]
  /** Tal delas in i grupper. Utan grupper är valen värdena som finns bland träffarna. */
  grupper?: readonly Grupp[]
}

const ALLT = Infinity
const KON_SORTER = ['understall', 'mellanlager', 'isolering', 'vindklader', 'regnklader', 'byxor', 'trojor', 'strumpor', 'handskar', 'kangor', 'lagerskor'] as const

/** Högst två per sort, så att valen får plats i mobilen tillsammans med märket. */
export const EGENVAL: readonly Egenval[] = [
  {
    egenskap: 'volym_l',
    etikett: 'Hur stor?',
    alla: 'Alla storlekar',
    sorter: ['ryggsack', 'dagsryggsack'],
    grupper: [
      { nyckel: 'liten', namn: 'Under 30 liter', fran: 0, till: 30 },
      { nyckel: 'mellan', namn: '30 till 49 liter', fran: 30, till: 50 },
      { nyckel: 'stor', namn: '50 till 64 liter', fran: 50, till: 65 },
      { nyckel: 'storst', namn: '65 liter eller mer', fran: 65, till: ALLT },
    ],
  },
  {
    egenskap: 'personer',
    etikett: 'Hur många sover?',
    alla: 'Alla storlekar',
    sorter: ['talt'],
    grupper: [
      { nyckel: '1', namn: '1 person', fran: 1, till: 2 },
      { nyckel: '2', namn: '2 personer', fran: 2, till: 3 },
      { nyckel: '3', namn: '3 personer', fran: 3, till: 4 },
      { nyckel: '4', namn: '4 eller fler', fran: 4, till: ALLT },
    ],
  },
  {
    egenskap: 'komfort_temp_c',
    etikett: 'Skön ner till',
    alla: 'Alla temperaturer',
    sorter: ['sovsack', 'quilt'],
    grupper: [
      { nyckel: 'sommar', namn: '5 grader eller mer', fran: 5, till: ALLT },
      { nyckel: 'noll', namn: '0 till 4 grader', fran: 0, till: 5 },
      { nyckel: 'kallt', namn: '−1 till −9 grader', fran: -9, till: 0 },
      { nyckel: 'vinter', namn: '−10 eller kallare', fran: -ALLT, till: -9 },
    ],
  },
  { egenskap: 'fyllning', etikett: 'Fyllning', alla: 'Alla', sorter: ['sovsack', 'quilt', 'isolering'] },
  { egenskap: 'typ', etikett: 'Vilken typ?', alla: 'Alla typer', sorter: ['liggunderlag', 'kudde', 'kastrull', 'kasa', 'bestick', 'filter', 'stavar', 'keps', 'kangor', 'lagerskor', 'handskar'] },
  { egenskap: 'bransle', etikett: 'Bränsle', alla: 'Alla bränslen', sorter: ['komplett_kok', 'brannare'] },
  {
    egenskap: 'bransle_g',
    etikett: 'Hur stor?',
    alla: 'Alla storlekar',
    sorter: ['bransle'],
    grupper: [
      { nyckel: 'liten', namn: 'Liten, runt 100 g', fran: 0, till: 150 },
      { nyckel: 'mellan', namn: 'Mellan, runt 230 g', fran: 150, till: 350 },
      { nyckel: 'stor', namn: 'Stor, runt 450 g', fran: 350, till: ALLT },
    ],
  },
  { egenskap: 'plagg', etikett: 'Vilket plagg?', alla: 'Alla plagg', sorter: ['understall', 'mellanlager', 'vindklader', 'regnklader', 'byxor', 'trojor'] },
  { egenskap: 'kon', etikett: 'För vem?', alla: 'Alla', sorter: KON_SORTER },
]

export interface Traffval {
  sort: string
  marke: string
  /** Valen ur EGENVAL, per egenskap. */
  egna: Readonly<Record<string, string>>
}
export const INGA_VAL: Traffval = { sort: '', marke: '', egna: {} }

export interface Valbart {
  egenskap: string
  etikett: string
  alla: string
  vald: string
  val: { nyckel: string; namn: string }[]
}

const sortFor = (m: Modell) => m.varianter[0].underkategori

/** Passar varianten valet? Det som är för alla passar både herr och dam. */
function passarVal(e: Egenval, p: Produkt, nyckel: string): boolean {
  const varde = p.egenskaper?.[e.egenskap]
  if (e.grupper) {
    const g = e.grupper.find((x) => x.nyckel === nyckel)
    return !!g && typeof varde === 'number' && varde >= g.fran && varde < g.till
  }
  return varde === nyckel || (e.egenskap === 'kon' && varde === 'unisex')
}

/** Det som går att välja för egenskapen bland modellerna. */
function valen(e: Egenval, modeller: readonly Modell[]): { nyckel: string; namn: string }[] {
  const varianter = modeller.flatMap((m) => m.varianter)
  if (e.grupper) return e.grupper.filter((g) => varianter.some((p) => passarVal(e, p, g.nyckel))).map(({ nyckel, namn }) => ({ nyckel, namn }))
  const varden = new Set(varianter.map((p) => p.egenskaper?.[e.egenskap]).filter((v): v is string => typeof v === 'string'))
  if (e.egenskap === 'kon') return (['dam', 'herr'] as const).filter((k) => varden.has(k)).map((k) => ({ nyckel: k, namn: valnamn(k) }))
  // "Annat" sist.
  return [...varden].map((v) => ({ nyckel: v, namn: valnamn(v) })).sort((a, b) => Number(a.nyckel === 'annat') - Number(b.nyckel === 'annat') || a.namn.localeCompare(b.namn, 'sv'))
}

/** Sorterna bland träffarna, vanligast först. */
function sorterna(modeller: readonly Modell[]): Valchip[] {
  const antal = new Map<string, number>()
  for (const m of modeller) antal.set(sortFor(m), (antal.get(sortFor(m)) ?? 0) + 1)
  return [...antal]
    .sort((a, b) => b[1] - a[1])
    .map(([nyckel, n]) => {
      const kategori = kategoriForUnder(nyckel)
      return { nyckel, namn: `${(kategori && underkategoriFor(kategori.nyckel, nyckel)?.etikett) ?? nyckel} (${n})` }
    })
}

/**
 * Träffarna efter valen, och det som går att välja. Ett val som inte finns bland träffarna räknas inte, till exempel
 * märket Osprey när man har bytt från ryggsäck till tält. Val med bara ett alternativ är tomma.
 */
export function valjBlandTraffar(traffar: readonly Modell[], val: Traffval): { modeller: Modell[]; val: Traffval; sorter: Valchip[]; marken: Marke[]; egna: Valbart[] } {
  const sort = traffar.some((m) => sortFor(m) === val.sort) ? val.sort : ''
  const avSorten = traffar.filter((m) => !sort || sortFor(m) === sort)
  const marke = avSorten.some((m) => m.marke === val.marke) ? val.marke : ''
  let modeller = avSorten.filter((m) => !marke || m.marke === marke)
  let utanMarke = avSorten
  const egna: Valbart[] = []
  for (const e of EGENVAL) {
    // Ett val gäller bara när det passar alla träffarna. Har de flera sorter väljer man sort först.
    if (avSorten.length === 0 || !avSorten.every((m) => (e.sorter as readonly string[]).includes(sortFor(m)))) continue
    const alternativ = valen(e, modeller)
    const vald = alternativ.some((a) => a.nyckel === val.egna[e.egenskap]) ? val.egna[e.egenskap] : ''
    if (alternativ.length > 1 || vald) egna.push({ egenskap: e.egenskap, etikett: e.etikett, alla: e.alla, vald, val: alternativ })
    if (!vald) continue
    const passar = (m: Modell) => m.varianter.some((p) => passarVal(e, p, vald))
    modeller = modeller.filter(passar)
    utanMarke = utanMarke.filter(passar)
  }
  const sorter = sorterna(traffar)
  const marken = markenMedAntal(utanMarke)
  return {
    modeller,
    val: { sort, marke, egna: Object.fromEntries(egna.filter((e) => e.vald).map((e) => [e.egenskap, e.vald])) },
    sorter: sorter.length > 1 ? sorter : [],
    marken: marken.length > 1 || marke ? marken : [],
    egna,
  }
}
