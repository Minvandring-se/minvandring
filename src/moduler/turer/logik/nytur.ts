// Ny tur och turens datum: det man fyller i om när turen är. Allt annat ställs in i turen efteråt.
import { dagarMellan } from '@/lib/datum'

export const MAX_TURNAMN = 80
/** Samma gräns som turer.dagar i databasen. */
export const MAX_DAGAR = 30
/** Samma gräns som turer.reservdagar i databasen. */
export const MAX_RESERVDAGAR = 10

/** När: avresa och hemkomst (ÅÅÅÅ-MM-DD eller tomma) och antalet vandringsdagar som text. Allt är frivilligt. */
export interface Nar {
  avresa: string
  hemkomst: string
  dagar: string
}

/** Turens datum och vandringsdagar som fälten i formuläret. */
export const narFranTur = (tur: { avresa: string | null; hemkomst: string | null; dagar: number | null }): Nar => ({
  avresa: tur.avresa ?? '',
  hemkomst: tur.hemkomst ?? '',
  dagar: tur.dagar === null ? '' : String(tur.dagar),
})

/** Det som sparas i turer. dagar saknas när varken antalet eller båda datumen finns. */
export interface NarRad {
  avresa: string | null
  hemkomst: string | null
  dagar?: number
}

export type Narfel = { falt: 'datum' | 'dagar' | 'reservdagar'; fel: string }

export type NarTolkning = ({ ok: true } & NarRad) | ({ ok: false } & Narfel)

/** Resans längd i dagar när båda datumen finns och hemkomsten inte är före avresan, annars null. */
export const resansDagar = (avresa: string | null | undefined, hemkomst: string | null | undefined) => dagarMellan(avresa, hemkomst)

/**
 * Fälten när ett datum ändras. Vandringsdagarna fylls i med resans dagar och följer med datumen, om man inte har skrivit
 * ett eget antal (egnaDagar).
 */
export function medDatum(nar: Nar, datum: Partial<Pick<Nar, 'avresa' | 'hemkomst'>>, egnaDagar: boolean): Nar {
  const ny = { ...nar, ...datum }
  if (egnaDagar) return ny
  const resa = resansDagar(ny.avresa, ny.hemkomst)
  return { ...ny, dagar: resa !== null && resa <= MAX_DAGAR ? String(resa) : '' }
}

/**
 * Kontrollerar datumen och vandringsdagarna, som kan stå samtidigt: en resa på 5 dagar kan ha 3 vandringsdagar.
 * Vandringsdagarna får inte vara fler än resans dagar. Är antalet tomt och båda datumen ifyllda blir det lika många
 * vandringsdagar som resans dagar.
 */
export function tolkaNar({ avresa, hemkomst, dagar: text }: Nar): NarTolkning {
  const fran = avresa || null
  const till = hemkomst || null
  const resa = fran && till ? dagarMellan(fran, till) : null
  if (fran && till && resa === null) return { ok: false, falt: 'datum', fel: 'Hemkomsten kan inte vara före avresan.' }
  if (resa !== null && resa > MAX_DAGAR) return { ok: false, falt: 'datum', fel: `En tur kan vara högst ${MAX_DAGAR} dagar.` }
  const d = text.trim()
  if (!d) return { ok: true, avresa: fran, hemkomst: till, ...(resa !== null && { dagar: resa }) }
  const dagar = /^\d+$/.test(d) ? Number(d) : NaN
  if (!(dagar >= 1 && dagar <= MAX_DAGAR)) return { ok: false, falt: 'dagar', fel: `Ange 1 till ${MAX_DAGAR} vandringsdagar.` }
  if (resa !== null && dagar > resa)
    return { ok: false, falt: 'dagar', fel: `Vandringsdagarna kan inte vara fler än resans ${resa === 1 ? '1 dag' : `${resa} dagar`}.` }
  return { ok: true, avresa: fran, hemkomst: till, dagar }
}

/** Raden som skapas i turer. Reservdagarna skickas alltid med, eftersom databasens standard är 1. */
export interface NyTurRad extends NarRad {
  namn: string
  reservdagar: number
}

export type NyTurTolkning = { ok: true; rad: NyTurRad } | { ok: false; falt: 'namn' | Narfel['falt']; fel: string }

/** Kontrollerar namnet, När (tolkaNar) och reservdagarna. Ett tomt fält är 0 reservdagar. */
export function tolkaNyTur(namn: string, nar: Nar, reservdagar = '0'): NyTurTolkning {
  const t = namn.trim()
  if (!t) return { ok: false, falt: 'namn', fel: 'Skriv vad turen heter.' }
  if (t.length > MAX_TURNAMN) return { ok: false, falt: 'namn', fel: `Namnet får vara högst ${MAX_TURNAMN} tecken.` }
  const tolkad = tolkaNar(nar)
  if (!tolkad.ok) return { ok: false, falt: tolkad.falt, fel: tolkad.fel }
  const r = reservdagar.trim() || '0'
  const reserv = /^\d+$/.test(r) ? Number(r) : NaN
  if (!(reserv <= MAX_RESERVDAGAR)) return { ok: false, falt: 'reservdagar', fel: `Ange 0 till ${MAX_RESERVDAGAR} reservdagar.` }
  const { ok: _ok, ...rad } = tolkad
  return { ok: true, rad: { namn: t, ...rad, reservdagar: reserv } }
}
