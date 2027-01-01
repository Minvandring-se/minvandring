// En rad i turens packlista: det som står under namnet, och ändringarna från radens panel. Rena funktioner.
import type { Typ } from '@/moduler/packning/logik/vikt'
import { tolkaVikt } from '@/moduler/packning/logik/viktfalt'
import { MAX_NAMN } from '@/moduler/utrustning'
import type { Forradssak, PackradRad } from '@/lib/typer'

export const MAX_PACKANTAL = 999

/** Id för radens knapp i Planera, så att fokus kan gå tillbaka dit när en panel som inte öppnades från den stängs. */
export const radknappId = (radId: string) => `packrad-${radId}`

/** Id för packlistans rubrik i Planera, dit fokus går när raden inte syns i det filter man har valt. */
export const PACKLISTRUBRIK_ID = 'packlistans-rubrik'

/** Den som tar med raden: en deltagares id, ingen än (en gemensam sak) eller alla har var sin. */
export type Vem = string
export const INGEN = 'ingen'
export const ALLA = 'alla'

/** Fälten i radens panel, som de står i formuläret. */
export interface Radfalt {
  namn: string
  kategori: string
  /** Tom när bara kategorin är vald. */
  underkategori: string
  antal: number
  vikt: string
  typ: Typ
  vem: Vem
  /** Saken bärs åt gruppen. Gäller bara när en deltagare tar med den. */
  gemensam: boolean
}

export type Radandring = Partial<Pick<PackradRad, 'namn' | 'kategori' | 'underkategori' | 'antal' | 'vikt_g' | 'typ' | 'bars_av' | 'alla' | 'gemensam'>> & { storlek?: string | null }

export function radfaltFran(rad: PackradRad): Radfalt {
  return {
    namn: rad.namn,
    kategori: rad.kategori,
    underkategori: rad.underkategori ?? '',
    antal: Math.max(1, rad.antal),
    vikt: rad.vikt_g === null ? '' : String(rad.vikt_g),
    typ: rad.typ,
    vem: rad.alla ? ALLA : (rad.bars_av ?? INGEN),
    gemensam: rad.gemensam,
  }
}

/** Felet i namnet, eller null. Ett namn som inte är ändrat är aldrig fel, även om det är längre än i förrådet. */
export function namnfel(falt: Pick<Radfalt, 'namn'>, rad: Pick<PackradRad, 'namn'>): string | null {
  const namn = falt.namn.trim()
  if (!namn) return 'Skriv vad saken heter.'
  return namn !== rad.namn && namn.length > MAX_NAMN ? `Namnet får vara högst ${MAX_NAMN} tecken.` : null
}

/** Det som min sak i förrådet får av raden: ett nytt namn, en ny vikt eller båda. */
export type Sakandring = Partial<Pick<Forradssak, 'namn' | 'vikt_g'>>

/**
 * Vad som skiljer formuläret från min sak i förrådet, eller null när inget går att spara där. En tom vikt tömmer aldrig
 * förrådets. En rad alla har var sin av är behovet och inte min sak.
 */
export function sakandring(falt: Radfalt, rad: PackradRad, sak: Pick<Forradssak, 'namn' | 'vikt_g'> | null): Sakandring | null {
  const vikt = tolkaVikt(falt.vikt)
  if (!sak || rad.alla || falt.vem === ALLA || namnfel(falt, rad) || !vikt.ok) return null
  const ut: Sakandring = {}
  if (falt.namn.trim() !== sak.namn) ut.namn = falt.namn.trim()
  if (vikt.g !== null && vikt.g !== sak.vikt_g) ut.vikt_g = vikt.g
  return Object.keys(ut).length > 0 ? ut : null
}

/** Vad som ändras i förrådet: "Namnet och vikten ändras där". */
export function sakandringstext(a: Sakandring): string {
  if (a.namn !== undefined && a.vikt_g !== undefined) return 'Namnet och vikten ändras där'
  return a.namn !== undefined ? 'Namnet ändras där' : 'Vikten ändras där'
}

/**
 * Det som ska sparas: bara det som skiljer sig från raden, så att man inte skriver över något som någon annan i turen
 * ändrade under tiden. Tomt när inget är ändrat.
 */
export function tolkaRadfalt(falt: Radfalt, rad: PackradRad): { ok: true; andring: Radandring } | { ok: false; fel: string } {
  const fel = namnfel(falt, rad)
  if (fel) return { ok: false, fel }
  const vikt = tolkaVikt(falt.vikt)
  if (!vikt.ok) return vikt
  const andring: Radandring = {}
  const fore = radfaltFran(rad)
  if (falt.namn.trim() !== rad.namn) andring.namn = falt.namn.trim()
  // Underkategorin hör till kategorin, så de sparas ihop.
  if (falt.kategori !== fore.kategori || falt.underkategori !== fore.underkategori) Object.assign(andring, { kategori: falt.kategori, underkategori: falt.underkategori || null })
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
