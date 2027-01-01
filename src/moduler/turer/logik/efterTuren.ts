// De fem frågorna efter turen: vad användes inte, vad saknades, räckte maten och gasen, vad är bra att komma ihåg och
// vilket betyg får turen. Svaren sparas som personliga
// lärdomar (Kom ihåg till nästa tur), så att de visas i nästa tur. Rena funktioner utan databas.
import { dagarFran } from '@/lib/datum'
import { MAX_LARDOM, type Amne } from '@/moduler/komihag'
import { attPacka, statusnyckel, tyngstForst } from '@/moduler/packning'
import { lage, sistaDag, type TurIListan } from '@/moduler/turer/logik/turlista'
import type { PackradRad, PackstatusRad } from '@/lib/typer'

/** Så länge efter hemkomsten frågar appen. */
export const FRAGA_DAGAR = 30

const ANVANDE_INTE = 'Använde aldrig: '
const SAKNADE = 'Saknade: '
const MATEN = 'Maten och gasen: '
const MINNS = 'Till nästa tur: '
const BETYG = 'Betyg: '

/** Högsta antalet tecken i ett fritt svar, så att lärdomen med sin inledning får plats. */
export const SVAR_MAX = MAX_LARDOM - 40

export const MATSVAR = [
  { varde: 'lagom', namn: 'Lagom' },
  { varde: 'lite', namn: 'För lite' },
  { varde: 'mycket', namn: 'För mycket' },
] as const

export type Matsvar = (typeof MATSVAR)[number]['varde']

export const BETYGSVAL = ['1', '2', '3', '4', '5'].map((b) => ({ varde: b, namn: b }))

export interface Efterfragor {
  /** Namnen på sakerna man aldrig använde. */
  anvandeInte: readonly string[]
  /** Något mer man inte använde, med egna ord. */
  anvandeInteAnnat: string
  saknade: string
  mat: Matsvar | null
  matkommentar: string
  minns: string
  /** Ett av värdena i BETYGSVAL. */
  betyg: string | null
}

export const INGA_SVAR: Efterfragor = { anvandeInte: [], anvandeInteAnnat: '', saknade: '', mat: null, matkommentar: '', minns: '', betyg: null }

/** Är lärdomen ett svar på någon av frågorna? Inledningen skiljer svaren från det man skriver själv under turen. */
export function arSvar(text: string): boolean {
  return [ANVANDE_INTE, SAKNADE, MATEN, MINNS, BETYG].some((i) => text.startsWith(i))
}

/** Är lärdomen turens betyg? Det är inget att komma ihåg inför nästa tur. */
export const arBetyg = (text: string) => text.startsWith(BETYG)

/** Namnen i en eller flera lärdomar, så att en lång lista inte blir längre än vad en lärdom får vara. */
function namnrader(namn: readonly string[]): string[] {
  const rader: string[] = []
  let rad = ''
  for (const n of namn) {
    const med = rad ? `${rad}, ${n}` : `${ANVANDE_INTE}${n}`
    if (rad && med.length > MAX_LARDOM) {
      rader.push(rad)
      rad = `${ANVANDE_INTE}${n}`
    } else rad = med
  }
  return rad ? [...rader, rad] : rader
}

/** Svaren som lärdomar. Tomma svar hoppas över, och en kommentar om maten räcker som svar. */
export function svarSomLardomar(svar: Efterfragor): { amne: Amne; text: string }[] {
  const annat = svar.anvandeInteAnnat.trim()
  const saknade = svar.saknade.trim()
  const minns = svar.minns.trim()
  const kommentar = svar.matkommentar.trim()
  const val = MATSVAR.find((m) => m.varde === svar.mat)?.namn.toLowerCase()
  const mat = [val, kommentar].filter(Boolean).join('. ')
  return [
    ...namnrader(annat ? [...svar.anvandeInte, annat] : svar.anvandeInte).map((text) => ({ amne: 'packning' as const, text })),
    ...(saknade ? [{ amne: 'packning' as const, text: `${SAKNADE}${saknade}` }] : []),
    ...(mat ? [{ amne: 'mat' as const, text: `${MATEN}${mat}` }] : []),
    ...(minns ? [{ amne: 'ovrigt' as const, text: `${MINNS}${minns}` }] : []),
    ...(svar.betyg ? [{ amne: 'ovrigt' as const, text: `${BETYG}${svar.betyg} av 5` }] : []),
  ]
}

/** Det man själv hade med sig, tyngst först, med namnet på ens egen modell. Samma namn står en gång. */
export function sakerJagHade(rader: readonly PackradRad[], status: ReadonlyMap<string, PackstatusRad>, mittId: string): string[] {
  const mina = tyngstForst(attPacka(rader, mittId, status), status, mittId)
  return [...new Set(mina.map((r) => (r.alla && status.get(statusnyckel(r.id, mittId))?.namn) || r.namn))]
}

/** Det som behövs för att veta när en tur tog slut. */
export type Avslutad = Pick<TurIListan, 'id' | 'namn' | 'avresa' | 'hemkomst' | 'dagar'>

/**
 * Turen appen ska fråga om: den som slutade senast, om den slutade för högst 30 dagar sedan, man inte redan har svarat
 * och inte har valt Inte nu. Annars null.
 */
export function turAttFraga<T extends Avslutad>(
  turer: readonly T[],
  lardomar: readonly { tur_id: string | null; text: string }[],
  idag: string,
  inteNu: (turId: string) => boolean,
): T | null {
  const slut = turer
    .filter((t) => lage(t, idag) === 'tidigare' && dagarFran(sistaDag(t)!, idag) <= FRAGA_DAGAR)
    .sort((a, b) => sistaDag(b)!.localeCompare(sistaDag(a)!))
  return slut.find((t) => !inteNu(t.id) && !lardomar.some((l) => l.tur_id === t.id && arSvar(l.text))) ?? null
}
