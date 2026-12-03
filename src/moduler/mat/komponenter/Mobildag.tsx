import { Maltidsruta, type Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { Dagsstatus } from '@/moduler/mat/komponenter/Matrutnat'
import { MALTIDER, type Matdag } from '@/moduler/mat/logik/mat'
import { dagsstatus, kortDatum, RESERVTEXT, tomTur } from '@/moduler/mat/logik/matsedel'
import { useAktivFlikSynlig } from '@/hooks/useAktivFlikSynlig'
import type { Maltid } from '@/lib/typer'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Matsedeln i mobil: en dag i taget, med en knapp per dag överst. En dag där något saknas har en rostprick. */
export function Mobildag({
  dagar,
  dag,
  data,
  datum,
  forklaring,
  onDag,
  onOppna,
  onSnabbLagg,
}: {
  dagar: readonly Matdag[]
  dag: Matdag
  data: Matsedelsdata
  datum: (dag: Matdag) => string | null
  /** Förklaringen av rutorna, ovanför dagens måltider. */
  forklaring?: ReactNode
  onDag: (dag: Matdag) => void
  onOppna: (dag: Matdag, maltid: Maltid) => void
  /** Plusset i rutans hörn. */
  onSnabbLagg?: (dag: Matdag, maltid: Maltid) => void
}) {
  const rad = useAktivFlikSynlig<HTMLDivElement>(String(dag.dag))
  const text = datum(dag)
  return (
    <div className="space-y-4">
      <div ref={rad} role="group" aria-label="Välj dag" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:-mx-6 sm:px-6">
        {dagar.map((d) => {
          const status = d.reserv || tomTur(data) ? null : dagsstatus(d, data)
          const vald = d.dag === dag.dag
          return (
            <button
              key={d.dag}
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
          )
        })}
      </div>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <h2 className="text-xl first-letter:uppercase">{text ?? dag.namn}</h2>
          <Dagsstatus dag={dag} data={data} />
        </div>
      </div>
      {dag.reserv && <p className="text-sm text-muted-foreground">{RESERVTEXT}</p>}
      {forklaring}
      <ul className="space-y-2.5">
        {MALTIDER.map(({ nyckel }) => (
          <li key={nyckel}>
            <Maltidsruta dag={dag} maltid={nyckel} data={data} medMaltid onOppna={() => onOppna(dag, nyckel)} onSnabbLagg={onSnabbLagg && (() => onSnabbLagg(dag, nyckel))} />
          </li>
        ))}
      </ul>
    </div>
  )
}
