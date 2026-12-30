// Den egna gränsen för hur mycket man vill bära: tolkningen av fältet, hur startvikten ligger mot gränsen och vad som
// går att lämna över till någon annan. Rena funktioner utan databas.
import type { PackradRad } from '@/lib/typer'
import { formateraVikt } from '@/lib/viktformat'

/** Samma gränser som checken på deltagare.max_barvikt_kg. */
export const GRANS_MIN_KG = 1
export const GRANS_MAX_KG = 100

export type Granssvar = { ok: true; kg: number } | { ok: false; fel: string }

/** Kilo med högst en decimal: "14", "14,5" och "14 kg". */
export function tolkaGrans(text: string): Granssvar {
  const m = /^(\d+)(?:[.,](\d))?\s*(?:kg|kilo)?$/.exec(text.trim().toLowerCase())
  if (!m) return { ok: false, fel: 'Skriv maxvikten i kilo, till exempel 14 eller 14,5.' }
  const kg = Number(`${m[1]}.${m[2] ?? '0'}`)
  if (kg < GRANS_MIN_KG || kg > GRANS_MAX_KG) return { ok: false, fel: `Maxvikten ska vara mellan ${GRANS_MIN_KG} och ${GRANS_MAX_KG} kg.` }
  return { ok: true, kg }
}

/** Gränsen som den skrivs i fältet: "14,5". */
export function gransText(kg: number): string {
  return String(kg).replace('.', ',')
}

/** Hur många gram startvikten är över gränsen. 0 när den är under eller när ingen gräns finns. */
export function overGrans(startG: number, gransKg: number | null | undefined): number {
  return gransKg == null ? 0 : Math.max(0, Math.round(startG - gransKg * 1000))
}

/**
 * Startvikten mot gränsen: "1,2 kg över din maxvikt" eller "2,8 kg kvar till din maxvikt". Är startvikten bara det minsta
 * den kan vara, för att vikter eller maten saknas, står det "minst" före det som är över och "högst" före det som är kvar.
 */
export function granstext(startG: number, gransKg: number, vems: 'din' | 'sin', ofullstandig: boolean): string {
  const over = overGrans(startG, gransKg)
  if (over > 0) return `${ofullstandig ? 'minst ' : ''}${formateraVikt(over)} över ${vems} maxvikt`
  const kvar = Math.round(gransKg * 1000 - startG)
  if (kvar === 0) return ofullstandig ? `minst på ${vems} maxvikt` : `precis på ${vems} maxvikt`
  return `${ofullstandig ? 'högst ' : ''}${formateraVikt(kvar)} kvar till ${vems} maxvikt`
}

/** Det gemensamma som deltagaren bär och någon annan kan ta, tyngst först. Rader utan vikt tas inte med. */
export function kanLamnas(rader: readonly PackradRad[], deltagareId: string, antal = 3): { rad: PackradRad; vikt: number }[] {
  return rader
    .filter((r) => r.gemensam && r.med && r.typ !== 'kropp' && r.bars_av === deltagareId)
    .map((rad) => ({ rad, vikt: Math.max(1, rad.antal) * (rad.vikt_g ?? 0) }))
    .filter((r) => r.vikt > 0)
    .sort((a, b) => b.vikt - a.vikt || a.rad.namn.localeCompare(b.rad.namn, 'sv'))
    .slice(0, antal)
}

/** Den av de andra som har mest kvar till sin gräns. Bara de med en gräns och alla vikter räknas, annars är svaret en gissning. */
export function harPlats<T extends { id: string; grans?: number | null; vikt: { start: number; saknas: number } }>(personer: readonly T[], utomId: string): { person: T; kvar: number } | null {
  const lediga = personer
    .filter((p) => p.id !== utomId && p.grans != null && p.vikt.saknas === 0)
    .map((person) => ({ person, kvar: Math.round(person.grans! * 1000 - person.vikt.start) }))
    .filter((p) => p.kvar > 0)
    .sort((a, b) => b.kvar - a.kvar)
  return lediga[0] ?? null
}
