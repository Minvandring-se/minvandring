import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { dagarnasLeder, hamtaNat } from '@/moduler/turer/hookar/useLedplan'
import { hamtaLeder } from '@/moduler/turer/hookar/hamtaKartlager'
import { bytesrader, bytesval, nastaDag, type Bytesrad, type Bytesval, type Stugval } from '@/moduler/turer/logik/bytstuga'
import type { Etappdag } from '@/moduler/turer/logik/etapper'
import type { Dagslinje } from '@/moduler/turer/logik/karta'
import type { Nat } from '@/moduler/turer/logik/lednat'
import { allaOrdFinns } from '@/lib/sok'

/** Så många stugor visas innan man trycker på Visa fler. */
const FORST = 6

type Svar = { lage: 'fel' } | { lage: 'klar'; val: Bytesval; nat: Nat; kanda: ReadonlySet<string> }

export interface BytStuga {
  lage: 'laddar' | 'fel' | 'klar'
  /** Där dagen börjar och slutar nu. */
  val: Bytesval | null
  sok: string
  setSok: (sok: string) => void
  synliga: readonly Stugval[]
  fler: number
  visaFler: () => void
  vald: Stugval | null
  valj: (val: Stugval | null) => void
  /** Raderna att spara om man väljer stugan. */
  rader: (val: Stugval) => Bytesrad[]
}

/** Stugorna man kan byta till en dag, räknade ur lederna runt dagen. null när dag är null. */
export function useBytStuga(dagar: readonly Etappdag[], linjer: readonly Dagslinje[], dag: number | null): BytStuga | null {
  const [svar, setSvar] = useState<{ dag: number; svar: Svar } | null>(null)
  const [vy, setVy] = useState<{ dag: number | null; sok: string; alla: boolean; vald: string | null }>({ dag: null, sok: '', alla: false, vald: null })
  // Varje gång bytet öppnas börjar man om.
  if (vy.dag !== dag) {
    setVy({ dag, sok: '', alla: false, vald: null })
    setSvar(null)
  }
  const rakna = useEffectEvent(async (dag: number): Promise<Svar> => {
    const egna = [dag, nastaDag(dagar, dag)?.dag].flatMap((n) => linjer.filter((l) => l.dag.dag === n))
    const punkter = egna.flatMap((l) => [l.linje[0], l.linje[l.linje.length - 1]])
    const [nat, leder] = await Promise.all([hamtaNat(punkter, dagarnasLeder(dagar)), hamtaLeder()])
    const val = bytesval(nat, dagar, linjer, dag)
    return val ? { lage: 'klar', val, nat, kanda: new Set(leder.map((l) => l.namn)) } : { lage: 'fel' }
  })
  useEffect(() => {
    if (dag === null) return
    let aktuell = true
    rakna(dag).then(
      (s) => aktuell && setSvar({ dag, svar: s }),
      () => aktuell && setSvar({ dag, svar: { lage: 'fel' } }),
    )
    return () => {
      aktuell = false
    }
  }, [dag])

  const klar = svar && svar.dag === dag && svar.svar.lage === 'klar' ? svar.svar : null
  const traffar = useMemo(() => klar?.val.val.filter((v) => allaOrdFinns(`${v.plats.ort} ${v.plats.namn}`, vy.sok)) ?? [], [klar, vy.sok])
  const synliga = useMemo(() => (vy.alla ? traffar : traffar.slice(0, FORST)), [traffar, vy.alla])
  if (dag === null) return null
  return {
    lage: klar ? 'klar' : svar?.dag === dag ? 'fel' : 'laddar',
    val: klar?.val ?? null,
    sok: vy.sok,
    setSok: (sok) => setVy((v) => ({ ...v, sok, alla: false })),
    synliga,
    fler: traffar.length - synliga.length,
    visaFler: () => setVy((v) => ({ ...v, alla: true })),
    vald: klar?.val.val.find((v) => v.id === vy.vald) ?? null,
    valj: (val) => setVy((v) => ({ ...v, vald: val?.id ?? null })),
    rader: (val) => (klar ? bytesrader(klar.nat, dagar, dag, val, klar.kanda) : []),
  }
}
