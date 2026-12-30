import { SNACKS_OCH_FIKA } from '@/moduler/mat/logik/helaTuren'
import { Fragment, type ReactNode } from 'react'
import { Maltidsruta, type Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { Dagsstatus } from '@/moduler/mat/komponenter/Matrutnat'
import { MALTIDER, type Matdag } from '@/moduler/mat/logik/mat'
import { dagsstatus, kortDatum, tomTur } from '@/moduler/mat/logik/matsedel'
import { useAktivFlikSynlig } from '@/hooks/useAktivFlikSynlig'
import type { Maltid } from '@/lib/typer'
import { CopyPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Bricka } from '@/components/ui/bricka'
import { cn } from '@/lib/utils'

/**
 * Matsedeln i mobil: en dag i taget, med en knapp per dag överst. En dag där något saknas har en rostprick. Med turen
 * står knappen Snacks (Snacks och basvaror, ?dag=turen) efter vandringsdagarna och före reservdagarna, och när den är vald visas den i stället för
 * dagen. Under en vandringsdags måltider står Hela turen som ett smalt band.
 */
export function Mobildag({
  dagar,
  dag,
  data,
  datum,
  onDag,
  onOppna,
  onSnabbLagg,
  turen,
  band,
  onKopiera,
}: {
  dagar: readonly Matdag[]
  dag: Matdag
  data: Matsedelsdata
  datum: (dag: Matdag) => string | null
  onDag: (dag: Matdag) => void
  onOppna: (dag: Matdag, maltid: Maltid) => void
  /** Plusset i rutans hörn. */
  onSnabbLagg?: (dag: Matdag, maltid: Maltid) => void
  /** Hela turen: om den är vald, hur den väljs och vad som visas då. */
  turen?: { vald: boolean; onValj: () => void; innehall: ReactNode }
  /** Hela turen som ett smalt band under måltiderna, på vandringsdagarna. */
  band?: ReactNode
  /** Kopierar dagen till fler dagar. null när det inte finns något att kopiera eller ingen dag att kopiera till. */
  onKopiera?: (() => void) | null
}) {
  const turenVald = !!turen?.vald
  const rad = useAktivFlikSynlig<HTMLDivElement>(turenVald ? 'turen' : String(dag.dag))
  const text = datum(dag)
  const forstaReserv = dagar.findIndex((d) => d.reserv)
  const turknapp = turen && (
    <button
      type="button"
      aria-current={turenVald ? 'true' : undefined}
      onClick={turen.onValj}
      className={cn(
        'relative flex min-h-14 min-w-[4.75rem] shrink-0 flex-1 flex-col items-center justify-center rounded-ruta border px-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        turenVald ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-muted',
      )}
    >
      <span className="font-semibold" aria-hidden>
        Snacks
      </span>
      <span className="sr-only">{SNACKS_OCH_FIKA}</span>
    </button>
  )
  return (
    <div className="space-y-4">
      <div ref={rad} role="group" aria-label="Välj dag" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:-mx-6 sm:px-6">
        {dagar.map((d, i) => {
          const status = d.reserv || tomTur(data) ? null : dagsstatus(d, data)
          const vald = !turenVald && d.dag === dag.dag
          return (
            <Fragment key={d.dag}>
            {i === forstaReserv && turknapp}
            <button
              type="button"
              aria-current={vald ? 'true' : undefined}
              onClick={() => onDag(d)}
              className={cn(
                'relative flex min-h-14 min-w-[4.75rem] shrink-0 flex-1 flex-col items-center justify-center rounded-ruta border px-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                vald ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-muted',
              )}
            >
              <span className="font-semibold" aria-hidden={d.reserv || undefined}>
                {d.reserv ? d.namn.replace('Reservdag', 'Reserv') : d.namn}
              </span>
              {d.reserv && <span className="sr-only">{d.namn}</span>}
              {datum(d) && <span className="text-xs">{kortDatum(datum(d)!, false)}</span>}
              {status && !status.klar && (
                <>
                  <span aria-hidden className="absolute top-1.5 right-1.5 size-2.5 rounded-full border border-card bg-accent" />
                  <span className="sr-only">, {status.text}</span>
                </>
              )}
            </button>
            </Fragment>
          )
        })}
        {forstaReserv === -1 && turknapp}
      </div>
      {turenVald ? (
        <>
          <h2 className="text-xl">{SNACKS_OCH_FIKA}</h2>
          {turen!.innehall}
        </>
      ) : (
      <>
      {dag.reserv ? (
        // Reservdagen har samma mörka skifferband som i dagvyn och rutnätet, så att den syns som reserv.
        <div className="space-y-1 rounded-ruta bg-reserv px-4 py-3 text-reserv-foreground">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-xl">{dag.namn}</h2>
            <Bricka ton="reservEtikett" stor>
              Reserv
            </Bricka>
          </div>
          <p className="text-sm text-reserv-muted">Äts bara om turen drar ut. Räknas inte i energin per dag, men ingår i inköpslistan och vikten.</p>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <h2 className="text-xl first-letter:uppercase">{text ?? dag.namn}</h2>
            <Dagsstatus dag={dag} data={data} />
          </div>
        </div>
      )}
      <ul className="space-y-2.5">
        {MALTIDER.map(({ nyckel }) => (
          <li key={nyckel}>
            <Maltidsruta dag={dag} maltid={nyckel} data={data} medMaltid onOppna={() => onOppna(dag, nyckel)} onSnabbLagg={onSnabbLagg && (() => onSnabbLagg(dag, nyckel))} />
          </li>
        ))}
      </ul>
      {onKopiera && (
          <Button variant="outline" onClick={onKopiera}>
            <CopyPlus className="size-4 text-hjortron-ikon" aria-hidden />
            Samma mat på fler dagar
          </Button>
      )}
      {!dag.reserv && band}
      </>
      )}
    </div>
  )
}
