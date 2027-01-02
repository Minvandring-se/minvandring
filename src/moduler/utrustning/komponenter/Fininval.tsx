import type { Fininval as Val } from '@/moduler/utrustning/logik/forradslista'
import { cn } from '@/lib/utils'

/**
 * Raden under rubriken som förfinar det man tittar på: Alla, och sorterna som finns i förrådet, till exempel Skaljackor
 * och Underställ under Överkropp. Den valda har en rostfärgad linje under sig, som i Flikrad. I mobil går raden att dra i
 * sidled.
 */
export function Fininval({ val, vald, etikett, onValj }: { val: readonly Val[]; vald: string; etikett: string; onValj: (val: Val | null) => void }) {
  const knappar: (Val | null)[] = [null, ...val]
  return (
    <div role="group" aria-label={`Förfina ${etikett}`} className="-mx-3 flex gap-x-5 overflow-x-auto border-b border-border px-3 [scrollbar-width:none] @xl:mx-0 @xl:flex-wrap @xl:gap-x-6 @xl:px-0">
      {knappar.map((v) => {
        const ar = (v?.nyckel ?? '') === vald
        return (
          <button
            key={v?.nyckel ?? 'alla'}
            type="button"
            aria-pressed={ar}
            onClick={() => onValj(v)}
            className={cn(
              'inline-flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 border-b-2 text-[0.9375rem] whitespace-nowrap transition-colors hover:text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
              ar ? 'border-accent font-bold' : 'border-transparent font-medium',
            )}
          >
            {v ? v.etikett : 'Alla'}
            {v && <span className="font-normal text-muted-foreground tabular-nums">{v.antal}</span>}
          </button>
        )
      })}
    </div>
  )
}
