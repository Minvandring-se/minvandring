// Hemkommun under Om dig: förslag medan man skriver, och namnet och länet för en sparad kommunkod.
import { ord } from '@/lib/sok'
import { KOMMUNER, LAN, type Kommun } from './kommunlista'

export type { Kommun }

const PER_KOD = new Map(KOMMUNER.map((k) => [k.kod, k]))
const LAN_PER_KOD = new Map(LAN.map((l) => [l.kod, l.namn]))

/** Kommunen med koden, eller null när koden saknas eller inte finns i listan (till exempel efter en sammanslagning). */
export function kommunMedKod(kod: string | null | undefined): Kommun | null {
  return kod ? (PER_KOD.get(kod) ?? null) : null
}

/** Länet kommunen ligger i: de två första siffrorna i kommunkoden. */
export function lanFor(kommun: Pick<Kommun, 'kod'>): string {
  return LAN_PER_KOD.get(kommun.kod.slice(0, 2)) ?? ''
}

/**
 * Kommunerna som passar det man har skrivit, bäst först: samma namn, namnet börjar på texten ("Um" ger Umeå), ett ord
 * i namnet börjar på den ("Sälen" ger Malung-Sälen) och sist namnet innehåller den. Lika bra i bokstavsordning.
 */
export function sokKommuner(text: string, max = 8): Kommun[] {
  const sok = text.trim().toLowerCase()
  if (!sok) return []
  const niva = (k: Kommun): number | null => {
    const namn = k.namn.toLowerCase()
    if (namn === sok) return 0
    if (namn.startsWith(sok)) return 1
    if (ord(namn).some((o) => o.startsWith(sok))) return 2
    return namn.includes(sok) ? 3 : null
  }
  return KOMMUNER.flatMap((k) => {
    const n = niva(k)
    return n === null ? [] : [{ k, n }]
  })
    .sort((a, b) => a.n - b.n || a.k.namn.localeCompare(b.k.namn, 'sv'))
    .slice(0, max)
    .map((x) => x.k)
}
