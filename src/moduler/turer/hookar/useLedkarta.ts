import { useEffect, useState } from 'react'
import { hamtaLeder, hamtaRuta } from '@/moduler/turer/hookar/hamtaKartlager'
import { hamtaLedplan } from '@/moduler/turer/hookar/useLedplan'
import { delarAvLed } from '@/moduler/turer/logik/kartlager'
import { kartaUrDelar, kartaUrPlan, type Ledkarta } from '@/moduler/turer/logik/ledkarta'

/** null när ingen led heter så. */
async function hamta(led: string): Promise<Ledkarta | null> {
  const svar = await hamtaLedplan(led)
  if (svar.lage === 'klar') return kartaUrPlan(svar.plan)
  const post = (await hamtaLeder()).find((l) => l.namn === led)
  if (!post) return null
  const filer = await Promise.all(post.rutor.map(hamtaRuta))
  return kartaUrDelar(filer.flatMap((f) => delarAvLed(f, led)))
}

/** Hela leden på kartan, också de som har flera vägar. */
export function useLedkarta(led: string): { karta: Ledkarta | null; lage: 'laddar' | 'klar' | 'fel'; forsokIgen: () => void } {
  const [forsok, setForsok] = useState(0)
  const [svar, setSvar] = useState<{ led: string; forsok: number; karta: Ledkarta | null; fel?: true } | null>(null)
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
