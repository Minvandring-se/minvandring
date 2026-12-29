import { useCallback, useEffect, useRef, useState } from 'react'
import { useHamtaIgen } from '@/hooks/useUppkopplad'

export type Hamtad<T> = { lage: 'laddar' } | { lage: 'fel' } | { lage: 'klar'; data: T }

/**
 * Hämtar något som andra i turen kan ändra, och hämtar igen när man kommer tillbaka till appen eller får nät. hamta ska
 * vara samma funktion mellan ritningarna (useCallback) och ge null när det inte gick.
 *
 * laddaOm hämtar igen efter en egen ändring. iBakgrunden hämtar när någon annan har ändrat: går det inte fram står det
 * som visas kvar, så att ett öppet formulär aldrig försvinner. En äldre hämtning skriver aldrig över en nyare.
 */
export function useHamtad<T>(hamta: () => Promise<T | null>): { lage: Hamtad<T>; laddaOm: () => Promise<void>; iBakgrunden: () => void } {
  const [lage, setLage] = useState<Hamtad<T>>({ lage: 'laddar' })
  const nummer = useRef({ senaste: 0, visad: 0 })

  const kor = useCallback(
    async (bakgrund: boolean) => {
      const n = nummer.current
      const min = ++n.senaste
      const data = await hamta()
      if (min <= n.visad || (data === null && bakgrund)) return
      n.visad = min
      setLage(data === null ? { lage: 'fel' } : { lage: 'klar', data })
    },
    [hamta],
  )
  const laddaOm = useCallback(() => kor(false), [kor])
  const iBakgrunden = useCallback(() => void kor(true), [kor])

  useEffect(() => {
    const n = nummer.current
    void kor(false)
    return () => {
      // En hämtning som är på väg hör till det man lämnade.
      n.visad = n.senaste
    }
  }, [kor])
  useHamtaIgen(iBakgrunden)

  return { lage, laddaOm, iBakgrunden }
}
