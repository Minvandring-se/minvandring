/**
 * Filtret och sorteringen för Livsmedel och Butiksvaror i Matkatalogen: grupper eller kategorier (flera), det som är bra
 * för packningen, märke, bara favoriter och ordningen. Kostvalen och allergenerna ligger i Katalogfiltret, som förut.
 * Allt står i adressen. Rena funktioner utan databas.
 */
import { passarFilter, type Kostfilter } from './kost'
import type { Naringskort } from './matkatalog'

/** Mycket energi: minst så här många kcal per 100 g. Ungefär 110 kcal per uns, som torkad mat brukar ligga på. */
export const MYCKET_ENERGI_KCAL = 400
/** Mycket protein: minst så här många gram protein per 100 g. */
export const MYCKET_PROTEIN_G = 15
/** Torrt: högst så här många gram vatten per 100 g. Torkad frukt, gryn och nötter ligger under. */
export const TORRT_VATTEN_G = 15

export const BRA = [
  { nyckel: 'energi', etikett: 'Mycket energi', hjalp: `Minst ${MYCKET_ENERGI_KCAL} kcal per 100 g` },
  { nyckel: 'protein', etikett: 'Mycket protein', hjalp: `Minst ${MYCKET_PROTEIN_G} g protein per 100 g` },
  { nyckel: 'torrt', etikett: 'Torrt', hjalp: `Högst ${TORRT_VATTEN_G} g vatten per 100 g` },
] as const
export type Bra = (typeof BRA)[number]['nyckel']

export const ORDNINGAR = [
  { nyckel: 'namn', etikett: 'Namn' },
  { nyckel: 'energi', etikett: 'Mest energi per 100 g' },
  { nyckel: 'protein', etikett: 'Mest protein per 100 g' },
] as const
export type Ordning = (typeof ORDNINGAR)[number]['nyckel']

export interface Naringsfilter {
  /** Varornas kategorier eller livsmedlens huvudgrupper. Tom betyder alla. */
  grupper: string[]
  bra: Bra[]
  favoriter: boolean
  /** Bara för butiksvaror. */
  marke: string
  ordning: Ordning
}

export const TOMT_NARINGSFILTER: Naringsfilter = { grupper: [], bra: [], favoriter: false, marke: '', ordning: 'namn' }

const MAX_GRUPPER = 20
const lista = (text: string | null) => (text ? text.split(',').filter(Boolean) : [])

/** Läser filtret ur adressen. Okända grupper och val hoppas över, så att en gammal länk inte ger fel. */
export function naringsfilterFranAdress(p: URLSearchParams, giltigaGrupper: readonly string[]): Naringsfilter {
  const grupper = new Set(lista(p.get('grupp')))
  const bra = new Set(lista(p.get('bra')))
  const ordning = p.get('ordning') ?? ''
  return {
    // I samma ordning som rutorna, så att adressen blir densamma oavsett i vilken ordning man trycker.
    grupper: giltigaGrupper.filter((g) => grupper.has(g)).slice(0, MAX_GRUPPER),
    bra: BRA.map((b) => b.nyckel).filter((b) => bra.has(b)),
    favoriter: p.get('favoriter') === '1',
    marke: (p.get('marke') ?? '').trim().slice(0, 80),
    ordning: ORDNINGAR.some((o) => o.nyckel === ordning) ? (ordning as Ordning) : 'namn',
  }
}

/** Skriver filtret i adressen. Andra delar av adressen följer med. Tomt och förval skrivs inte. */
export function naringsfilterTillAdress(f: Naringsfilter, forut: URLSearchParams): URLSearchParams {
  const p = new URLSearchParams(forut)
  const satt = (nyckel: string, varde: string) => (varde ? p.set(nyckel, varde) : p.delete(nyckel))
  satt('grupp', f.grupper.join(','))
  satt('bra', f.bra.join(','))
  satt('favoriter', f.favoriter ? '1' : '')
  satt('marke', f.marke.trim())
  satt('ordning', f.ordning === 'namn' ? '' : f.ordning)
  return p
}

/** Lägger till eller tar bort ett värde i en lista, i samma ordning som förut. */
export function vaxla<T>(lista: readonly T[], varde: T): T[] {
  return lista.includes(varde) ? lista.filter((x) => x !== varde) : [...lista, varde]
}

/** Om ett kort är bra för packningen på ett visst sätt. Ett värde som saknas räknas aldrig som bra. */
export function arBra(k: Pick<Naringskort, 'kcal' | 'protein' | 'vatten'>, bra: Bra): boolean {
  if (bra === 'energi') return k.kcal !== null && k.kcal >= MYCKET_ENERGI_KCAL
  if (bra === 'protein') return k.protein !== null && k.protein >= MYCKET_PROTEIN_G
  return k.vatten !== null && k.vatten <= TORRT_VATTEN_G
}

/**
 * Korten som passar filtret: allt det som är bra för packningen (alla valda), kostvalen och allergenerna, märket och bara
 * favoriterna. Grupperna och sökningen görs i databasen när korten hämtas.
 */
export function filtreraNaring(kort: readonly Naringskort[], f: Naringsfilter, kost: Kostfilter, arFavorit: (id: string) => boolean): Naringskort[] {
  const marke = f.marke.toLocaleLowerCase('sv-SE')
  return kort.filter(
    (k) =>
      f.bra.every((b) => arBra(k, b)) &&
      passarFilter(k.kost, kost) &&
      (!marke || (k.marke ?? '').toLocaleLowerCase('sv-SE') === marke) &&
      (!f.favoriter || arFavorit(k.id)),
  )
}

/** Korten i vald ordning. Det som saknar värdet hamnar sist, och lika värden sorteras på namn. */
export function sorteraNaring(kort: readonly Naringskort[], ordning: Ordning): Naringskort[] {
  const namn = (a: Naringskort, b: Naringskort) => `${a.marke ?? ''} ${a.namn}`.localeCompare(`${b.marke ?? ''} ${b.namn}`, 'sv')
  if (ordning === 'namn') return [...kort].sort(namn)
  const varde = (k: Naringskort) => (ordning === 'energi' ? k.kcal : k.protein)
  return [...kort].sort((a, b) => {
    const va = varde(a)
    const vb = varde(b)
    if (va === null || vb === null) return va === null && vb === null ? namn(a, b) : va === null ? 1 : -1
    return vb - va || namn(a, b)
  })
}

/** Hur många filter som är valda, för siffran på Filter-knappen. Ordningen räknas inte. */
export function antalNaringsfilter(f: Naringsfilter, kost: Kostfilter): number {
  return f.grupper.length + f.bra.length + (f.favoriter ? 1 : 0) + (f.marke ? 1 : 0) + kost.val.length + kost.utan.length
}

/** Om något filter är valt, så att listan ska visas även utan sökning. */
export const harNaringsfilter = (f: Naringsfilter, kost: Kostfilter) => antalNaringsfilter(f, kost) > 0
