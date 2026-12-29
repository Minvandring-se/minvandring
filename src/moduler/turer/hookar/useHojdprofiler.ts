import { useEffect, useMemo, useState } from 'react'
import { hamtaHojder } from '@/moduler/turer/hookar/hamtaKartlager'
import type { Dagslinje } from '@/moduler/turer/logik/karta'
import { packaUppHojder, profilMellan, type Hojdprofil } from '@/moduler/turer/logik/ledhojd'

/** Så mycket får ledens längd skilja mellan kartan och höjderna, i km. Annars har kartan gjorts om utan nya höjder. */
const MAX_SKILLNAD_KM = 0.2

/**
 * Höjdkurvan för varje dag som är planerad efter en led, efter dagens nummer. Dagar som är ritade eller
 * kommer från en GPX-fil saknas, och går höjderna inte att hämta visas etapperna utan dem.
 */
export function useHojdprofiler(linjer: readonly Dagslinje[]): ReadonlyMap<number, Hojdprofil> {
  const leder = [...new Set(linjer.flatMap((l) => (l.lage ? [l.lage.led] : [])))].sort().join('\n')
  const [hojder, setHojder] = useState<ReadonlyMap<string, { langd: number; hojder: number[] }>>(new Map())
  useEffect(() => {
    if (!leder) return
    let aktuell = true
    Promise.all(leder.split('\n').map((led) => hamtaHojder(led).catch(() => null))).then((filer) => {
      if (aktuell) setHojder(new Map(filer.flatMap((f) => (f ? [[f.led, { langd: f.langd, hojder: packaUppHojder(f.hojder) }] as const] : []))))
    })
    return () => {
      aktuell = false
    }
  }, [leder])
  return useMemo(() => {
    const ut = new Map<number, Hojdprofil>()
    for (const { dag, lage, vag } of linjer) {
      if (vag?.profil) ut.set(dag.dag, vag.profil)
      const h = lage && hojder.get(lage.led)
      if (!lage || !h || Math.abs(h.langd - lage.langd) > MAX_SKILLNAD_KM) continue
      const p = profilMellan(h.hojder, lage.fran, lage.till)
      if (p) ut.set(dag.dag, p)
    }
    return ut
  }, [linjer, hojder])
}
