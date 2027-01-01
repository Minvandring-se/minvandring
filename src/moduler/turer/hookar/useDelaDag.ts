import { useEffect, useEffectEvent, useState } from 'react'
import { hamtaLeder } from '@/moduler/turer/hookar/hamtaKartlager'
import type { Delbar } from '@/moduler/turer/hookar/useBytStuga'
import { dagarnasLeder, hamtaNat } from '@/moduler/turer/hookar/useLedplan'
import { dagensPlatser, delningar, etappkm } from '@/moduler/turer/logik/bytstuga'
import { delaDag } from '@/moduler/turer/logik/dagval'
import type { Etappdag } from '@/moduler/turer/logik/etapper'
import type { Dagslinje } from '@/moduler/turer/logik/karta'
import { platsMedNamn, vagMellan } from '@/moduler/turer/logik/lednat'

async function dagensVag(dagar: readonly Etappdag[], linje: Dagslinje) {
  const nat = await hamtaNat([linje.linje[0], linje.linje[linje.linje.length - 1]], dagarnasLeder(dagar))
  const { fran, till } = dagensPlatser(nat, linje)
  return { nat, fran, till, vag: vagMellan(nat, fran, till) }
}

/** Sträckan längs leden mellan dagens platser, när en ritad linje tas bort. null när ingen led går dit. */
export async function kmLangsLeden(dagar: readonly Etappdag[], linje: Dagslinje): Promise<number | null> {
  const { etapp } = linje.dag
  const [borjan, slut] = [linje.linje[0], linje.linje[linje.linje.length - 1]]
  try {
    // En ritad linje kan börja och sluta en bit från stugorna, så här gäller bara namnen.
    const nat = await hamtaNat([borjan, slut], dagarnasLeder(dagar))
    const [fran, till] = [platsMedNamn(nat, etapp?.fran, borjan), platsMedNamn(nat, etapp?.till, slut)]
    return fran && till ? etappkm(vagMellan(nat, fran, till)) : null
  } catch {
    return null
  }
}

export type Delningslage = { lage: 'laddar' } | { lage: 'fel' } | { lage: 'klar'; delbar: Delbar }

/** Stugorna på vägen en planerad dag, för att dela den i två. Räknas först när linje är satt. */
export function useDelaDag(dagar: readonly Etappdag[], linje: Dagslinje | null): Delningslage {
  const [svar, setSvar] = useState<Delningslage>({ lage: 'laddar' })
  const dag = linje?.dag.dag ?? null
  const rakna = useEffectEvent(async (): Promise<Delningslage> => {
    if (!linje) return { lage: 'laddar' }
    const [{ nat, fran, till, vag }, leder] = await Promise.all([dagensVag(dagar, linje), hamtaLeder()])
    const kanda = new Set(leder.map((l) => l.namn))
    return { lage: 'klar', delbar: { dag: linje.dag.dag, val: vag ? delningar(nat, fran, till, vag.langd) : [], andring: (d) => delaDag(nat, dagar, linje.dag.dag, d, kanda) } }
  })
  useEffect(() => {
    if (dag === null) return
    let aktuell = true
    rakna().then(
      (s) => aktuell && setSvar(s),
      () => aktuell && setSvar({ lage: 'fel' }),
    )
    return () => {
      aktuell = false
      setSvar({ lage: 'laddar' })
    }
  }, [dag])
  return svar
}
