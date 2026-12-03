import { Maltidsruta, type Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { Dagsstatus } from '@/moduler/mat/komponenter/Matrutnat'
import { MALTIDER, type Matdag } from '@/moduler/mat/logik/mat'
import { dagsstatus, kortDatum, tomTur } from '@/moduler/mat/logik/matsedel'
import { useAktivFlikSynlig } from '@/hooks/useAktivFlikSynlig'
import type { Maltid } from '@/lib/typer'
import { cn } from '@/lib/utils'

/** Matsedeln i mobil: en dag i taget, med en knapp per dag överst. En dag där något saknas har en rostprick. */
export function Mobildag({
  dagar,
  dag,
  data,
  datum,
  onDag,
  onOppna,
  onSnabbLagg,
}: {
  dagar: readonly Matdag[]
  dag: Matdag
  data: Matsedelsdata
  datum: (dag: Matdag) => string | null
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
      {dag.reserv ? (
        // Reservdagen har samma mörka skifferband som i dagvyn och rutnätet, så att den syns som reserv.
        <div className="space-y-1 rounded-ruta bg-reserv px-4 py-3 text-reserv-foreground">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-xl">{dag.namn}</h2>
            <span className="rounded-full bg-reserv-etikett px-3 py-0.5 text-sm font-semibold text-reserv-etikett-foreground">Reserv</span>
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
    </div>
  )
}
