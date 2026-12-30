import { ChevronRight } from 'lucide-react'
import { useId } from 'react'
import { Ikon } from '@/components/ikoner/Ikon'
import { MALTIDSIKON } from '@/moduler/mat/komponenter/maltidsikon'
import { Maltidsruta, type Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { MALTIDER, type Matdag } from '@/moduler/mat/logik/mat'
import { kortDatum } from '@/moduler/mat/logik/matsedel'
import type { Maltid } from '@/lib/typer'
import { cn } from '@/lib/utils'

const KOLUMNER = 'grid grid-cols-[5.5rem_repeat(4,minmax(0,1fr))] gap-1.5'

/** Matsedeln på dator: en rad per dag och en kolumn per måltid. */
export function Matrutnat({
  dagar,
  data,
  datum,
  oppen,
  rubriker = true,
  onDagen,
  onOppna,
  onSnabbLagg,
}: {
  dagar: readonly Matdag[]
  data: Matsedelsdata
  /** "fredag 4 december", eller null. */
  datum: (dag: Matdag) => string | null
  oppen: { dag: Matdag; maltid: Maltid } | null
  /** Måltidernas namn och ikon överst. */
  rubriker?: boolean
  /** Öppnar hela dagen i den stora vyn. */
  onDagen?: (dag: Matdag) => void
  onOppna: (dag: Matdag, maltid: Maltid) => void
  /** En tom ruta: lägg till direkt. */
  onSnabbLagg?: (dag: Matdag, maltid: Maltid) => void
}) {
  const id = useId()
  return (
    // Hela matsedeln är en yta med en linje mellan dagarna. Reservdagarna ligger redan i sin egen ruta.
    <div className={cn('divide-y divide-border', rubriker && 'rounded-ruta border border-border bg-card px-3')}>
      {rubriker && (
        // Varje ruta säger själv vilken måltid den är, så rubrikerna är bara för ögat.
        <div className={cn(KOLUMNER, 'items-center py-3')}>
          <span />
          {MALTIDER.map(({ nyckel, etikett }) => (
            <span key={nyckel} aria-hidden className="flex items-center gap-2 px-3 text-sm text-muted-foreground">
              <Ikon namn={MALTIDSIKON[nyckel]} className="text-primary" />
              {etikett}
            </span>
          ))}
        </div>
      )}
      {dagar.map((dag) => (
        <section key={dag.dag} aria-labelledby={`${id}-${dag.dag}`} className={cn(KOLUMNER, 'py-1.5')}>
          {/* En reservdag har ett mörkt skifferband bakom dagnamnet, så att raden syns som reserv. */}
          <div
            className={cn(
              'flex flex-col justify-center self-stretch border-l-4 py-1 pl-2.5',
              oppen?.dag.dag === dag.dag ? 'border-primary' : 'border-transparent',
              dag.reserv && 'rounded-ruta bg-reserv pr-1.5 text-reserv-foreground',
            )}
          >
            <h2 id={`${id}-${dag.dag}`} className="text-lg">
              {onDagen ? (
                <button
                  type="button"
                  onClick={() => onDagen(dag)}
                  aria-current={oppen?.dag.dag === dag.dag ? 'true' : undefined}
                  title="Visa dagen"
                  className={cn(
                    'group -mx-1.5 inline-flex min-h-11 min-w-11 items-center gap-x-1 rounded-knapp px-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                    dag.reserv ? 'hover:bg-reserv-chip' : 'hover:bg-muted hover:text-primary-hover',
                  )}
                >
                  <Dagnamn dag={dag} />
                  {/* Reserv 1 fyller hela den smala kolumnen, så där får pilen inte plats. */}
                  {!dag.reserv && <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary-hover" aria-hidden />}
                  {/* "Visa dagen" syns som tips vid hovring och läses alltid av skärmläsare. */}
                  <span className="sr-only">, visa dagen</span>
                </button>
              ) : (
                <Dagnamn dag={dag} />
              )}
            </h2>
            {datum(dag) && <p className="-mt-1.5 text-xs text-muted-foreground first-letter:uppercase">{kortDatum(datum(dag)!)}</p>}
          </div>
          {MALTIDER.map(({ nyckel }) => (
            <Maltidsruta
              key={nyckel}
              dag={dag}
              maltid={nyckel}
              data={data}
              vald={oppen?.dag.dag === dag.dag && oppen.maltid === nyckel}
              onOppna={() => onOppna(dag, nyckel)}
              onSnabbLagg={onSnabbLagg && (() => onSnabbLagg(dag, nyckel))}
            />
          ))}
        </section>
      ))}
    </div>
  )
}

/** Dagens namn i rutnätets smala dagkolumn: "Reserv 1" för en reservdag, med hela namnet för skärmläsare. */
function Dagnamn({ dag }: { dag: Matdag }) {
  if (!dag.reserv) return <>{dag.namn}</>
  return (
    <>
      <span aria-hidden>{dag.namn.replace('Reservdag', 'Reserv')}</span>
      <span className="sr-only">{dag.namn}</span>
    </>
  )
}
