// De två lägena på turens flik Packning: Planera (välj, fördela och väg) och Packa (bocka av). Rena funktioner.

import { dagarFran } from '@/lib/datum'
import { vantarText } from '@/moduler/packning/logik/bockar'

export type Packningslage = 'planera' | 'packa'

/**
 * Raden under valet av läge, eller null när inget behöver sägas. Den visas så snart nätet saknas, innan något har
 * bockats av, så att listan inte flyttar sig när man bockar av.
 */
export function lagesrad(lage: Packningslage, vantar: number, utanNat: boolean): string | null {
  if (lage === 'planera') return utanNat ? 'Utan nät kan du bocka av i Packa, men inte ändra listan.' : null
  if (vantar > 0) return vantarText(vantar)
  return utanNat ? 'Utan nät sparas det du bockar av på telefonen.' : null
}

/** Texten på knappen Packa: hur många saker jag har kvar att packa, så att det syns också i Planera. */
export function packaText({ packat, totalt }: { packat: number; totalt: number }): string {
  if (totalt === 0) return 'Packa'
  return packat < totalt ? `Packa, ${totalt - packat} kvar` : 'Packa, klart'
}

/** Parametern i adressen, till exempel ?lage=packa. */
export const LAGE_PARAM = 'lage'

const nyckel = (turId: string) => `minvandring-packlage-${turId}`

/** Så många dagar före avresan öppnas Packa av sig självt. */
const PACKA_DAGAR = 2

/** Är det dags att packa? Från två dagar före till och med avresedagen. */
export function dagsAttPacka(avresa: string | null, idag: string): boolean {
  if (!avresa) return false
  const kvar = dagarFran(idag, avresa)
  return kvar >= 0 && kvar <= PACKA_DAGAR
}

/**
 * Läget som visas: det i adressen, annars det man valde senast i turen på den här enheten, annars Packa när det är dags
 * att packa (dagsAttPacka och något att packa) och Planera resten av tiden. En äldre
 * länk till en plats på sidan (#vem-bar-maten) leder till något som bara finns i Planera.
 */
export function valtLage(param: string | null, hash: string, sparat: Packningslage | null, dags = false): Packningslage {
  if (param === 'packa' || param === 'planera') return param
  if (hash) return 'planera'
  return sparat ?? (dags ? 'packa' : 'planera')
}

/** Läser valet för turen. Går lagringen inte att nå finns inget sparat val. */
export function lasPacklage(lagring: () => Pick<Storage, 'getItem'>, turId: string): Packningslage | null {
  try {
    const lage = lagring().getItem(nyckel(turId))
    return lage === 'packa' || lage === 'planera' ? lage : null
  } catch {
    return null
  }
}

/**
 * Sparar valet för turen. Planera sparas bara när det är dags att packa, så att valet gäller i stället för Packa. Annars
 * är Planera standard och sparas som att inget val finns.
 */
export function sparaPacklage(lagring: () => Pick<Storage, 'setItem' | 'removeItem'>, turId: string, lage: Packningslage, dags = false): void {
  try {
    if (lage === 'packa' || dags) lagring().setItem(nyckel(turId), lage)
    else lagring().removeItem(nyckel(turId))
  } catch {
    // Privat läge eller full lagring. Då gäller valet bara i adressen.
  }
}
