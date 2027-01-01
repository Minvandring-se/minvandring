// Grupperna inuti förrådets kategorikort. Plaggtyper i Mitt förråd: kläderna grupperade efter vad de är (jackor, byxor, underställ), inte efter
// underkategori, så att en regnjacka och regnbyxor hamnar i var sin grupp. Rena funktioner utan databas.
import { underkategorierFor } from './forrad'
import type { Forradssak } from '@/lib/typer'

/** Plaggtyperna, i den ordning grupperna visas. Övriga kläder står alltid sist. */
export const PLAGGTYPER = [
  { nyckel: 'jackor', etikett: 'Jackor' },
  { nyckel: 'byxor', etikett: 'Byxor' },
  { nyckel: 'trojor', etikett: 'Tröjor' },
  { nyckel: 'understall', etikett: 'Underställ' },
  { nyckel: 'underklader', etikett: 'Kalsonger' },
  { nyckel: 'trosor', etikett: 'Trosor' },
  { nyckel: 'bh', etikett: 'Bh och sport-bh' },
  { nyckel: 'strumpor', etikett: 'Strumpor' },
  { nyckel: 'huvudbonad', etikett: 'Mössor' },
  { nyckel: 'keps', etikett: 'Kepsar och hattar' },
  { nyckel: 'buff', etikett: 'Buffar och halsvärmare' },
  { nyckel: 'pannband', etikett: 'Pannband' },
  { nyckel: 'handskar', etikett: 'Handskar och vantar' },
] as const

export type Plaggtyp = (typeof PLAGGTYPER)[number]['nyckel']

export const OVRIGA = { nyckel: 'ovriga', etikett: 'Övriga kläder' } as const

/** Katalogens plagg (egenskapen plagg) och vilken plaggtyp det hör till. */
const FRAN_PLAGG: Record<string, Plaggtyp> = {
  jacka: 'jackor',
  poncho: 'jackor',
  vast: 'jackor',
  anorak: 'jackor',
  byxor: 'byxor',
  zipoff: 'byxor',
  shorts: 'byxor',
  kjol: 'byxor',
  overall: 'byxor',
  troja: 'trojor',
  langarmad: 'trojor',
  kortarmad: 'trojor',
  tshirt: 'trojor',
  skjorta: 'trojor',
}

/** Underkategorier som i sig säger vilket plagg det är. Underställ går före katalogens plagg, så att långkalsonger blir underställ. */
const FRAN_UNDERKATEGORI: Record<string, Plaggtyp> = {
  understall: 'understall',
  isolering: 'jackor',
  byxor: 'byxor',
  trojor: 'trojor',
  underklader: 'underklader',
  trosor: 'trosor',
  bh: 'bh',
  strumpor: 'strumpor',
  huvudbonad: 'huvudbonad',
  keps: 'keps',
  buff: 'buff',
  pannband: 'pannband',
  handskar: 'handskar',
}

/**
 * Plaggtypen för en sak bland kläderna: underställ först, sedan katalogens plagg (en regnjacka blir en jacka och
 * regnbyxor blir byxor), sedan underkategorin när den säger vad det är. null när det inte går att avgöra.
 */
export function plaggtyp(sak: Pick<Forradssak, 'underkategori' | 'produkter'>): Plaggtyp | null {
  if (sak.underkategori === 'understall') return 'understall'
  const plagg = sak.produkter?.egenskaper?.plagg
  if (typeof plagg === 'string' && FRAN_PLAGG[plagg]) return FRAN_PLAGG[plagg]
  return (sak.underkategori && FRAN_UNDERKATEGORI[sak.underkategori]) || null
}

export interface Plagggrupp<T> {
  nyckel: string
  etikett: string
  saker: T[]
}

/**
 * Kläderna grupperade efter plaggtyp, i PLAGGTYPER:s ordning och med Övriga kläder sist. Sakernas ordning inom en
 * grupp är densamma som i listan man ger in, så att vald sortering gäller inom varje grupp. Bara grupper med saker.
 */
export function grupperaKlader<T extends Pick<Forradssak, 'underkategori' | 'produkter'>>(saker: readonly T[]): Plagggrupp<T>[] {
  const grupper = [...PLAGGTYPER, OVRIGA].map((t) => ({ nyckel: t.nyckel as string, etikett: t.etikett as string, saker: [] as T[] }))
  for (const sak of saker) {
    const typ = plaggtyp(sak) ?? OVRIGA.nyckel
    grupper.find((g) => g.nyckel === typ)?.saker.push(sak)
  }
  return grupper.filter((g) => g.saker.length > 0)
}

/**
 * Sakerna i en kategori grupperade för listan. Kläderna efter plaggtyp, övriga kategorier efter underkategori i
 * katalogens ordning, med saker utan underkategori sist under Övrigt. Sakernas ordning inom en grupp behålls, och
 * bara grupper med saker kommer med.
 */
export function grupperaKategori<T extends Pick<Forradssak, 'underkategori' | 'produkter'>>(kategori: string, saker: readonly T[]): Plagggrupp<T>[] {
  if (kategori === 'klader') return grupperaKlader(saker)
  const under = underkategorierFor(kategori)
  const grupper = [...under.map((u) => ({ nyckel: u.nyckel as string, etikett: u.etikett })), { nyckel: 'ovrigt', etikett: 'Övrigt' }].map((g) => ({ ...g, saker: [] as T[] }))
  for (const sak of saker) {
    const nyckel = under.some((u) => u.nyckel === sak.underkategori) ? (sak.underkategori as string) : 'ovrigt'
    grupper.find((g) => g.nyckel === nyckel)?.saker.push(sak)
  }
  return grupper.filter((g) => g.saker.length > 0)
}
