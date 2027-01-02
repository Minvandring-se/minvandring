import { useCallback, useEffect, useRef, useState } from 'react'
import { useHamtaIgen } from '@/hooks/useUppkopplad'
import { hamtaOchMinns, senastSett } from '@/lib/senastSett'

export type Hamtad<T> = { lage: 'laddar' } | { lage: 'fel' } | { lage: 'klar'; data: T }

/**
 * Hämtar något som andra i turen kan ändra, och hämtar igen när man kommer tillbaka till appen eller får nät. hamta ska
 * vara samma funktion mellan ritningarna (useCallback) och ge null när det inte gick.
 *
 * laddaOm hämtar igen efter en egen ändring. iBakgrunden hämtar när någon annan har ändrat: går det inte fram står det
 * som visas kvar, så att ett öppet formulär aldrig försvinner. En äldre hämtning skriver aldrig över en nyare.
 *
 * Med minnesnyckel ("etapper:<tur>", sorterna i senastSett.ts) visas det man såg senast direkt, medan det hämtas igen.
 */
export function useHamtad<T>(hamta: () => Promise<T | null>, minnesnyckel?: string): { lage: Hamtad<T>; laddaOm: () => Promise<void>; iBakgrunden: () => void } {
  const [lage, setLage] = useState<Hamtad<T>>(() => {
    const data = minnesnyckel === undefined ? undefined : senastSett<T>(minnesnyckel)
    return data === undefined ? { lage: 'laddar' } : { lage: 'klar', data }
  })
  // Bara det som visas när sidan öppnas spelar roll.
  const sett = useRef(lage.lage === 'klar')
  const nummer = useRef({ senaste: 0, visad: 0 })

  const kor = useCallback(
    async (bakgrund: boolean) => {
      const n = nummer.current
      const min = ++n.senaste
      const data = await (minnesnyckel === undefined ? hamta() : hamtaOchMinns(minnesnyckel, hamta))
      if (min <= n.visad || (data === null && bakgrund)) return
      n.visad = min
      setLage(data === null ? { lage: 'fel' } : { lage: 'klar', data })
    },
    [hamta, minnesnyckel],
  )
  const laddaOm = useCallback(() => kor(false), [kor])
  const iBakgrunden = useCallback(() => void kor(true), [kor])

  useEffect(() => {
    const n = nummer.current
    void kor(sett.current)
    return () => {
      // En hämtning som är på väg hör till det man lämnade.
      n.visad = n.senaste
    }
  }, [kor])
  useHamtaIgen(iBakgrunden)

  return { lage, laddaOm, iBakgrunden }
}
