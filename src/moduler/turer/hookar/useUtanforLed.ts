import { useEffect, useState } from 'react'
import { hamtaRuta, hamtaRutor } from '@/moduler/turer/hookar/hamtaKartlager'
import type { Punkt } from '@/moduler/turer/logik/karta'
import { rutorRunt } from '@/moduler/turer/logik/lednat'
import { NARA_LED_KM, utanforLed } from '@/moduler/turer/logik/utanforled'

/** Hur många km av en ritad linje som går utanför lederna på kartan. null innan det är räknat och när det inte gick. */
export function useUtanforLed(linje: readonly Punkt[] | null): number | null {
  const [svar, setSvar] = useState<{ linje: readonly Punkt[]; km: number } | null>(null)
  useEffect(() => {
    if (!linje || linje.length < 2) return
    let aktuell = true
    void (async () => {
      try {
        const filer = await Promise.all(rutorRunt(linje, NARA_LED_KM, await hamtaRutor()).map(hamtaRuta))
        if (aktuell) setSvar({ linje, km: utanforLed(filer, linje) })
      } catch {
        // Utan kartans leder vet vi inte, och då sägs inget.
      }
    })()
    return () => {
      aktuell = false
    }
  }, [linje])
  // Medan man ritar står det förra svaret kvar tills det nya är räknat.
  return linje && linje.length > 1 ? (svar?.km ?? null) : null
}
