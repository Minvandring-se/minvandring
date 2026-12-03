import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Maltidskolumn, type Maltidsatgarder } from '@/moduler/mat/komponenter/Maltidskolumn'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { Bricka } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { formateraKcal, MALTIDER, type Matdag, type Naring } from '@/moduler/mat/logik/mat'
import { dagsstatus, knappdatum, RESERVTEXT } from '@/moduler/mat/logik/matsedel'
import { etapprubrik, kmFran, kmText, nattText, useEtapper, useTur } from '@/moduler/turer'
import { arstidFor, arstidsbild } from '@/lib/arstid'
import type { Maltid } from '@/lib/typer'
import { cn } from '@/lib/utils'

/** Det som står på knappen för en annan dag: "Lördag 5 dec" när turen har datum, annars dagens namn. */
function dagknapp(dag: Matdag, datum: string | null): string {
  return datum ? knappdatum(datum) : dag.namn
}

/** Piltangenterna byter dag, men inte när man skriver i ett fält eller när en annan dialog ligger ovanpå. */
function usePiltangenter(fore: (() => void) | null, efter: (() => void) | null) {
  const senaste = useRef({ fore, efter })
  useEffect(() => {
    senaste.current = { fore, efter }
  })
  useEffect(() => {
    function tangent(e: KeyboardEvent) {
      // Alt+pil är bakåt och framåt i webbläsaren, och de andra tangenterna gör annat. De ska vara som de är.
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return
      const mal = e.target as HTMLElement
      if (mal.closest('input, textarea, select, [contenteditable="true"]') || document.querySelectorAll('dialog[open]').length > 1) return
      const gor = e.key === 'ArrowLeft' ? senaste.current.fore : senaste.current.efter
      if (!gor) return
      e.preventDefault()
      gor()
    }
    document.addEventListener('keydown', tangent)
    return () => document.removeEventListener('keydown', tangent)
  }, [])
}

/**
 * Hela dagen i en ruta mitt på skärmen: ett huvud som turens, med årstidsbilden bakom rubriken och etiketter för sträcka,
 * natt och energi, knappar och piltangenter för föregående och nästa dag, och de fyra måltiderna i var sin kolumn med
 * kompakta rader. Rutan tar det mesta av skärmen, och en vanlig dag ryms utan att rulla vid 1280 × 800. Öppnas med ?dagen=2, och med ?dagen=2-lunch är lunchen markerad.
 */
export function Dagvy({
  dagar,
  dag,
  maltid,
  data,
  datum,
  perPortion,
  ingredienser,
  atgarder,
  utfalld,
  markerad,
  onUtfall,
  fot,
  energi = null,
  meddelande = '',
  aterfokus,
  onByt,
  onStang,
}: {
  dagar: readonly Matdag[]
  dag: Matdag
  /** Måltiden man öppnade dagen från, eller null. */
  maltid: Maltid | null
  data: Matsedelsdata
  datum: (dag: Matdag) => string | null
  perPortion: ReadonlyMap<string, Naring>
  ingredienser: ReadonlyMap<string, readonly string[]>
  atgarder: Maltidsatgarder
  utfalld: string | null
  markerad: string | null
  onUtfall: (nyckel: string | null) => void
  /** Ångra efter Ta bort. */
  fot?: ReactNode
  /** Energin per person för dagen, i snitt. minst när någon rätt saknar energi. */
  energi?: { kcal: number; minst: boolean } | null
  /** Läses upp av skärmläsare, till exempel att en rätt togs bort. */
  meddelande?: string
  aterfokus: () => HTMLElement | null
  onByt: (dag: Matdag) => void
  onStang: () => void
}) {
  const { tur } = useTur()
  const { lage } = useEtapper(tur.id)
  const i = dagar.findIndex((d) => d.dag === dag.dag)
  const fore = i > 0 ? dagar[i - 1] : null
  const efter = i < dagar.length - 1 ? dagar[i + 1] : null
  usePiltangenter(fore && (() => onByt(fore)), efter && (() => onByt(efter)))
  const etapp = !dag.reserv && lage.lage === 'klar' ? (lage.etapper.find((e) => e.dag === dag.dag) ?? null) : null
  const km = kmFran(etapp?.km)
  const status = dag.reserv ? null : dagsstatus(dag, data)
  // Ungefärlig energi, avrundad till hundratal. Saknas energi för någon rätt står det "minst".
  const kcal = energi && energi.kcal > 0 ? `${energi.minst ? 'Minst' : 'Cirka'} ${formateraKcal(Math.round(energi.kcal / 100) * 100)} per person` : null
  const etiketter = [km !== null ? kmText(km) : null, nattText(etapp), kcal].filter((d): d is string => !!d)
  const text = datum(dag)
  const rubrik = text ? `${dag.namn}, ${text}` : dag.namn
  // Knappen finns alltid och går att fokusera också vid turens första och sista dag (aria-disabled i stället för
  // disabled), så att fokus inte försvinner när man bläddrar dit.
  const pilknapp = (d: Matdag | null, riktning: 'fore' | 'efter') => (
    <Button variant="outline" aria-disabled={!d || undefined} onClick={() => d && onByt(d)} className={cn('shrink-0', !d && 'cursor-default opacity-40 hover:bg-transparent')}>
      {riktning === 'fore' && <ChevronLeft className="size-4" aria-hidden />}
      {d ? (
        <>
          <span className="sr-only">{riktning === 'fore' ? 'Föregående dag: ' : 'Nästa dag: '}</span>
          {dagknapp(d, datum(d))}
        </>
      ) : riktning === 'fore' ? (
        'Första dagen'
      ) : (
        'Sista dagen'
      )}
      {riktning === 'efter' && <ChevronRight className="size-4" aria-hidden />}
    </Button>
  )
  return (
    <Panel
      mitten
      stor
      etikett={rubrik}
      aterfokus={aterfokus}
      onStang={onStang}
      fot={fot}
      rubrik={
        <div className="space-y-3">
          {/* Som turens huvud: bilden till höger och den mörkgröna ytan som tonar in från vänster, med texten i ljust. */}
          <div className="relative flex min-h-[120px] flex-col justify-center gap-2 overflow-hidden rounded-ruta bg-yta-stark px-5 py-4 text-yta-stark-foreground">
            <img {...arstidsbild(arstidFor(tur.avresa))} sizes="80rem" alt="" className="absolute inset-y-0 right-0 h-full w-3/4 object-cover" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-yta-stark from-35% to-transparent" />
            <div className="relative space-y-2">
              <h2 aria-live="polite" className="text-2xl first-letter:uppercase lg:text-[1.75rem]">
                {rubrik}
              </h2>
              {etapprubrik(etapp) && <p className="text-sm text-yta-stark-muted">{etapprubrik(etapp)}</p>}
              {dag.reserv && <p className="text-sm text-yta-stark-muted">{RESERVTEXT}</p>}
              <ul aria-label="Om dagen" className="flex flex-wrap gap-1.5">
                {etiketter.map((t) => (
                  <li key={t} className="rounded-full bg-yta-stark-linje px-2.5 py-0.5 text-xs font-medium">
                    {t}
                  </li>
                ))}
                {status && (
                  <li>
                    <Bricka ton={status.klar ? 'gron' : 'rost'}>{status.text}</Bricka>
                  </li>
                )}
              </ul>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            {pilknapp(fore, 'fore')}
            {pilknapp(efter, 'efter')}
          </div>
        </div>
      }
    >
      <p role="status" className="sr-only">
        {meddelande}
      </p>
      <div className="grid gap-2.5 sm:grid-cols-2 lg:min-h-[52dvh] lg:grid-cols-4">
        {MALTIDER.map(({ nyckel }) => (
          <Maltidskolumn
            key={nyckel}
            dag={dag}
            maltid={nyckel}
            data={data}
            perPortion={perPortion}
            ingredienser={ingredienser}
            atgarder={atgarder}
            utfalld={utfalld}
            markerad={markerad}
            onUtfall={onUtfall}
            vald={maltid === nyckel}
          />
        ))}
      </div>
    </Panel>
  )
}

/** Raden efter Ta bort: vad som togs bort och Ångra. */
export function Angra({ namn, onAngra, sparar }: { namn: string; onAngra: () => void; sparar: boolean }) {
  return (
    <p className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
      <span className="min-w-0 wrap-anywhere">{namn} togs bort.</span>
      <Button variant="outline" disabled={sparar} onClick={onAngra}>
        {sparar ? 'Lägger tillbaka …' : 'Ångra'}
      </Button>
    </p>
  )
}
