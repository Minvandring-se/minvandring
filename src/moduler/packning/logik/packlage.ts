// De två lägena på turens flik Packning: Planera (välj, fördela och väg) och Packa (bocka av). Rena funktioner.

import { vantarText } from '@/moduler/packning/logik/bockar'

export type Packningslage = 'planera' | 'packa'

/** Vad läget är till för, under valet. */
const LAGESTEXT: Record<Packningslage, string> = {
  planera: 'Välj vad som ska med och se vikten.',
  packa: 'Bocka av det du lägger i ryggsäcken.',
}

/** Raden under valet av läge. Väntar bockar på nät säger den det i stället, så att listan inte flyttar sig när man bockar av. */
export function lagesrad(lage: Packningslage, vantar: number, utanNat: boolean): string {
  if (lage === 'planera' && utanNat) return 'Utan nät kan du bocka av i Packa, men inte ändra listan.'
  return vantar > 0 ? vantarText(vantar) : LAGESTEXT[lage]
}

/** Parametern i adressen, till exempel ?lage=packa. */
export const LAGE_PARAM = 'lage'

const nyckel = (turId: string) => `minvandring-packlage-${turId}`

/**
 * Läget som visas: det i adressen, annars det man valde senast i turen på den här enheten, annars Planera. En länk till
 * en plats på sidan (#vem-bar-maten) leder till något som bara finns i Planera.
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
