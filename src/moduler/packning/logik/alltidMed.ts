// Alltid med: egna saker som följer med på varje tur (mediciner, glasögon). Bara ägaren ser dem, och de kopieras
// aldrig till packlistan. Andra i turen ser bara summan av vikten. Rena funktioner utan databas.
import type { Startvikt } from './vikt'

export const ALLTID_MED_TYPER = [
  { nyckel: 'medicin', namn: 'Medicin' },
  { nyckel: 'ovrigt', namn: 'Övrigt' },
] as const

export type AlltidMedTyp = (typeof ALLTID_MED_TYPER)[number]['nyckel']

export interface AlltidMedSak {
  id: string
  namn: string
  typ: AlltidMedTyp
  /** Gram, eller null när vikten saknas. */
  vikt_g: number | null
}

/** Högst så många saker per person, som i databasen (skydda_alltid_med). */
export const ALLTID_MED_MAX = 50
export const ALLTID_MED_NAMN_MAX = 60
export const ALLTID_MED_TEXT = 'Bara du ser dem, även i delade turer.'

export function typnamn(typ: AlltidMedTyp): string {
  return ALLTID_MED_TYPER.find((t) => t.nyckel === typ)?.namn ?? 'Övrigt'
}

/** Typen och vikten under namnet: "Medicin, 40 g" eller "Övrigt, ingen vikt". */
export function sakText(sak: Pick<AlltidMedSak, 'typ' | 'vikt_g'>, formatera: (g: number) => string): string {
  return `${typnamn(sak.typ)}, ${sak.vikt_g === null ? 'ingen vikt' : formatera(sak.vikt_g)}`
}

/** Namnet som det sparas, eller ett fel att visa. */
export function tolkaAlltidMedNamn(text: string): { ok: true; namn: string } | { ok: false; fel: string } {
  const namn = text.trim()
  if (!namn) return { ok: false, fel: 'Skriv vad det är.' }
  if (namn.length > ALLTID_MED_NAMN_MAX) return { ok: false, fel: `Namnet får vara högst ${ALLTID_MED_NAMN_MAX} tecken.` }
  return { ok: true, namn }
}

/** Den privata vikten för en deltagare: summan i gram och hur många saker som saknar vikt (bara i ens egen vy). */
export interface PrivatVikt {
  gram: number
  saknas: number
}

/**
 * Den privata vikten per deltagare i turen. Ens egna saker räknas som vanliga rader (saker utan vikt räknas som
 * saknade), och för andra finns bara summan från databasen (privat_vikt_i_tur).
 */
export function privataVikter(summor: ReadonlyMap<string, number>, mittId: string | null, egna: readonly AlltidMedSak[] | null): Map<string, PrivatVikt> {
  const ut = new Map<string, PrivatVikt>()
  for (const [id, gram] of summor) if (gram > 0) ut.set(id, { gram, saknas: 0 })
  if (mittId && egna) {
    const gram = egna.reduce((s, x) => s + (x.vikt_g ?? 0), 0)
    const saknas = egna.filter((x) => x.vikt_g === null).length
    if (gram > 0 || saknas > 0) ut.set(mittId, { gram, saknas })
    else ut.delete(mittId)
  }
  return ut
}

/** Startvikten med den privata vikten inräknad i basvikten. */
export function medPrivatVikt(vikt: Startvikt, privat: PrivatVikt | undefined): Startvikt {
  if (!privat) return vikt
  return { ...vikt, bas: vikt.bas + privat.gram, start: vikt.start + privat.gram, saknas: vikt.saknas + privat.saknas }
}
