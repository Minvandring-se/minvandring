import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { dagarnasLeder, hamtaNat } from '@/moduler/turer/hookar/useLedplan'
import { hamtaLeder } from '@/moduler/turer/hookar/hamtaKartlager'
import { bytesrader, bytesval, delningar, nastaDag, type Bytesrad, type Bytesval, type Delning, type Stugval } from '@/moduler/turer/logik/bytstuga'
import { bytOchDela, type Turandring } from '@/moduler/turer/logik/dagval'
import { nyDag, type Etappdag } from '@/moduler/turer/logik/etapper'
import type { Dagslinje } from '@/moduler/turer/logik/karta'
import type { Nat } from '@/moduler/turer/logik/lednat'
import { allaOrdFinns } from '@/lib/sok'

/** Så många stugor visas innan man trycker på Visa fler. */
const FORST = 6

type Svar = { lage: 'fel' } | { lage: 'klar'; val: Bytesval; nat: Nat; kanda: ReadonlySet<string> }

/** En lång dag som går att dela i två. */
export interface Delbar {
  dag: number
  val: Delning[]
  /** Dagarna att spara när man sover där. */
  andring: (delning: Delning) => (Turandring & { bokningar: number[] }) | null
}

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
  /** Dagen eller nästa dag, den längsta, när den blir lång med den valda stugan och det finns stugor på vägen. */
  delbar: Delbar | null
}

/** Den längsta av dagen och nästa dag som går att dela, om man väljer stugan. */
function raknaDelbar({ nat, kanda, val }: Extract<Svar, { lage: 'klar' }>, vald: Stugval, dagar: readonly Etappdag[], dag: number): Delbar | null {
  if (!nyDag(dagar)) return null
  const efter = nastaDag(dagar, dag)
  const langa = [
    { dag, fran: val.fran, till: vald.plats, langd: vald.vag.langd },
    ...(efter && val.nasta && vald.nasta ? [{ dag: efter.dag, fran: vald.plats, till: val.nasta, langd: vald.nasta.langd }] : []),
  ].sort((a, b) => b.langd - a.langd)
  for (const d of langa) {
    const ut = delningar(nat, d.fran, d.till, d.langd)
    if (ut.length > 0) return { dag: d.dag, val: ut, andring: (delning) => bytOchDela(nat, dagar, bytesrader(nat, dagar, dag, vald, kanda), d.dag, delning, kanda) }
  }
  return null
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
  const vald = klar?.val.val.find((v) => v.id === vy.vald) ?? null
  const delbar = useMemo(() => (klar && vald && !vald.utanLed && dag !== null ? raknaDelbar(klar, vald, dagar, dag) : null), [klar, vald, dagar, dag])
  if (dag === null) return null
  return {
    lage: klar ? 'klar' : svar?.dag === dag ? 'fel' : 'laddar',
    val: klar?.val ?? null,
    sok: vy.sok,
    setSok: (sok) => setVy((v) => ({ ...v, sok, alla: false })),
    synliga,
    fler: traffar.length - synliga.length,
    visaFler: () => setVy((v) => ({ ...v, alla: true })),
    vald,
    delbar,
    valj: (val) => setVy((v) => ({ ...v, vald: val?.id ?? null })),
    rader: (val) => (klar ? bytesrader(klar.nat, dagar, dag, val, klar.kanda) : []),
  }
}
