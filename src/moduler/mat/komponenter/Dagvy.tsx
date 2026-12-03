import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Maltidskolumn, type Maltidsatgarder } from '@/moduler/mat/komponenter/Maltidskolumn'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { Bricka } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { formateraKcal, HUVUDMALTIDER, MALTIDER, type Matdag, type Naring } from '@/moduler/mat/logik/mat'
import { dagsstatus, knappdatum, tomTur } from '@/moduler/mat/logik/matsedel'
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
 * kompakta rader. Rutan är nästan hela skärmen oavsett antal rätter, och kolumnerna fyller höjden. Öppnas med ?dagen=2, och med ?dagen=2-lunch är lunchen markerad.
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
  utfalld: ReadonlySet<string>
  markerad: string | null
  onUtfall: (nyckel: string) => void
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
  const status = dag.reserv || tomTur(data) ? null : dagsstatus(dag, data)
  // Energin per person, avrundad till hundratal. Saknar någon rätt energi eller är en huvudmåltid tom är det ett minsta
  // värde, avrundat nedåt, aldrig "cirka".
  const tomHuvud = !dag.reserv && HUVUDMALTIDER.some((m) => !data.maltider.some((r) => r.dag === dag.dag && r.maltid === m && data.uppslag.ratter.has(r.ratt_id)))
  const minst = !!energi && (energi.minst || tomHuvud)
  const kcal = energi && energi.kcal > 0 ? `${minst ? 'Minst' : 'Cirka'} ${formateraKcal((minst ? Math.floor : Math.round)(energi.kcal / 100) * 100)} per person` : null
  const etiketter = [km !== null ? kmText(km) : null, nattText(etapp), kcal].filter((d): d is string => !!d)
  const text = datum(dag)
  const rubrik = text ? `${dag.namn}, ${text}` : dag.namn
  // Knappen finns alltid och går att fokusera också vid turens första och sista dag (aria-disabled i stället för
  // disabled), så att fokus inte försvinner när man bläddrar dit.
  const pilknapp = (d: Matdag | null, riktning: 'fore' | 'efter') => (
    <Button variant="ljus" aria-disabled={!d || undefined} onClick={() => d && onByt(d)} className={cn('shrink-0 px-4', !d && 'cursor-default opacity-60 hover:bg-yta-stark-foreground')}>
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
      hog
      etikett={rubrik}
      aterfokus={aterfokus}
      onStang={onStang}
      fot={fot}
      rubrik={
        <div>
          {/* Som turens huvud: bilden till höger och den mörkgröna ytan som tonar in från vänster, med texten i ljust.
              En reservdag har i stället en dämpad blågrå yta utan bild, så att den syns som reserv.
              Knapparna för föregående och nästa dag ligger uppe till höger i bandet. */}
          <div
            className={cn(
              'relative flex min-h-[120px] flex-wrap items-start justify-between gap-3 overflow-hidden rounded-ruta px-5 py-4',
              dag.reserv ? 'border border-dashed border-reserv-linje bg-reserv text-reserv-foreground' : 'bg-yta-stark text-yta-stark-foreground',
            )}
          >
            {!dag.reserv && (
              <>
                <img {...arstidsbild(arstidFor(tur.avresa))} sizes="80rem" alt="" className="absolute inset-y-0 right-0 h-full w-3/4 object-cover" />
                <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-yta-stark from-35% to-transparent" />
              </>
            )}
            <div className="relative min-w-0 flex-1 space-y-2 self-center">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 aria-live="polite" className="text-2xl first-letter:uppercase lg:text-[1.75rem]">
                  {rubrik}
                </h2>
                {dag.reserv && <span className="rounded-full bg-reserv-soft px-2.5 py-0.5 text-xs font-semibold">Reserv</span>}
              </div>
              {etapprubrik(etapp) && <p className="text-sm text-yta-stark-muted">{etapprubrik(etapp)}</p>}
              {dag.reserv && <p className="text-sm text-reserv-muted">Äts bara om turen drar ut</p>}
              <ul aria-label="Om dagen" className="flex flex-wrap gap-1.5">
                {etiketter.map((t) => (
                  <li key={t} className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium', dag.reserv ? 'bg-reserv-soft' : 'bg-yta-stark-linje')}>
                    {t}
                  </li>
                ))}
                {/* Klar står som de andra etiketterna med en bock, så att den syns på den mörkgröna ytan i båda lägena. */}
                {status &&
                  (status.klar ? (
                    <li className="flex items-center gap-1 rounded-full bg-yta-stark-linje px-2.5 py-0.5 text-xs font-medium">
                      <Check className="size-3.5" aria-hidden />
                      {status.text}
                    </li>
                  ) : (
                    <li>
                      <Bricka ton="rost">{status.text}</Bricka>
                    </li>
                  ))}
              </ul>
            </div>
            <div className="relative flex shrink-0 gap-2">
              {pilknapp(fore, 'fore')}
              {pilknapp(efter, 'efter')}
            </div>
          </div>
        </div>
      }
    >
      <p role="status" className="sr-only">
        {meddelande}
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:min-h-full lg:grid-cols-4">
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
