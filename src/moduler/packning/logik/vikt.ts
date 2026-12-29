// Viktberäkningar för packlistan och maten. Rena funktioner utan databas, så att de går att testa.
// Logiken kommer från kalkylarket "Äventyrsresor vandring sommar – Pro".

import { uppraknade } from '@/lib/texter'
import { formateraVikt } from '@/lib/viktformat'
import type { Deltagare, Typ } from '@/lib/typer'

// Typerna ligger i typer.ts, eftersom raderna där och maten använder dem.
export type { Deltagare, Typ }

export interface Packrad {
  antal: number
  viktG: number | null
  typ: Typ
  med: boolean
  /** Deltagaren som bär saken. Ignoreras när alla = true. */
  barsAv: string | null
  /** Varje person har en egen (t.ex. sovsäck). Gäller inte hundar. */
  alla: boolean
  /** Bara när alla = true: vikten på var och ens egen modell, per deltagare. Saknas den gäller radens vikt. */
  egenVikt?: ReadonlyMap<string, number | null>
  /** De som inte behöver raden, när alla annars har var sin. */
  behovsInteFor?: ReadonlySet<string>
  /** Kategorin i förrådet, till exempel talt eller kok. Behövs bara för vikten per kategori. */
  kategori?: string
}

export interface Vikter {
  /** Utrustning i ryggsäcken (gram). */
  bas: number
  /** Förbrukningsvaror från packlistan (gram). Mat och bränsle räknas separat. */
  forbrukas: number
  /** Bärs på kroppen och ingår inte i ryggsäcken (gram). */
  kropp: number
  /**
   * Rader i ryggsäcken (utrustning och förbrukning) som saknar vikt, så att summan är för låg. En rad med 0 g har en
   * vikt och räknas inte.
   */
  saknas: number
}

/**
 * Radens vikt per bärare i gram. Saknas antal räknas det som 1, saknas vikt som 0. På en rad som alla ska ha gäller
 * deltagarens egen vikt när den finns.
 */
export function radvikt(rad: Packrad, deltagareId?: string): number {
  if (!rad.med) return 0
  const antal = Number.isFinite(rad.antal) ? rad.antal : 1
  const egen = rad.alla && deltagareId ? rad.egenVikt?.get(deltagareId) : null
  return antal * (egen ?? rad.viktG ?? 0)
}

/** Saknar raden vikt för den här bäraren? Gäller bara en tom vikt, inte 0 g. */
export function saknarVikt(rad: Packrad, deltagareId?: string): boolean {
  if (!rad.med) return false
  const egen = rad.alla && deltagareId ? rad.egenVikt?.get(deltagareId) : null
  return (egen ?? rad.viktG) === null
}

/** Bär deltagaren den här raden? */
export function barRaden(rad: Packrad, d: Deltagare): boolean {
  if (!rad.med) return false
  if (rad.alla) return d.typ === 'person' && !rad.behovsInteFor?.has(d.id)
  return rad.barsAv === d.id
}

/** Vikten från packlistan per deltagare, uppdelad på ryggsäck, förbrukning och kropp. */
export function packvikter(rader: Packrad[], deltagare: Deltagare[]): Map<string, Vikter> {
  const ut = new Map<string, Vikter>()
  for (const d of deltagare) {
    const v: Vikter = { bas: 0, forbrukas: 0, kropp: 0, saknas: 0 }
    for (const rad of rader) {
      if (!barRaden(rad, d)) continue
      if (rad.typ !== 'kropp' && saknarVikt(rad, d.id)) v.saknas++
      const g = radvikt(rad, d.id)
      if (rad.typ === 'ryggsack') v.bas += g
      else if (rad.typ === 'forbrukas') v.forbrukas += g
      else v.kropp += g
    }
    ut.set(d.id, v)
  }
  return ut
}

export interface Startvikt extends Vikter {
  /** Maten deltagaren bär vid start (gram), också hens del av det som ingen bär än. */
  mat: number
  /** Hens del av maten som ingen bär än (gram). Ingår i mat. */
  matAndel: number
  /** Rader i matplanen utan vikt. Ingår i saknas. */
  matSaknas: number
  /** Det som bärs i ryggsäcken vid start: basvikt, förbrukning och mat (gram). Det man har på sig räknas inte. */
  start: number
}

/** Maten en deltagare bär, från matplanen (matviktPerDeltagare i mat). */
export interface Matbord {
  gram: number
  andel: number
  saknas: number
}

/** Startvikten per deltagare: packlistans vikter plus maten. Mat utan vikt räknas som saknad, aldrig som noll. */
export function startvikter(rader: Packrad[], deltagare: Deltagare[], mat: ReadonlyMap<string, Matbord>): Map<string, Startvikt> {
  const pack = packvikter(rader, deltagare)
  const ut = new Map<string, Startvikt>()
  for (const d of deltagare) {
    const v = pack.get(d.id)!
    const m = mat.get(d.id) ?? { gram: 0, andel: 0, saknas: 0 }
    ut.set(d.id, { ...v, saknas: v.saknas + m.saknas, mat: m.gram, matAndel: m.andel, matSaknas: m.saknas, start: v.bas + v.forbrukas + m.gram })
  }
  return ut
}


export interface Kategorivikt {
  kategori: string
  /** Gram. */
  vikt: number
}

/**
 * Basvikten per kategori för en deltagare, tyngst först. Bara det som bärs i ryggsäcken räknas, alltså inte
 * förbrukning eller det man har på sig. Kategorier som väger 0 g tas inte med.
 */
export function basPerKategori(rader: readonly Packrad[], d: Deltagare): Kategorivikt[] {
  const summa = new Map<string, number>()
  for (const rad of rader) {
    if (rad.typ !== 'ryggsack' || !barRaden(rad, d)) continue
    const k = rad.kategori ?? 'ovrigt'
    summa.set(k, (summa.get(k) ?? 0) + radvikt(rad, d.id))
  }
  return [...summa]
    .filter(([, vikt]) => vikt > 0)
    .map(([kategori, vikt]) => ({ kategori, vikt }))
    .sort((a, b) => b.vikt - a.vikt || a.kategori.localeCompare(b.kategori, 'sv'))
}

/**
 * Det tyngsta i deltagarens ryggsäck: utrustning och förbrukning, vikt gånger antal, tyngst först. Det man har på sig och
 * rader utan vikt tas inte med. Svaret har radernas platser i listan, så att den som anropar hittar sina egna rader.
 */
export function tyngst(rader: readonly Packrad[], d: Deltagare, antal: number): { plats: number; vikt: number }[] {
  return rader
    .map((rad, plats) => ({ plats, vikt: rad.typ !== 'kropp' && barRaden(rad, d) ? radvikt(rad, d.id) : 0 }))
    .filter((r) => r.vikt > 0)
    .sort((a, b) => b.vikt - a.vikt || a.plats - b.plats)
    .slice(0, antal)
}

/**
 * En vikt som den visas när vikter kan saknas: "2,6 kg", eller "minst 2,6 kg · 3 vikter saknas" när rader saknar
 * vikt, så att en för låg summa inte läses som hela vikten.
 */
export function viktMedLuckor(gram: number, saknas: number, formatera: (g: number) => string): string {
  if (saknas <= 0) return formatera(gram)
  return `minst ${formatera(gram)} · ${vikterSaknas(saknas)}`
}

/**
 * Det som inte räknas i någons startvikt: "Inte med: vatten, matens förpackning och 5 kg utrustning som ingen bär."
 * utanBarare är de gemensamma raderna som ingen tar med än.
 */
export function inteMed(harMat: boolean, utanBarare: readonly { antal: number; vikt_g: number | null }[]): string {
  const gram = utanBarare.reduce((s, r) => s + r.antal * (r.vikt_g ?? 0), 0)
  const luckor = utanBarare.some((r) => r.vikt_g === null)
  const delar = ['vatten']
  if (harMat) delar.push('matens förpackning')
  if (gram > 0) delar.push(`${luckor ? 'minst ' : ''}${formateraVikt(gram)} utrustning som ingen bär`)
  else if (luckor) delar.push('utrustning som ingen bär')
  return `Inte med: ${uppraknade(delar)}.`
}

/** "1 vikt saknas" eller "3 vikter saknas". */
export function vikterSaknas(antal: number): string {
  return antal === 1 ? '1 vikt saknas' : `${antal} vikter saknas`
}
