// Maten på turens översikt: en dag i taget med vad det blir till varje måltid. Rena funktioner utan databas.
import { HUVUDMALTIDER, type Matdag, type Matdata } from './mat'
import { kortnamn, saknarMat } from './matsedel'
import type { Maltid, Matatare, Matprodukt } from '@/lib/typer'

export interface Oversiktsmaltid {
  maltid: Maltid
  /** "Kyckling tikka masala", med "+ 1 till" när måltiden har fler rätter. null när måltiden är tom. */
  text: string | null
  /** Hur många som saknar mat i en måltid där andra har det. */
  saknar: number
}

export interface Oversiktsdag {
  dag: Matdag
  maltider: Oversiktsmaltid[]
}

/** Dagarna i Maten på översikten, med frukost, lunch och middag. En reservdag står bara med när den har mat. */
export function matIOversikten(data: Matdata & { pasar: ReadonlyMap<string, Matprodukt>; atare: readonly Matatare[] }, dagar: readonly Matdag[], personer: readonly string[]): Oversiktsdag[] {
  const ratter = new Map(data.ratter.map((r) => [r.id, r]))
  return dagar.flatMap((dag) => {
    const dagens = data.maltider.filter((m) => m.dag === dag.dag && ratter.has(m.ratt_id))
    if (dag.reserv && dagens.length === 0) return []
    const maltider = HUVUDMALTIDER.map((maltid): Oversiktsmaltid => {
      const rader = dagens.filter((m) => m.maltid === maltid)
      const olika = [...new Set(rader.map((m) => m.ratt_id))].map((id) => ratter.get(id)!)
      return {
        maltid,
        text: olika.length === 0 ? null : `${kortnamn(olika[0], data.pasar)}${olika.length > 1 ? ` + ${olika.length - 1} till` : ''}`,
        saknar: olika.length === 0 ? 0 : saknarMat(maltid, rader, data.atare, personer).length,
      }
    })
    return [{ dag, maltider }]
  })
}

/** Måltiden är klar när den har mat till alla, som i räkningen av planerade måltider. */
export const arKlar = (m: Oversiktsmaltid) => m.text !== null && m.saknar === 0

/** Dagen för skärmläsare och hovring: "Dag 2. Frukost: Havregröt. Lunch: saknas. Middag: Gryta, 1 saknar mat." */
export function dagtext({ dag, maltider }: Oversiktsdag, etikett: (m: Maltid) => string): string {
  return `${[dag.namn, ...maltider.map((m) => `${etikett(m.maltid)}: ${m.text ?? 'saknas'}${m.saknar > 0 ? `, ${m.saknar} saknar mat` : ''}`)].join('. ')}.`
}
