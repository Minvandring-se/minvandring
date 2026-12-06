// Ny tur och turens datum: det man fyller i om när turen är. Allt annat ställs in i turen efteråt.
import { dagarMellan } from '@/lib/datum'

export const MAX_TURNAMN = 80
/** Samma gräns som turer.dagar i databasen. */
export const MAX_DAGAR = 30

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

export type Narfel = { falt: 'datum' | 'dagar'; fel: string }

export type NarTolkning = ({ ok: true } & NarRad) | ({ ok: false } & Narfel)

/** Resans längd i dagar när båda datumen finns och hemkomsten inte är före avresan, annars null. */
export const resansDagar = (avresa: string | null | undefined, hemkomst: string | null | undefined) => dagarMellan(avresa, hemkomst)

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

/** Raden som skapas i turer. Utan dagar gäller databasens standard. */
export interface NyTurRad extends NarRad {
  namn: string
}

export type NyTurTolkning = { ok: true; rad: NyTurRad } | { ok: false; falt: 'namn' | 'datum' | 'dagar'; fel: string }

/** Kontrollerar namnet och När (tolkaNar). */
export function tolkaNyTur(namn: string, nar: Nar): NyTurTolkning {
  const t = namn.trim()
  if (!t) return { ok: false, falt: 'namn', fel: 'Skriv vad turen heter.' }
  if (t.length > MAX_TURNAMN) return { ok: false, falt: 'namn', fel: `Namnet får vara högst ${MAX_TURNAMN} tecken.` }
  const tolkad = tolkaNar(nar)
  if (!tolkad.ok) return { ok: false, falt: tolkad.falt, fel: tolkad.fel }
  const { ok: _ok, ...rad } = tolkad
  return { ok: true, rad: { namn: t, ...rad } }
}
