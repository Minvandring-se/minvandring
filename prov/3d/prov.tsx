// Provsidan för Visa i 3D: Etapper med en påhittad tur, utan inloggning och databas. Den följer aldrig med i appen.
// ?valj=Jämtlandstriangeln visar leden som i Ny tur, ?adress=?dag=3 börjar på en dag och ?avresa=2027-01-10 sätter datum.
// ?led=Kungsleden&dagar=5 väljer led, och ?rita=[[17.1,67.2],[17.2,67.3]] visar en egen ritad dag i stället.
import { StrictMode, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, useLocation, useNavigate } from 'react-router'
import '@fontsource-variable/familjen-grotesk/wght.css'
import '@/index.css'
import type { Etapp, Tur } from '@/lib/typer'
import { useLedplan } from '@/moduler/turer/hookar/useLedplan'
import { useTurlinjer } from '@/moduler/turer/hookar/useTurrutt'
import { Etappvy } from '@/moduler/turer/komponenter/Etappvy'
import { LedPaKartan } from '@/moduler/turer/komponenter/LedPaKartan'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { ValdLed } from '@/moduler/turer/komponenter/ValdLed'
import { etappdagar, etappsumma } from '@/moduler/turer/logik/etapper'
import { etapprader, foreslaNatter, helaLeden, plandagar, startstallen } from '@/moduler/turer/logik/ledplan'

const fragan = new URLSearchParams(location.search)
const ritad = fragan.get('rita')
const LEDER: Record<string, number> = { Padjelantaleden: 8, Jämtlandstriangeln: 4, 'Dag Hammarskjöldsleden': 5 }
const inget = async () => null

// eslint-disable-next-line react/only-export-components
function Prov() {
  const [led, setLed] = useState(fragan.get('led') ?? 'Padjelantaleden')
  const [etapper, setEtapper] = useState<Etapp[]>([])
  const [fore, setFore] = useState<{ etapper: Etapp[]; text: string } | null>(null)
  const plan = useLedplan(led).lage
  useEffect(() => {
    if (ritad) {
      const linje = JSON.parse(ritad) as [number, number][]
      setEtapper([{ id: '1', tur_id: 't', dag: 1, fran: 'Lägret', till: 'Sjön', km: 9, natt: null, boende: 'talt', bokad: false, notering: null, linje, led: null } as unknown as Etapp])
      return
    }
    if (plan?.lage !== 'klar') return
    // ?fran=Vakkotavare&till=Kvikkjokk visar en del av leden.
    const ort = (namn: string) => startstallen(plan.plan).find((s) => s.ort.startsWith(fragan.get(namn) ?? '-'))
    const [start, slut] = [ort('fran'), ort('till')]
    const hela = start && slut ? { start, slut } : helaLeden(plan.plan)
    const rader = etapprader(plan.plan, plandagar(plan.plan, hela, foreslaNatter(plan.plan, hela, Number(fragan.get('dagar') ?? LEDER[led] ?? 5), 'stuga')), [])
    setEtapper(rader.map((r, i) => ({ ...r, id: String(i), tur_id: 't' }) as Etapp))
  }, [plan, led])
  const dagar = useMemo(() => etappdagar(etapper.length, etapper), [etapper])
  const { linjer } = useTurlinjer(dagar)
  const tur = { id: 't', namn: 'Prov', dagar: dagar.length, avresa: fragan.get('avresa'), hemkomst: null } as unknown as Tur
  const spara = async (a: { rader: readonly Partial<Etapp>[]; dagar?: number; taBort?: readonly number[] }, text: string) => {
    const nya = new Map(etapper.map((e) => [e.dag, e]))
    for (const r of a.rader) nya.set(r.dag!, { ...nya.get(r.dag!), ...r, id: String(r.dag), tur_id: 't' } as Etapp)
    for (const d of a.taBort ?? []) nya.delete(d)
    setFore({ etapper, text })
    setEtapper([...nya.values()].sort((x, y) => x.dag - y.dag))
    return null
  }
  return (
    <main className="mx-auto max-w-6xl p-4 lg:p-8">
      <div className="mb-4 flex flex-wrap gap-2">
        {Object.keys(LEDER).map((l) => (
          <button
            key={l}
            aria-pressed={l === led}
            className="min-h-11 rounded-knapp border border-kontroll px-4 font-bold hover:bg-muted aria-pressed:bg-primary-soft"
            onClick={() => {
              if (l === led) return
              setEtapper([])
              setFore(null)
              setLed(l)
            }}
          >
            {l}
          </button>
        ))}
      </div>
      {linjer.length > 0 && (
        <Etappvy
          tur={tur}
          dagar={dagar}
          linjer={linjer}
          summa={etappsumma(dagar)}
          kanAndra
          harHund={fragan.has('hund')}
          angra={fore && { text: fore.text, sekunder: 20, onAngra: () => { setEtapper(fore.etapper); setFore(null) } }}
          onAndraRutten={() => {}}
          onRitaDag={() => {}}
          onSpara={inget}
          onTaBort={async () => false}
          onSparaRader={(rader, text) => spara({ rader }, text)}
          onSparaAndring={spara}
          onSparaNatt={inget}
          nyDag={null}
        />
      )}
    </main>
  )
}

/** ?karta=Padjelantaleden visar leden som från Hitta. */
// eslint-disable-next-line react/only-export-components
function Hitta() {
  const karta = useDetaljParam('karta')
  return karta.id ? <LedPaKartan adress={karta.id} /> : <button onClick={() => karta.oppna(fragan.get('karta')!)}>Öppna leden</button>
}

/** Adressen i appen, för proven, och webbläsarens bakåtknapp. */
// eslint-disable-next-line react/only-export-components
function Adress() {
  const { search } = useLocation()
  const navigate = useNavigate()
  return <button hidden data-adress={search} data-bakat onClick={() => navigate(-1)} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MemoryRouter initialEntries={[`/${fragan.get('adress') ?? ''}`]}>
      <Adress />
      {fragan.has('karta') ? <Hitta /> : fragan.has('valj') ? <ValdLed led={fragan.get('valj')!} /> : <Prov />}
    </MemoryRouter>
  </StrictMode>,
)
