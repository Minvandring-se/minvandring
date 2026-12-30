// Samma mat på fler dagar: en dags måltider kopieras till tomma måltider på andra dagar. Rena funktioner utan databas.
import { atsAnnanstans, bararval, barkolumner, maltidsord, MALTIDER, type Matdag } from './mat'
import type { Maltid, Maltidsrad, Matatare, Ratt } from '@/lib/typer'
import { uppraknade } from '@/lib/texter'

export interface Kopierad {
  id: string
  dag: number
  maltid: Maltid
  ratt_id: string
  sortering: number
  bars_av: string | null
  alla_delar: boolean
  /** De som äter raden. Tom: alla. */
  atare: string[]
}

type Underlag = { maltider: readonly Maltidsrad[]; atare: readonly Matatare[]; ratter: ReadonlyMap<string, Ratt> }

/** Dagens rader som går att kopiera. En måltid som äts hemma eller ute hör bara till sin egen dag. */
function rader(dag: number, u: Underlag): Maltidsrad[] {
  return u.maltider.filter((m) => m.dag === dag && u.ratter.has(m.ratt_id) && !atsAnnanstans(u.ratter.get(m.ratt_id)))
}

/** Måltiderna på dagen till som är tomma och som dagen fran har mat i. Det är de som fylls i. */
export function fyllsI(fran: number, till: number, u: Underlag): Maltid[] {
  const har = new Set(rader(fran, u).map((m) => m.maltid))
  const upptagna = new Set(u.maltider.filter((m) => m.dag === till && u.ratter.has(m.ratt_id)).map((m) => m.maltid))
  return MALTIDER.map((m) => m.nyckel).filter((m) => har.has(m) && !upptagna.has(m))
}

/** De andra dagarna som får något när dagen kopieras. */
export function kanFa(fran: number, dagar: readonly Matdag[], u: Underlag): Matdag[] {
  return dagar.filter((d) => d.dag !== fran && fyllsI(fran, d.dag, u).length > 0)
}

/** Raderna som läggs till: samma rätter, bärare och ätare, bara i de måltider som är tomma. */
export function kopieradDag(fran: number, till: readonly number[], u: Underlag, nyttId: () => string): Kopierad[] {
  return till.flatMap((dag) => {
    const tomma = new Set(fyllsI(fran, dag, u))
    return rader(fran, u)
      .filter((m) => tomma.has(m.maltid))
      .map((m) => ({
        id: nyttId(),
        dag,
        maltid: m.maltid,
        ratt_id: m.ratt_id,
        sortering: m.sortering,
        ...barkolumner(bararval(m)),
        atare: u.atare.filter((a) => a.maltid_id === m.id).map((a) => a.deltagare_id),
      }))
  })
}

/** "Får frukost och lunch", för en dag i valet. */
export function farText(maltider: readonly Maltid[]): string {
  return `Får ${uppraknade(maltider.map(maltidsord))}`
}
