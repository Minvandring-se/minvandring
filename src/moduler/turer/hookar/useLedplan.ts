import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { hamtaAndnamn, hamtaHojder, hamtaLeder, hamtaNatfil, hamtaPlatser, hamtaRuta, hamtaRutor } from '@/moduler/turer/hookar/hamtaKartlager'
import { arVila, type Etappdag } from '@/moduler/turer/logik/etapper'
import type { Dagslinje, Punkt } from '@/moduler/turer/logik/karta'
import { packaUppHojder } from '@/moduler/turer/logik/ledhojd'
import { byggNat, natlinjerForDagar, rutorRunt, type Nat } from '@/moduler/turer/logik/lednat'
import { ledlinjerForDagar, skapaLedplan, startstallen, type Ledplan } from '@/moduler/turer/logik/ledplan'
import { platsSomHeter } from '@/moduler/turer/logik/platsnamn'
import { ledvag } from '@/moduler/turer/logik/ledvag'

/**
 * saknas: ingen led heter så. delas-inte: leden har flera vägar, eller är en runda utan namngivna ställen, så den går inte
 * att dela på dagar. Rundan har ändå en plan, så att den går att visa på kartan.
 */
export type Ledplanlage = { lage: 'laddar' } | { lage: 'fel' } | { lage: 'saknas' } | { lage: 'delas-inte'; plan: Ledplan | null } | { lage: 'klar'; plan: Ledplan }

// En led räknas fram en gång per sidladdning. Ett fel sparas inte, så att det går att försöka igen.
const rakna = new Map<string, Promise<Ledplanlage>>()

async function hamta(namn: string): Promise<Ledplanlage> {
  const led = (await hamtaLeder()).find((l) => l.namn === namn)
  if (!led) return { lage: 'saknas' }
  // Går namnen på ändarna inte att hämta heter de efter väderstrecken.
  const [filer, andar] = await Promise.all([Promise.all(led.rutor.map(async (ruta) => ({ ruta, fil: await hamtaRuta(ruta) }))), hamtaAndnamn(led).catch(() => [])])
  const vag = ledvag(filer, namn)
  const plan = vag && skapaLedplan(namn, vag, andar)
  // En runda utan ett enda namngivet ställe har ingenstans att börja.
  return plan && startstallen(plan).length > 0 ? { lage: 'klar', plan } : { lage: 'delas-inte', plan }
}

/** Leden med platserna längs vägen, en gång per sidladdning. */
export function hamtaLedplan(namn: string): Promise<Ledplanlage> {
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

/** Så långt runt punkterna hämtas nätet, så att en dag åt vilket håll som helst ryms. */
const RUNT_KM = 40

const naten = new Map<string, Promise<Nat>>()

/** Nätet av leder runt punkterna, med planerna för lederna turen går längs. Räknas en gång för samma område. */
export function hamtaNat(punkter: readonly Punkt[], leder: readonly string[]): Promise<Nat> {
  return (async () => {
    const rutor = rutorRunt(punkter, RUNT_KM, await hamtaRutor())
    const nyckel = [...rutor, ...leder].join('\n')
    const finns = naten.get(nyckel)
    if (finns) return finns
    const ny = (async () => {
      const [filer, planer, hojder] = await Promise.all([
        // Utan höjderna vet vi inte var det går båt, så ett fel där är ett fel för hela nätet.
        Promise.all(rutor.map(async (ruta) => ({ ruta, fil: await hamtaRuta(ruta), nat: await hamtaNatfil(ruta) }))),
        Promise.all(leder.map((l) => hamtaLedplan(l))),
        Promise.all(leder.map((l) => hamtaHojder(l).catch(() => null))),
      ])
      return byggNat(
        filer,
        planer.flatMap((p) => (p.lage === 'klar' ? [p.plan] : [])),
        new Map(hojder.flatMap((h) => (h ? [[h.led, packaUppHojder(h.hojder)] as const] : []))),
      )
    })()
    naten.set(nyckel, ny)
    ny.catch(() => naten.delete(nyckel))
    return ny
  })()
}

/** Lederna som dagarna följer. */
export function dagarnasLeder(dagar: readonly Etappdag[]): string[] {
  return [...new Set(dagar.flatMap((d) => (d.etapp?.led && !d.etapp.linje ? [d.etapp.led] : [])))].sort()
}

/** Dagarnas linjer: längs sin led när platserna ligger på den, annars i nätet av leder runt turen. */
async function raknaLinjer(dagar: readonly Etappdag[]): Promise<Dagslinje[]> {
  const leder = dagarnasLeder(dagar)
  const lagen = await Promise.all(leder.map((n) => hamtaLedplan(n).catch((): Ledplanlage => ({ lage: 'fel' }))))
  const efterLed = lagen.flatMap((s) => (s.lage === 'klar' ? ledlinjerForDagar(s.plan, dagar) : []))
  const klara = new Set(efterLed.filter((l) => !l.gissad).map((l) => l.dag.dag))
  const kvar = dagar.filter((d) => d.etapp?.led && !d.etapp.linje && !arVila(d.etapp) && !klara.has(d.dag))
  if (kvar.length === 0) return efterLed
  // En gissad dag visas ändå när nätet inte går att hämta eller inte har någon väg.
  const iNatet = await (async () => {
    let punkter = efterLed.flatMap((l) => [l.linje[0], l.linje[l.linje.length - 1]])
    if (punkter.length === 0) {
      // Ingen dag ligger på sin led. Då letar vi efter platserna med namnet.
      const platser = await hamtaPlatser()
      punkter = kvar.flatMap((d) => [d.etapp?.fran, d.etapp?.till].flatMap((n) => {
        const plats = n ? platsSomHeter(platser, n, null) : null
        return plats ? [plats.punkt] : []
      }))
    }
    return punkter.length > 0 ? natlinjerForDagar(await hamtaNat(punkter, leder), kvar, punkter[0], new Set(efterLed.filter((l) => l.gissad === 'km').map((l) => l.dag.dag))) : []
  })().catch(() => [])
  const funna = new Set(iNatet.map((l) => l.dag.dag))
  return [...efterLed.filter((l) => !funna.has(l.dag.dag)), ...iNatet]
}

/**
 * Linjerna för dagarna som är planerade efter en led, räknade ur kartlagret. De visas bara och får aldrig sparas i
 * turen (docs/kartlager.md). Går en led inte att hämta visas dagarna utan linje. laddar är sant tills alla är hämtade,
 * och under tiden visas de förra linjerna.
 */
export function useLedlinjerLage(dagar: readonly Etappdag[]): { linjer: Dagslinje[]; laddar: boolean } {
  const nyckel = dagarnasLeder(dagar).length === 0 ? '' : JSON.stringify(dagar.map((d) => [d.dag, d.etapp?.led, !!d.etapp?.linje, d.etapp?.fran, d.etapp?.till, d.etapp?.natt, d.etapp?.km]))
  const [svar, setSvar] = useState<{ nyckel: string; linjer: Dagslinje[] }>({ nyckel: '', linjer: [] })
  const rakna = useEffectEvent(() => raknaLinjer(dagar))
  useEffect(() => {
    if (!nyckel) return
    let aktuell = true
    rakna().then(
      (linjer) => aktuell && setSvar({ nyckel, linjer }),
      () => aktuell && setSvar({ nyckel, linjer: [] }),
    )
    return () => {
      aktuell = false
    }
  }, [nyckel])
  // Linjerna räknas bara om när platserna ändras, men bokningen och resten av dagen är alltid den senaste.
  const linjer = useMemo(
    () => (nyckel === '' ? [] : svar.linjer.flatMap((l) => dagar.filter((d) => d.dag === l.dag.dag && d.etapp?.led && !d.etapp.linje).map((dag) => ({ ...l, dag })))),
    [svar, dagar, nyckel],
  )
  return { linjer, laddar: nyckel !== '' && svar.nyckel !== nyckel }
}

export function useLedlinjer(dagar: readonly Etappdag[]): Dagslinje[] {
  return useLedlinjerLage(dagar).linjer
}
