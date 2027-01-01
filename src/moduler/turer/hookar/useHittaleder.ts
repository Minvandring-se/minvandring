import { useEffect, useState } from 'react'
import { hamtaHittaleder } from '@/moduler/turer/hookar/hamtaKartlager'
import { allaHittaleder, type Hittaled, type Hittapost } from '@/moduler/turer/logik/hittaleder'

const BARA_FORSLAGEN = allaHittaleder([])

/** Lederna i Hitta. Förslagen finns direkt, och resten kommer när listan är hämtad. */
export function useHittaleder(): { leder: Hittaled[]; lage: 'laddar' | 'klar' | 'fel'; forsokIgen: () => void } {
  const [forsok, setForsok] = useState(0)
  const [svar, setSvar] = useState<{ forsok: number; poster: Hittapost[] | null } | null>(null)
  const [leder, setLeder] = useState(BARA_FORSLAGEN)
  useEffect(() => {
    let aktuell = true
    hamtaHittaleder().then(
      (poster) => {
        if (!aktuell) return
        setLeder(allaHittaleder(poster))
        setSvar({ forsok, poster })
      },
      () => aktuell && setSvar({ forsok, poster: null }),
    )
    return () => {
      aktuell = false
    }
  }, [forsok])
  const klart = svar?.forsok === forsok ? svar : null
  return { leder, lage: !klart ? 'laddar' : klart.poster ? 'klar' : 'fel', forsokIgen: () => setForsok((n) => n + 1) }
}
