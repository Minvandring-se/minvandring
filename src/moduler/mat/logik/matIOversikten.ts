// Maten på turens översikt: en rad per dag med vad det blir, och dagarna utan mat ihopslagna. Rena funktioner utan databas.
import { atsAnnanstans, dagssummor, HUVUDMALTIDER, type Matdag, type Matdata } from './mat'
import { kortnamn, saknarMat } from './matsedel'
import type { Maltid, Matatare, Matprodukt } from '@/lib/typer'

export interface Oversiktsmaltid {
  maltid: Maltid
  /** "Kyckling tikka masala", med "+ 1 till" när måltiden har fler rätter. null när måltiden är tom. */
  text: string | null
  /** Hur många som saknar mat i en måltid där andra har det. */
  saknar: number
  /** Måltiden äts hemma eller ute. */
  annanstans: boolean
}

export type Oversiktsrad =
  | { typ: 'dag'; dag: Matdag; maltider: Oversiktsmaltid[]; kcal: number; minst: boolean }
  /** Vandringsdagar i följd utan någon rätt. */
  | { typ: 'tomma'; dagar: Matdag[] }

/**
 * Raderna i Mat per dag. En dag med någon rätt står för sig, och dagar i följd utan rätter blir en rad ("Dag 3 till 8"),
 * så att en lång tur inte fyller översikten med tomma rutor. En reservdag står bara med när den har mat.
 */
export function matIOversikten(data: Matdata & { pasar: ReadonlyMap<string, Matprodukt>; atare: readonly Matatare[] }, dagar: readonly Matdag[], personer: readonly string[]): Oversiktsrad[] {
  const ratter = new Map(data.ratter.map((r) => [r.id, r]))
  const ut: Oversiktsrad[] = []
  for (const s of dagssummor(data, dagar, personer)) {
    const dagens = data.maltider.filter((m) => m.dag === s.dag.dag && ratter.has(m.ratt_id))
    if (dagens.length === 0) {
      if (s.dag.reserv) continue
      const sist = ut.at(-1)
      if (sist?.typ === 'tomma') sist.dagar.push(s.dag)
      else ut.push({ typ: 'tomma', dagar: [s.dag] })
      continue
    }
    const maltider = HUVUDMALTIDER.map((maltid): Oversiktsmaltid => {
      const rader = dagens.filter((m) => m.maltid === maltid)
      const olika = [...new Set(rader.map((m) => m.ratt_id))].map((id) => ratter.get(id)!)
      return {
        maltid,
        text: olika.length === 0 ? null : `${kortnamn(olika[0], data.pasar)}${olika.length > 1 ? ` + ${olika.length - 1} till` : ''}`,
        saknar: saknarMat(maltid, rader, data.atare, personer).length,
        annanstans: olika.length > 0 && olika.every(atsAnnanstans),
      }
    })
    ut.push({ typ: 'dag', dag: s.dag, maltider, kcal: s.naring.kcal, minst: s.naring.ofullstandig || (!s.dag.reserv && s.saknas.length > 0) })
  }
  return ut
}

/** "Dag 3", "Dag 3 och 4" eller "Dag 3 till 8". */
export function dagspann(dagar: readonly Matdag[]): string {
  const [forsta, ...resten] = dagar
  if (resten.length === 0) return forsta.namn
  return `${forsta.namn} ${resten.length === 1 ? 'och' : 'till'} ${resten.at(-1)!.dag}`
}
