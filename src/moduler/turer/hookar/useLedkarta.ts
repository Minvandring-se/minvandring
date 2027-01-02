import { useEffect, useState } from 'react'
import { hamtaLedetapper, hamtaLeder, hamtaRuta } from '@/moduler/turer/hookar/hamtaKartlager'
import { hamtaLedplan } from '@/moduler/turer/hookar/useLedplan'
import { delarAvLed } from '@/moduler/turer/logik/kartlager'
import { etapplista, type Etappfil, type Etapplista } from '@/moduler/turer/logik/ledetapper'
import type { Ledplan } from '@/moduler/turer/logik/ledplan'
import { kartaUrDelar, kartaUrPlan, type Ledkarta } from '@/moduler/turer/logik/ledkarta'

export interface ValdLedkarta extends Ledkarta {
  etapper: Etapplista | null
  /** Leden med platserna längs vägen, när den går att dela upp. */
  plan: Ledplan | null
  /** Leden från början till slut, också när den inte går att dela upp. */
  hela: Ledplan | null
  fil: Etappfil | null
}

/** null när ingen led heter så. */
async function hamta(led: string): Promise<ValdLedkarta | null> {
  // Går etapperna inte att hämta visas vårt förslag.
  const [svar, fil] = await Promise.all([hamtaLedplan(led), hamtaLedetapper().catch(() => null)])
  if (svar.lage === 'klar') {
    const karta = kartaUrPlan(svar.plan)
    return { ...karta, plan: svar.plan, hela: svar.plan, fil, etapper: etapplista(led, svar.plan, fil, svar.plan.varv ? [] : karta.andar.map((a) => a.text)) }
  }
  const post = (await hamtaLeder()).find((l) => l.namn === led)
  if (!post) return null
  const filer = await Promise.all(post.rutor.map(hamtaRuta))
  return { plan: null, hela: svar.lage === 'delas-inte' ? svar.plan : null, fil, ...kartaUrDelar(filer.flatMap((f) => delarAvLed(f, led))), etapper: etapplista(led, null, fil) }
}

/** Hela leden på kartan, också de som har flera vägar. */
export function useLedkarta(led: string): { karta: ValdLedkarta | null; lage: 'laddar' | 'klar' | 'fel'; forsokIgen: () => void } {
  const [forsok, setForsok] = useState(0)
  const [svar, setSvar] = useState<{ led: string; forsok: number; karta: ValdLedkarta | null; fel?: true } | null>(null)
  useEffect(() => {
    let aktuell = true
    hamta(led).then(
      (karta) => aktuell && setSvar({ led, forsok, karta }),
      () => aktuell && setSvar({ led, forsok, karta: null, fel: true }),
    )
    return () => {
      aktuell = false
    }
  }, [led, forsok])
  const klart = svar?.led === led && svar.forsok === forsok ? svar : null
  return { karta: klart?.karta ?? null, lage: !klart ? 'laddar' : klart.fel ? 'fel' : 'klar', forsokIgen: () => setForsok((n) => n + 1) }
}
