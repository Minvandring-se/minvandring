import { useMemo } from 'react'
import { useHojdprofiler } from '@/moduler/turer/hookar/useHojdprofiler'
import { useLedlinjerLage } from '@/moduler/turer/hookar/useLedplan'
import type { Etappdag } from '@/moduler/turer/logik/etapper'
import { allaDagslinjer, dagslinjer, medVilodagar, type Dagslinje } from '@/moduler/turer/logik/karta'

/**
 * Alla dagar på kartan (linjer): ritade, efter en led och dagarna man stannar. ledlinjer är bara dagarna efter en led,
 * och laddar är sant tills de är hämtade.
 */
export function useTurlinjer(dagar: readonly Etappdag[]): { linjer: Dagslinje[]; ledlinjer: Dagslinje[]; laddar: boolean } {
  const { linjer: ledlinjer, laddar } = useLedlinjerLage(dagar)
  const linjer = useMemo(() => medVilodagar(allaDagslinjer(dagslinjer(dagar), ledlinjer), dagar), [dagar, ledlinjer])
  return { linjer, ledlinjer, laddar }
}

/** Dagarna på kartan med sina höjdkurvor, för utskriften och färdplanen. */
export function useTurrutt(dagar: readonly Etappdag[]) {
  const { linjer, laddar } = useTurlinjer(dagar)
  return { linjer, laddar, profiler: useHojdprofiler(linjer) }
}
