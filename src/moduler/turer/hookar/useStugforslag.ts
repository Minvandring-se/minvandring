import { useEffect, useEffectEvent, useState } from 'react'
import { hamtaLeder } from '@/moduler/turer/hookar/hamtaKartlager'
import { dagarnasLeder, hamtaNat } from '@/moduler/turer/hookar/useLedplan'
import { bytesrader, bytesval, garAttByta, type Bytesrad, type Stugval } from '@/moduler/turer/logik/bytstuga'
import type { Etappdag } from '@/moduler/turer/logik/etapper'
import { avstandKm, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'
import type { Natplats } from '@/moduler/turer/logik/lednat'
import { bytesforslag, stugforslag, type Stugforslag } from '@/moduler/turer/logik/stugaitur'

/** Dagen som kan sluta i stugan om man ritar vägen dit själv. */
export interface Egenvag {
  dag: number
  fran: Natplats
  val: Stugval
  rader: Bytesrad[]
}

export type Stugforslagslage = { lage: 'laddar' } | { lage: 'fel' } | { lage: 'klar'; forslag: Stugforslag[]; egen: Egenvag | null }

/** Hur man kan gå till en stuga som turen inte stannar vid, eller med byt vilka stugor man kan sova i i stället den dagen. */
export function useStugforslag(dagar: readonly Etappdag[], linjer: readonly Dagslinje[], punkt: Punkt, byt: number | null): Stugforslagslage {
  const nyckel = `${punkt.join()} ${byt ?? ''}`
  const [svar, setSvar] = useState<{ nyckel: string; svar: Stugforslagslage } | null>(null)
  const rakna = useEffectEvent(async (): Promise<Stugforslagslage> => {
    const andar = linjer.flatMap((l) => [l.linje[0], l.linje[l.linje.length - 1]])
    const [nat, leder] = await Promise.all([hamtaNat([...andar, punkt], dagarnasLeder(dagar)), hamtaLeder()])
    const kanda = new Set(leder.map((l) => l.namn))
    if (byt !== null) return { lage: 'klar', forslag: bytesforslag(nat, dagar, linjer, byt, kanda), egen: null }
    const forslag = stugforslag(nat, dagar, linjer, punkt, kanda)
    if (forslag.length > 0) return { lage: 'klar', forslag, egen: null }
    // Går ingen led dit kan man rita vägen själv, från dagen som börjar närmast.
    const egna = linjer.flatMap((l): Egenvag[] => {
      const { dag } = l.dag
      if (!garAttByta(dagar, linjer, dag)) return []
      const byte = bytesval(nat, dagar, linjer, dag)
      const val = byte?.val.find((v) => v.utanLed && avstandKm(v.plats.punkt, punkt) < 0.8)
      return byte && val ? [{ dag, fran: byte.fran, val, rader: bytesrader(nat, dagar, dag, val, kanda) }] : []
    })
    return { lage: 'klar', forslag, egen: egna.sort((a, b) => a.val.vag.langd - b.val.vag.langd)[0] ?? null }
  })
  useEffect(() => {
    let aktuell = true
    rakna().then(
      (s) => aktuell && setSvar({ nyckel, svar: s }),
      () => aktuell && setSvar({ nyckel, svar: { lage: 'fel' } }),
    )
    return () => {
      aktuell = false
    }
  }, [nyckel])
  return svar && svar.nyckel === nyckel ? svar.svar : { lage: 'laddar' }
}
