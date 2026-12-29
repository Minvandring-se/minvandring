// Färdplanen till någon hemma: när gruppen senast är hemma och när den hemma ska larma. Rena funktioner.
import { laggTillDagar } from '@/lib/datum'

/** Klockslaget dagen efter senaste hemkomst då den hemma ska ringa 112 om gruppen inte har hört av sig. */
export const LARMTID = '18.00'

export interface Larm {
  /** Planerad hemkomst plus reservdagarna, "torsdag 12 augusti 2027". */
  senastHemma: string
  /** Dagen efter senaste hemkomst. */
  larmdag: string
}

/** När gruppen senast är hemma och när den hemma ska larma, eller null när hemkomsten inte är bestämd. */
export function larm(hemkomst: string | null | undefined, reservdagar: number): Larm | null {
  if (!hemkomst || !/^\d{4}-\d{2}-\d{2}$/.test(hemkomst)) return null
  const senastHemma = langtDatum(laggTillDagar(hemkomst, reservdagar))
  const larmdag = langtDatum(laggTillDagar(hemkomst, reservdagar + 1))
  return senastHemma && larmdag ? { senastHemma, larmdag } : null
}

function langtDatum(iso: string): string | null {
  const d = new Date(`${iso}T12:00:00Z`)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}
