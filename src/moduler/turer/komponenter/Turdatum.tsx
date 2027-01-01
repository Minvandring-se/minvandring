import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { textlankStil } from '@/components/ui/knappStil'
import { laggTillDagar } from '@/lib/datum'
import { dagtext, flyttaDagManad, flyttaManad, kortDag, manadsdagar, manadstext, valjDag, type Datumdel, type Datumval } from '@/moduler/turer/logik/kalender'
import { lokaltDatum } from '@/moduler/turer/logik/turlista'
import { cn } from '@/lib/utils'

const VECKODAGAR = [
  ['må', 'måndag'],
  ['ti', 'tisdag'],
  ['on', 'onsdag'],
  ['to', 'torsdag'],
  ['fr', 'fredag'],
  ['lö', 'lördag'],
  ['sö', 'söndag'],
] as const

const DELAR: { del: Datumdel; namn: string }[] = [
  { del: 'avresa', namn: 'Avresa' },
  { del: 'hemkomst', namn: 'Hemkomst' },
]

/**
 * Avresa och hemkomst i samma kalender. De två fälten öppnar den under sig. Efter avresan väljer man hemkomsten direkt,
 * och sedan stängs den. Piltangenterna flyttar mellan dagarna, Page Up och Page Down mellan månaderna, och Esc stänger
 * bara kalendern.
 */
export function Turdatum({ val, onAndra, fel, beskrivning, borjaOppen = false }: { val: Datumval; onAndra: (val: Datumval) => void; fel: boolean; /** Id på texten under fälten. */ beskrivning: string; borjaOppen?: boolean }) {
  const id = useId()
  const idag = lokaltDatum()
  const [del, setDel] = useState<Datumdel | null>(borjaOppen ? 'avresa' : null)
  // Dagen som tangentbordet står på. Den avgör också vilken månad som visas.
  const [dag, setDag] = useState(val.avresa || idag)
  const flyttaFokus = useRef(false)
  const rutnat = useRef<HTMLDivElement>(null)
  const falt = useRef<HTMLDivElement>(null)
  const manad = dag.slice(0, 7)

  useEffect(() => {
    if (!flyttaFokus.current) return
    flyttaFokus.current = false
    rutnat.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus()
  }, [dag])

  function stang() {
    falt.current?.querySelector<HTMLElement>('[aria-expanded=true]')?.focus()
    setDel(null)
  }

  function valj(d: string) {
    if (!del) return
    const { val: nytt, nasta } = valjDag(val, del, d)
    setDag(d)
    onAndra(nytt)
    if (nasta === 'klar') stang()
    else setDel(nasta)
  }

  function tangent(e: KeyboardEvent) {
    const steg: Record<string, string> = {
      ArrowLeft: laggTillDagar(dag, -1),
      ArrowRight: laggTillDagar(dag, 1),
      ArrowUp: laggTillDagar(dag, -7),
      ArrowDown: laggTillDagar(dag, 7),
      PageUp: flyttaDagManad(dag, -1),
      PageDown: flyttaDagManad(dag, 1),
    }
    if (!steg[e.key]) return
    e.preventDefault()
    flyttaFokus.current = true
    setDag(steg[e.key])
  }

  return (
    <div
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !del) return
        // Annars stänger Esc hela rutan som kalendern står i.
        e.preventDefault()
        e.stopPropagation()
        stang()
      }}
    >
      <div ref={falt} className="grid grid-cols-2 gap-3">
        {DELAR.map(({ del: d, namn }) => (
          <div key={d} className="min-w-0 space-y-1">
            <span id={`${id}-${d}`} className="block text-sm font-medium">
              {namn}
            </span>
            <button
              type="button"
              id={`${id}-${d}-falt`}
              aria-labelledby={`${id}-${d} ${id}-${d}-falt`}
              aria-expanded={del === d}
              aria-controls={del ? `${id}-kalender` : undefined}
              aria-describedby={beskrivning}
              onClick={() => {
                if (del === d) return stang()
                setDel(d)
                setDag(val[d] || val.avresa || dag)
              }}
              className={cn(
                'flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-knapp border-[1.5px] bg-background px-3 py-2 text-left leading-tight transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                fel ? 'border-destructive' : del === d ? 'border-primary bg-primary-soft' : 'border-kontroll',
              )}
            >
              <span className={cn('min-w-0', !val[d] && 'text-muted-foreground')}>{val[d] ? kortDag(val[d]) : 'Välj dag'}</span>
              <CalendarDays className="size-4 shrink-0 text-primary max-[374px]:hidden" aria-hidden />
            </button>
          </div>
        ))}
      </div>
      {del && (
        <div id={`${id}-kalender`} role="group" aria-label="Kalender" className="mt-3 rounded-ruta border border-border bg-background p-2 sm:p-3">
          <div className="flex items-center justify-between">
            <IkonKnapp etikett="Förra månaden" onClick={() => setDag(`${flyttaManad(manad, -1)}-01`)}>
              <ChevronLeft className="size-5" aria-hidden />
            </IkonKnapp>
            <div className="text-center">
              <p aria-live="polite" className="leading-tight font-semibold">
                {manadstext(manad)}
              </p>
              <p role="status" className="text-sm text-muted-foreground">
                {del === 'avresa' ? 'Välj avresa' : 'Välj hemkomst'}
              </p>
            </div>
            <IkonKnapp etikett="Nästa månad" onClick={() => setDag(`${flyttaManad(manad, 1)}-01`)}>
              <ChevronRight className="size-5" aria-hidden />
            </IkonKnapp>
          </div>
          <div aria-hidden className="mt-1 grid grid-cols-7 text-center text-sm text-muted-foreground">
            {VECKODAGAR.map(([kort, lang]) => (
              <abbr key={kort} title={lang} className="py-1 no-underline">
                {kort}
              </abbr>
            ))}
          </div>
          <div ref={rutnat} onKeyDown={tangent} className="grid grid-cols-7 gap-y-0.5">
            {manadsdagar(manad).map((d, i) =>
              d === null ? (
                <span key={i} />
              ) : (
                <Dag key={d} dag={d} val={val} idag={d === idag} fokus={d === dag} onValj={() => valj(d)} />
              ),
            )}
          </div>
          <div className="mt-1 flex min-h-11 items-center justify-between gap-3">
            {val.avresa || val.hemkomst ? (
              <button
                type="button"
                className={cn(textlankStil, 'px-1 text-sm')}
                onClick={() => {
                  onAndra({ avresa: '', hemkomst: '' })
                  setDel('avresa')
                }}
              >
                Ta bort datumen
              </button>
            ) : (
              <span />
            )}
            <Button variant="outline" onClick={stang} type="button">
              Stäng
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

/** En dag. Avresan och hemkomsten är fyllda, och dagarna emellan ligger på ett ljusblått band. */
function Dag({ dag, val: { avresa, hemkomst }, idag, fokus, onValj }: { dag: string; val: Datumval; idag: boolean; fokus: boolean; onValj: () => void }) {
  const start = dag === avresa
  const slut = dag === hemkomst
  const resa = !!avresa && !!hemkomst && dag >= avresa && dag <= hemkomst
  return (
    <span className={cn(resa && 'bg-primary-soft', resa && start && 'rounded-l-full', resa && slut && 'rounded-r-full')}>
      <button
        type="button"
        tabIndex={fokus ? 0 : -1}
        aria-pressed={start || slut}
        aria-current={idag ? 'date' : undefined}
        aria-label={`${dagtext(dag)}${start ? ', avresa' : ''}${slut ? ', hemkomst' : ''}`}
        onClick={onValj}
        className={cn(
          'mx-auto flex size-11 max-w-full cursor-pointer items-center justify-center rounded-full text-base tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
          start || slut ? 'bg-primary font-semibold text-primary-foreground hover:bg-primary-hover' : 'hover:bg-primary-soft',
          idag && !start && !slut && 'font-bold text-primary underline underline-offset-4',
        )}
      >
        {Number(dag.slice(8))}
      </button>
    </span>
  )
}
