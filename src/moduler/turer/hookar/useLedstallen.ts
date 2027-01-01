import { useEffect, useState } from 'react'
import { hamtaLeder, hamtaLedstallen } from '@/moduler/turer/hookar/hamtaKartlager'
import type { Ledpost } from '@/moduler/turer/logik/kartlager'
import type { Ledstallen } from '@/moduler/turer/logik/strackor'

/** Ställena längs lederna och lederna själva, för Från och Till. null medan de hämtas. */
export function useLedstallen(): { svar: { fil: Ledstallen; leder: ReadonlyMap<string, Ledpost> } | null; fel: boolean; forsokIgen: () => void } {
  const [forsok, setForsok] = useState(0)
  const [lage, setLage] = useState<{ forsok: number; svar: { fil: Ledstallen; leder: ReadonlyMap<string, Ledpost> } | null } | null>(null)
  useEffect(() => {
    let aktuell = true
    Promise.all([hamtaLedstallen(), hamtaLeder()]).then(
      ([fil, leder]) => aktuell && setLage({ forsok, svar: { fil, leder: new Map(leder.map((l) => [l.namn, l])) } }),
      () => aktuell && setLage({ forsok, svar: null }),
    )
    return () => {
      aktuell = false
    }
  }, [forsok])
  const nu = lage?.forsok === forsok ? lage : null
  return { svar: nu?.svar ?? null, fel: nu !== null && nu.svar === null, forsokIgen: () => setForsok((n) => n + 1) }
}
