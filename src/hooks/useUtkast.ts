import { useEffect, useState } from 'react'
import { telefonen } from '@/lib/utanNat'
import { lasUtkast, skrivMinne, skrivUtkast, taBortUtkast } from '@/lib/utkast'

/**
 * Fälten i ett formulär som sparas på telefonen medan man skriver, för anteckningar och lärdomar. Är de som från början
 * finns inget utkast. sparat är sant bara när utkastet verkligen ligger på telefonen.
 */
export function useUtkast<T>(nyckel: string | null, start: T, giltigt: (x: unknown) => x is T) {
  const [{ varde, sparat }, setLage] = useState(() => {
    const utkast = lasUtkast(telefonen(), nyckel, giltigt)
    return { varde: utkast ?? start, sparat: utkast !== null }
  })
  return {
    varde,
    sparat,
    andra(nytt: T) {
      const orort = JSON.stringify(nytt) === JSON.stringify(start)
      if (orort) taBortUtkast(telefonen(), nyckel)
      setLage({ varde: nytt, sparat: !orort && skrivUtkast(telefonen(), nyckel, nytt) })
    },
    glom() {
      taBortUtkast(telefonen(), nyckel)
      setLage({ varde: start, sparat: false })
    },
  }
}

/** Det som en Panel behöver för att fråga innan den stängs. */
export interface Panelvakt {
  /** Något är ifyllt eller ändrat som inte är sparat. */
  andrat: boolean
  /** Man har valt att slänga det. */
  onSlang?: () => void
}

/**
 * Vakten för ett formulär i en Panel. falt är det man har fyllt i, och andrat om det skiljer sig från början. Med en nyckel
 * ligger fälten i minnet tills de sparas eller slängs, så att de finns kvar efter bakåtknappen. De läses med lasMinne.
 */
export function usePanelvakt(nyckel: string | null, andrat: boolean, falt: unknown): Required<Panelvakt> {
  const varde = andrat ? JSON.stringify(falt) : null
  useEffect(() => skrivMinne(nyckel, varde), [nyckel, varde])
  return { andrat, onSlang: () => skrivMinne(nyckel, null) }
}
