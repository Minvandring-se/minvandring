import { useEffect, useState } from 'react'
import { hamtaHundparker } from '@/moduler/turer/hookar/hamtaKartlager'
import type { Hundpark } from '@/moduler/turer/logik/hundregler'

const INGA: readonly Hundpark[] = []

/** Nationalparkerna där hund är förbjuden större delen av året. Hämtas bara när en hund är med på turen. */
export function useHundparker(harHund: boolean): readonly Hundpark[] {
  const [parker, setParker] = useState(INGA)
  useEffect(() => {
    if (!harHund) return
    let aktuell = true
    // Utan filen visas turen som vanligt, men varningen uteblir.
    hamtaHundparker().then((p) => aktuell && setParker(p), () => {})
    return () => {
      aktuell = false
    }
  }, [harHund])
  return harHund ? parker : INGA
}
