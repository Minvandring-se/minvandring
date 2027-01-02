import { useEffect, useRef } from 'react'
import { sakerText } from '@/moduler/packning'
import type { Fininval as Val } from '@/moduler/utrustning/logik/forradslista'
import { cn } from '@/lib/utils'

/**
 * Sorterna på samma rad som rubriken, efter ett tunt streck: Alla, och det som finns i förrådet, till exempel Underställ
 * och Skaljackor efter Överkropp. De är ren text, och den valda är rostfärgad med en linje under sig. I mobil går de att
 * dra i sidled.
 */
export function Fininval({ val, vald, etikett, onValj }: { val: readonly Val[]; vald: string; etikett: string; onValj: (val: Val | null) => void }) {
  const knappar: (Val | null)[] = [null, ...val]
  const rad = useRef<HTMLDivElement>(null)
  // Den valda hålls synlig i raden, utan att sidan rullar.
  useEffect(() => {
    const del = rad.current
    const knapp = del?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (del && knapp) del.scrollTo({ left: knapp.offsetLeft - (del.clientWidth - knapp.clientWidth) / 2 })
  }, [vald])
  return (
    <div ref={rad} role="group" aria-label={`Förfina ${etikett}`} className="relative -mr-3 flex min-w-0 flex-1 items-center gap-x-4.5 overflow-x-auto pr-3 [scrollbar-width:none] @xl:mr-0 @xl:flex-wrap @xl:gap-x-5 @xl:pr-0">
      {knappar.map((v) => {
        const ar = (v?.nyckel ?? '') === vald
        return (
          <button
            key={v?.nyckel ?? 'alla'}
            type="button"
            aria-pressed={ar}
            aria-label={v ? `${v.etikett}, ${sakerText(v.antal ?? 0)}` : undefined}
            onClick={() => onValj(v)}
            className={cn(
              'group inline-flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center text-[0.9375rem] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
              ar ? 'font-bold text-accent-strong hover:text-accent-strong' : 'font-medium hover:text-primary',
            )}
          >
            <span className={cn('border-b-2 pt-1 pb-1', ar ? 'border-accent' : 'border-transparent group-hover:border-border')}>{v ? v.etikett : 'Alla'}</span>
          </button>
        )
      })}
    </div>
  )
}
