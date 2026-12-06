import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface Valchip {
  nyckel: string
  namn: string
  ikon?: ReactNode
}

/**
 * Ett val som en rad med runda knappar, där ett tryck väljer direkt. "Alla" står först och är vald när inget annat
 * är det. I mobil går raden att svepa i sidled, från sm radbryts den. Knappar med aria-pressed, eftersom valet
 * filtrerar innehållet på samma sida.
 */
export function Valchips({
  etikett,
  alla,
  val,
  vald,
  onValj,
  liten = false,
}: {
  etikett: string
  /**
   * Texten på knappen som tar bort valet, till exempel "Alla". Utan den finns ingen sådan knapp, och ett tryck på det
   * valda valet tar bort det i stället.
   */
  alla?: string
  val: readonly Valchip[]
  vald: string
  onValj: (nyckel: string) => void
  /** Ett val under ett annat: mindre knappar på en ljusgrön yta, så att raden ser ut att höra till valet ovanför. */
  liten?: boolean
}) {
  const knappar: Valchip[] = alla === undefined ? [...val] : [{ nyckel: '', namn: alla }, ...val]
  return (
    <div role="group" aria-label={etikett} className={cn(
        '-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:overflow-visible sm:px-0',
        liten && 'bg-primary-soft py-1.5 sm:rounded-2xl sm:px-1.5',
      )}
    >
      <div className={cn('flex w-max sm:w-auto sm:flex-wrap', liten ? 'gap-1' : 'gap-2')}>
        {knappar.map((v) => {
          const aktiv = v.nyckel === vald
          return (
            <button
              key={v.nyckel || 'alla'}
              type="button"
              aria-pressed={aktiv}
              onClick={() => onValj(alla === undefined && aktiv ? '' : v.nyckel)}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                liten ? 'px-3.5 text-[0.8125rem]' : 'px-4 text-sm',
                liten
                  ? aktiv
                    ? 'border-primary bg-card font-semibold text-foreground'
                    : 'border-transparent text-muted-foreground hover:bg-card hover:text-foreground'
                  : aktiv
                    ? 'border-primary bg-primary font-semibold text-primary-foreground'
                    : 'border-border bg-card text-foreground hover:bg-muted',
              )}
            >
              {v.ikon && <span className="flex [&>*]:text-current!">{v.ikon}</span>}
              {v.namn}
            </button>
          )
        })}
      </div>
    </div>
  )
}
