// Färdplanen till någon hemma: när den hemma ska larma. Rena funktioner.
import { laggTillDagar } from '@/lib/datum'

/** Klockslaget dagen efter planerad hemkomst då den hemma ska ringa 112 om gruppen inte har hört av sig. */
export const LARMTID = '18.00'

/** "söndag 10 augusti 2027": dagen efter hemkomsten, eller null när hemkomsten inte är bestämd. */
export function larmdag(hemkomst: string | null | undefined): string | null {
  if (!hemkomst || !/^\d{4}-\d{2}-\d{2}$/.test(hemkomst)) return null
  const d = new Date(`${laggTillDagar(hemkomst, 1)}T12:00:00Z`)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}
