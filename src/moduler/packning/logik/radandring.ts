// En rad i turens packlista: det som står under namnet, och ändringarna från radens panel. Rena funktioner.
import type { Typ } from '@/moduler/packning/logik/vikt'
import { tolkaVikt } from '@/moduler/packning/logik/viktfalt'
import type { PackradRad } from '@/lib/typer'

export const MAX_PACKANTAL = 999

/** Den som tar med raden: en deltagares id, ingen än (en gemensam sak) eller alla har var sin. */
export type Vem = string
export const INGEN = 'ingen'
export const ALLA = 'alla'

/** Fälten i radens panel, som de står i formuläret. */
export interface Radfalt {
  antal: number
  vikt: string
  typ: Typ
  vem: Vem
  /** Saken bärs åt gruppen. Gäller bara när en deltagare tar med den. */
  gemensam: boolean
}

export type Radandring = Partial<Pick<PackradRad, 'antal' | 'vikt_g' | 'typ' | 'bars_av' | 'alla' | 'gemensam'>> & { storlek?: string | null }

export function radfaltFran(rad: PackradRad): Radfalt {
  return {
    antal: Math.max(1, rad.antal),
    vikt: rad.vikt_g === null ? '' : String(rad.vikt_g),
    typ: rad.typ,
    vem: rad.alla ? ALLA : (rad.bars_av ?? INGEN),
    gemensam: rad.gemensam,
  }
}

/**
 * Det som ska sparas: bara det som skiljer sig från raden, så att man inte skriver över något som någon annan i turen
 * ändrade under tiden. Tomt när inget är ändrat.
 */
export function tolkaRadfalt(falt: Radfalt, rad: PackradRad): { ok: true; andring: Radandring } | { ok: false; fel: string } {
  const vikt = tolkaVikt(falt.vikt)
  if (!vikt.ok) return vikt
  const andring: Radandring = {}
  const fore = radfaltFran(rad)
  if (falt.antal !== fore.antal) andring.antal = Math.min(MAX_PACKANTAL, Math.max(1, falt.antal))
  if (vikt.g !== rad.vikt_g) andring.vikt_g = vikt.g
  if (falt.typ !== fore.typ) andring.typ = falt.typ
  const vem = {
    bars_av: falt.vem === ALLA || falt.vem === INGEN ? null : falt.vem,
    alla: falt.vem === ALLA,
    // En sak som ingen tar med är alltid gemensam, annars skulle den inte synas för någon.
    gemensam: falt.vem === INGEN || (falt.vem !== ALLA && falt.gemensam),
  }
  // Vem som tar med raden är ett val, så de tre kolumnerna sparas ihop.
  if (vem.bars_av !== rad.bars_av || vem.alla !== rad.alla || vem.gemensam !== rad.gemensam) {
    Object.assign(andring, vem)
    // En rad alla har var sin av har ingen storlek (packrader_storlek_inte_alla).
    if (vem.alla) andring.storlek = null
  }
  return { ok: true, andring }
}

/**
 * Det som står under namnet i Planera, eller null när inget behöver sägas. Att jag själv tar med en sak sägs inte, och
 * är man ensam i turen sägs aldrig vem. Under Mitt (bararMitt) är allt mitt, så där räcker "Gemensam" och min modells
 * namn. Hur många som har packat står i sakens panel (packadtext).
 */
export function radtext(
  rad: Pick<PackradRad, 'alla' | 'bars_av' | 'gemensam' | 'med'>,
  { mittId, namn, egenModell, bararMitt }: { mittId: string | null; namn: ReadonlyMap<string, string>; egenModell: string | null; bararMitt: boolean },
): string | null {
  const ensam = namn.size < 2
  const min = rad.bars_av !== null && rad.bars_av === mittId
  const vem = min ? 'du' : rad.bars_av ? (namn.get(rad.bars_av) ?? 'Någon') : null
  const delar: string[] = []
  if (rad.alla) {
    if (egenModell) delar.push(bararMitt || ensam ? egenModell : `Din: ${egenModell}`)
    else if (!ensam) delar.push('Alla har var sin')
  } else if (rad.gemensam) {
    if (!vem) delar.push('Ingen tar med ännu')
    else if (!ensam) delar.push(bararMitt && min ? 'Gemensam' : `Gemensam, ${vem} tar med den`)
  } else if (vem && !min) delar.push(vem)
  if (!rad.med) delar.push('Tas inte med')
  return delar.length > 0 ? delar.join('. ') : null
}

/** Hur många som har packat sin på en rad alla har var sin av: "1 av 3 har packat". null när bara en ska packa den. */
export function packadtext(packade: number, packare: number): string | null {
  return packare > 1 ? `${packade} av ${packare} har packat` : null
}
