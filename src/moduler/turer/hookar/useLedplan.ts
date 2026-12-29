import { useEffect, useMemo, useState } from 'react'
import { hamtaLeder, hamtaRuta } from '@/moduler/turer/hookar/hamtaKartlager'
import type { Etappdag } from '@/moduler/turer/logik/etapper'
import type { Dagslinje } from '@/moduler/turer/logik/karta'
import { ledlinjerForDagar, skapaLedplan, type Ledplan } from '@/moduler/turer/logik/ledplan'
import { ledvag } from '@/moduler/turer/logik/ledvag'

/** saknas: ingen led heter så. delas-inte: leden går i en runda eller har flera vägar, så den går inte att dela på dagar. */
export type Ledplanlage = { lage: 'laddar' } | { lage: 'fel' } | { lage: 'saknas' } | { lage: 'delas-inte' } | { lage: 'klar'; plan: Ledplan }

// En led räknas fram en gång per sidladdning. Ett fel sparas inte, så att det går att försöka igen.
const rakna = new Map<string, Promise<Ledplanlage>>()

async function hamta(namn: string): Promise<Ledplanlage> {
  const led = (await hamtaLeder()).find((l) => l.namn === namn)
  if (!led) return { lage: 'saknas' }
  const filer = await Promise.all(led.rutor.map(async (ruta) => ({ ruta, fil: await hamtaRuta(ruta) })))
  const vag = ledvag(filer, namn)
  return vag ? { lage: 'klar', plan: skapaLedplan(namn, vag) } : { lage: 'delas-inte' }
}

function hamtaLedplan(namn: string): Promise<Ledplanlage> {
  const finns = rakna.get(namn)
  if (finns) return finns
  const ny = hamta(namn)
  rakna.set(namn, ny)
  ny.catch(() => rakna.delete(namn))
  return ny
}

/** Leden med platserna längs vägen, räknad ur kartlagret. null när ingen led är vald. */
export function useLedplan(namn: string | null): { lage: Ledplanlage | null; forsokIgen: () => void } {
  const [svar, setSvar] = useState<{ namn: string; forsok: number; lage: Ledplanlage } | null>(null)
  const [forsok, setForsok] = useState(0)
  useEffect(() => {
    if (namn === null) return
    let aktuell = true
    hamtaLedplan(namn).then(
      (lage) => aktuell && setSvar({ namn, forsok, lage }),
      () => aktuell && setSvar({ namn, forsok, lage: { lage: 'fel' } }),
    )
    return () => {
      aktuell = false
    }
  }, [namn, forsok])
  const lage: Ledplanlage | null = namn === null ? null : svar?.namn === namn && svar.forsok === forsok ? svar.lage : { lage: 'laddar' }
  return { lage, forsokIgen: () => setForsok((n) => n + 1) }
}

/**
 * Linjerna för dagarna som är planerade efter en led, räknade ur kartlagret. De visas bara och får aldrig sparas i
 * turen (docs/kartlager.md). Går en led inte att hämta visas dagarna utan linje. laddar är sant tills alla är hämtade.
 */
export function useLedlinjerLage(dagar: readonly Etappdag[]): { linjer: Dagslinje[]; laddar: boolean } {
  const namn = [...new Set(dagar.flatMap((d) => (d.etapp?.led && !d.etapp.linje ? [d.etapp.led] : [])))].sort().join('\n')
  const [svar, setSvar] = useState<{ namn: string; planer: Ledplan[] }>({ namn: '', planer: [] })
  useEffect(() => {
    if (!namn) return
    let aktuell = true
    Promise.all(namn.split('\n').map((n) => hamtaLedplan(n).catch((): Ledplanlage => ({ lage: 'fel' })))).then((lagen) => {
      if (aktuell) setSvar({ namn, planer: lagen.flatMap((s) => (s.lage === 'klar' ? [s.plan] : [])) })
    })
    return () => {
      aktuell = false
    }
  }, [namn])
  const linjer = useMemo(() => svar.planer.flatMap((plan) => ledlinjerForDagar(plan, dagar)), [svar, dagar])
  return { linjer, laddar: namn !== '' && svar.namn !== namn }
}

export function useLedlinjer(dagar: readonly Etappdag[]): Dagslinje[] {
  return useLedlinjerLage(dagar).linjer
}
