import { Check, ChevronLeft, ChevronRight, CopyPlus, Undo2 } from 'lucide-react'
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
 * kompakta rader, och under dem Hela turen som ett smalt band. Rutan är nästan hela skärmen oavsett antal rätter, och kolumnerna fyller höjden. Öppnas med ?dagen=2, och med ?dagen=2-lunch är lunchen markerad.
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
  band,
  onKopiera,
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
  /** Hela turen som ett smalt band under måltiderna, på vandringsdagarna. */
  band?: ReactNode
  /** Kopierar dagen till fler dagar. null när det inte finns något att kopiera eller ingen dag att kopiera till. */
  onKopiera?: (() => void) | null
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
  // När dagens frukost, lunch och middag har mat lyfts Nästa dag fram i hjortron, så att det känns naturligt att gå vidare.
  const vidare = !dag.reserv && !tomHuvud
  // Knappen finns alltid och går att fokusera också vid turens första och sista dag (aria-disabled i stället för
  // disabled), så att fokus inte försvinner när man bläddrar dit.
  const pilknapp = (d: Matdag | null, riktning: 'fore' | 'efter') => (
    <Button
      variant={riktning === 'efter' && d && vidare ? 'hjortron' : 'ljus'}
      size="lg"
      aria-disabled={!d || undefined}
      onClick={() => d && onByt(d)}
      className={cn('h-13 shrink-0 px-5 text-base', !d && 'cursor-default opacity-60 hover:bg-yta-stark-foreground', riktning === 'efter' && d && vidare && 'shadow-soft')}
    >
      {riktning === 'fore' && <ChevronLeft className="size-5" aria-hidden />}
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
      {riktning === 'efter' && <ChevronRight className="size-5" aria-hidden />}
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
          {/* Ett symmetriskt huvud: föregående dag till vänster, nästa till höger och rubriken i mitten. Vanliga dagar har
              årstidsbilden över hela bandet med en mörkgrön ton över, kraftigast bakom texten, så att den vita texten går att läsa.
              En reservdag har en mörk skiffer-blågrå yta utan bild. I mobil står knapparna under rubriken. */}
          <div className={cn('relative overflow-hidden rounded-ruta px-4 py-4 sm:px-5', dag.reserv ? 'bg-reserv text-reserv-foreground' : 'bg-yta-stark text-yta-stark-foreground')}>
            {!dag.reserv && (
              <>
                <img {...arstidsbild(arstidFor(tur.avresa))} sizes="80rem" alt="" className="absolute inset-0 h-full w-full object-cover" />
                {/* Tonen är kraftigast i mitten bakom texten och svagare mot kanterna, så att akvarellen syns på sidorna. */}
                <div aria-hidden className="absolute inset-0 bg-radial-[ellipse_55%_90%_at_center] from-yta-stark/90 from-35% via-yta-stark/70 via-65% to-yta-stark/30" />
              </>
            )}
            <div className="relative grid min-h-[108px] grid-cols-2 items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
              <div className="col-span-2 min-w-0 space-y-2 text-center sm:col-span-1 sm:col-start-2 sm:row-start-1">
                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                  <h2 aria-live="polite" className="text-[1.75rem] leading-tight first-letter:uppercase sm:text-[2.125rem] lg:text-[2.25rem]">
                    {rubrik}
                  </h2>
                  {dag.reserv && (
                    <Bricka ton="reservEtikett" stor>
                      Reserv
                    </Bricka>
                  )}
                </div>
                {etapprubrik(etapp) && <p className={cn('text-sm', dag.reserv ? 'text-reserv-muted' : 'text-yta-stark-muted')}>{etapprubrik(etapp)}</p>}
                {dag.reserv && <p className="text-sm text-reserv-muted">Äts bara om turen drar ut</p>}
                {/* Alla etiketter är Bricka, 24 px höga med texten centrerad, och raden centrerar dem på samma linje. */}
                <ul aria-label="Om dagen" className="flex flex-wrap items-center justify-center gap-1.5">
                  {etiketter.map((t) => (
                    <li key={t} className="flex">
                      <Bricka ton={dag.reserv ? 'reserv' : 'band'}>{t}</Bricka>
                    </li>
                  ))}
                  {status && (
                    <li className="flex">
                      {status.klar ? (
                        <Bricka ton="band">
                          <Check className="size-3.5" aria-hidden />
                          {status.text}
                        </Bricka>
                      ) : (
                        <Bricka ton="rost">{status.text}</Bricka>
                      )}
                    </li>
                  )}
                </ul>
              </div>
              <div className="justify-self-start sm:col-start-1 sm:row-start-1">{pilknapp(fore, 'fore')}</div>
              <div className="justify-self-end sm:col-start-3 sm:row-start-1">{pilknapp(efter, 'efter')}</div>
            </div>
          </div>
        </div>
      }
    >
      <p role="status" className="sr-only">
        {meddelande}
      </p>
      <div className="flex flex-col gap-3 lg:min-h-full">
      <div className="grid gap-3 sm:grid-cols-2 lg:flex-1 lg:grid-cols-4">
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
      {onKopiera && (
        <div>
          <Button variant="outline" onClick={onKopiera}>
            <CopyPlus className="size-4 text-hjortron-ikon" aria-hidden />
            Samma mat på fler dagar
          </Button>
        </div>
      )}
      {!dag.reserv && band}
      </div>
    </Panel>
  )
}

/**
 * Raden efter Ta bort: vad som togs bort och Ångra, som en fylld knapp på en egen yta så att den syns direkt. Med text
 * står en egen text i stället för "Pudding togs bort.", till exempel "Adde bär Pudding.".
 */
export function Angra({ namn, text, onAngra, sparar }: { namn: string; text?: string; onAngra: () => void; sparar: boolean }) {
  return (
    <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-ruta bg-primary-soft px-4 py-2 text-sm">
      <span className="min-w-0 font-medium wrap-anywhere">{text ?? `${namn} togs bort.`}</span>
      <Button disabled={sparar} onClick={onAngra}>
        <Undo2 className="size-4" aria-hidden />
        {sparar ? (text ? 'Ångrar …' : 'Lägger tillbaka …') : 'Ångra'}
      </Button>
    </p>
  )
}
