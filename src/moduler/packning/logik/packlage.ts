// De två lägena på turens flik Packning: Planera (välj, fördela och väg) och Packa (bocka av). Rena funktioner.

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

/** Parametern i adressen, till exempel ?lage=packa. */
export const LAGE_PARAM = 'lage'

const nyckel = (turId: string) => `minvandring-packlage-${turId}`

/**
 * Läget som visas: det i adressen, annars det man valde senast i turen på den här enheten, annars Planera. En äldre
 * länk till en plats på sidan (#vem-bar-maten) leder till något som bara finns i Planera.
 */
export function valtLage(param: string | null, hash: string, sparat: Packningslage | null): Packningslage {
  if (param === 'packa' || param === 'planera') return param
  if (hash) return 'planera'
  return sparat ?? 'planera'
}

/** Läser valet för turen. Går lagringen inte att nå finns inget sparat val. */
export function lasPacklage(lagring: () => Pick<Storage, 'getItem'>, turId: string): Packningslage | null {
  try {
    return lagring().getItem(nyckel(turId)) === 'packa' ? 'packa' : null
  } catch {
    return null
  }
}

/** Sparar valet för turen. Planera är standard och sparas som att inget val finns. */
export function sparaPacklage(lagring: () => Pick<Storage, 'setItem' | 'removeItem'>, turId: string, lage: Packningslage): void {
  try {
    if (lage === 'packa') lagring().setItem(nyckel(turId), lage)
    else lagring().removeItem(nyckel(turId))
  } catch {
    // Privat läge eller full lagring. Då gäller valet bara i adressen.
  }
}
