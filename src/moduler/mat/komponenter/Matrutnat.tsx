import { Check } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { Ikon } from '@/components/ikoner/Ikon'
import { MALTIDSIKON } from '@/moduler/mat/komponenter/maltidsikon'
import { Maltidsruta, type Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { MALTIDER, type Matdag } from '@/moduler/mat/logik/mat'
import { dagsstatus, kortDatum } from '@/moduler/mat/logik/matsedel'
import type { Maltid } from '@/lib/typer'
import { cn } from '@/lib/utils'

const KOLUMNER = 'grid grid-cols-[7.5rem_repeat(4,minmax(0,1fr))] gap-2.5'

/** Statusen för en dag: en bock och "Alla har mat", eller en rostprick och det som saknas. Reservdagar har ingen. */
export function Dagsstatus({ dag, data }: { dag: Matdag; data: Matsedelsdata }) {
  if (dag.reserv) return null
  const { klar, text } = dagsstatus(dag, data)
  return (
    <p className={cn('flex items-center gap-1.5 text-xs font-medium', klar ? 'text-primary' : 'text-accent-strong')}>
      {klar ? <Check className="size-3.5 shrink-0" aria-hidden /> : <span aria-hidden className="size-2 shrink-0 rounded-full bg-accent" />}
      {text}
    </p>
  )
}

/** Matsedeln på dator: en rad per dag och en kolumn per måltid. */
export function Matrutnat({
  dagar,
  data,
  datum,
  oppen,
  rubriker = true,
  horn,
  onDagen,
  onOppna,
}: {
  dagar: readonly Matdag[]
  data: Matsedelsdata
  /** "fredag 4 december", eller null. */
  datum: (dag: Matdag) => string | null
  oppen: { dag: Matdag; maltid: Maltid } | null
  /** Måltidernas namn och ikon överst. */
  rubriker?: boolean
  /** Det som står i rubrikradens första ruta, till exempel Bara min mat. */
  horn?: ReactNode
  /** Öppnar hela dagen i den stora vyn. */
  onDagen?: (dag: Matdag) => void
  onOppna: (dag: Matdag, maltid: Maltid) => void
}) {
  const id = useId()
  return (
    <div className="space-y-3">
      {rubriker && (
        // Varje ruta säger själv vilken måltid den är, så rubrikerna är bara för ögat.
        <div className={cn(KOLUMNER, 'items-center')}>
          <div>{horn}</div>
          {MALTIDER.map(({ nyckel, etikett }) => (
            <span key={nyckel} aria-hidden className="flex items-center gap-2 px-1 text-sm font-medium">
              <Ikon namn={MALTIDSIKON[nyckel]} className="text-primary" />
              {etikett}
            </span>
          ))}
        </div>
      )}
      {dagar.map((dag) => (
        <section key={dag.dag} aria-labelledby={`${id}-${dag.dag}`} className={KOLUMNER}>
          <div className={cn('space-y-1 border-l-4 py-1 pl-2.5', oppen?.dag.dag === dag.dag ? 'border-primary' : 'border-transparent')}>
            <h2 id={`${id}-${dag.dag}`} className="text-lg">
              {onDagen ? (
                <button
                  type="button"
                  onClick={() => onDagen(dag)}
                  aria-current={oppen?.dag.dag === dag.dag ? 'true' : undefined}
                  className="-mx-1 inline-flex min-h-11 min-w-11 items-center rounded-knapp px-1 text-left underline-offset-4 transition-colors hover:text-primary-hover hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {dag.namn}
                  <span className="sr-only">, visa hela dagen</span>
                </button>
              ) : (
                dag.namn
              )}
            </h2>
            {datum(dag) && <p className="text-xs text-muted-foreground first-letter:uppercase">{kortDatum(datum(dag)!)}</p>}
            <Dagsstatus dag={dag} data={data} />
          </div>
          {MALTIDER.map(({ nyckel }) => (
            <Maltidsruta
              key={nyckel}
              dag={dag}
              maltid={nyckel}
              data={data}
              vald={oppen?.dag.dag === dag.dag && oppen.maltid === nyckel}
              onOppna={() => onOppna(dag, nyckel)}
            />
          ))}
        </section>
      ))}
    </div>
  )
}
