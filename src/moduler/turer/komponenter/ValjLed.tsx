import { ChevronRight, FileUp, Map as Kartikon, PencilLine, Spline, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { hamtaLeder } from '@/moduler/turer/hookar/hamtaKartlager'
import type { Plats } from '@/moduler/turer/hookar/sokPlats'
import { OrtSok } from '@/moduler/turer/komponenter/OrtSok'
import type { Ledstracka } from '@/moduler/turer/logik/strackor'
import { ledforslag, type Ledpost } from '@/moduler/turer/logik/kartlager'

/** Sättet man planerar på, när man inte söker fram en led. */
export type Planval = 'karta' | 'sjalv' | 'rita' | 'gpx'

const VAL: readonly { val: Planval; ikon: LucideIcon; rubrik: string; text: string }[] = [
  { val: 'karta', ikon: Kartikon, rubrik: 'Välj på kartan', text: 'Se lederna och stugorna, och tryck på leden ni vill gå.' },
  { val: 'sjalv', ikon: PencilLine, rubrik: 'Fyll i själva', text: 'Skriv var ni börjar och slutar varje dag och hur långt det är.' },
  { val: 'rita', ikon: Spline, rubrik: 'Rita en egen väg', text: 'För er som går utanför lederna. Ni får sträckan och höjdkurvan.' },
  { val: 'gpx', ikon: FileUp, rubrik: 'Läs in en GPX-fil', text: 'Har ni vägen från en klocka eller en kartapp fördelas den på dagarna.' },
]

/** Början när turen inte har några etapper än: en fråga, ett sökfält och fyra andra sätt att komma igång. */
export function ValjLed({ destination, onLed, onPlats, onVal }: { destination: string | null; onLed: (led: Ledpost, stracka?: Ledstracka) => void; onPlats: (plats: Plats) => void; onVal: (val: Planval) => void }) {
  const [leder, setLeder] = useState<Ledpost[]>([])
  useEffect(() => {
    let aktuell = true
    // Går lederna inte att hämta visas inga förslag, men resten fungerar.
    hamtaLeder().then(
      (l) => aktuell && setLeder(l),
      () => {},
    )
    return () => {
      aktuell = false
    }
  }, [])
  const forslag = ledforslag(leder, destination)

  return (
    <div className="mx-auto max-w-2xl space-y-8 py-2 sm:py-6">
      <div className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-[1.9rem] leading-[1.08] text-balance lg:text-[2.5rem]">Var ska ni gå?</h2>
          <p className="text-pretty text-muted-foreground">Sök fram en led eller två stugor på samma led, så delar vi upp den på dagar med stugor, sträckor och höjdmeter.</p>
        </div>
        <OrtSok doldEtikett onValjLed={onLed} onValjStracka={onLed} onValj={onPlats} />
        {forslag.length > 0 && (
          <div role="group" aria-label="Förslag på leder" className="flex flex-wrap gap-2">
            {forslag.map((l) => (
              <Button key={l.namn} variant="outline" onClick={() => onLed(l)}>
                {l.namn}
              </Button>
            ))}
          </div>
        )}
      </div>
      <section aria-labelledby="andra-satt" className="space-y-2">
        <h3 id="andra-satt" className="text-lg">
          Eller börja så här
        </h3>
        <ul className="divide-y divide-border overflow-hidden rounded-yta border border-border bg-card">
          {VAL.map(({ val, ikon: Ikon, rubrik, text }) => (
            <li key={val}>
              <button
                type="button"
                onClick={() => onVal(val)}
                className="flex min-h-16 w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <Ikon className="size-6 shrink-0 text-primary" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{rubrik}</span>
                  <span className="block text-sm text-pretty text-muted-foreground">{text}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
