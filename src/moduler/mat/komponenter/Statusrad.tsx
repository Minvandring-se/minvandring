import { ChevronDown, ChevronRight, CopyPlus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { Statusdel, Statusmal } from '@/moduler/mat/logik/matsedel'
import type { Matstatus } from '@/moduler/mat/logik/mat'
import { textknappStil } from '@/components/ui/knappStil'
import { cn } from '@/lib/utils'

const knapp =
  'inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/** Så många delar visas innan resten fälls ihop bakom "+2 till". */
const FORST = 1

/**
 * Matsedelns läge: hur många måltider som är planerade och det som behöver göras, det viktigaste först. Varje del leder
 * dit den löses: en måltid, inköpslistan, Packning eller kostbehoven. Bara det viktigaste visas, och resten fälls ut med
 * "+2 till".
 */
export function Statusrad({
  delar,
  packning,
  planerade,
  forslag = null,
  onMal,
}: {
  delar: readonly Statusdel[]
  packning: string
  /** Måltider planerade, eller null medan det räknas. */
  planerade: Matstatus | null
  /** Något som sparar tid, till exempel att kopiera en färdig dag. Står sist på raden på dator. I mobil finns samma knapp under dagen. */
  forslag?: { text: string; onValj: () => void } | null
  onMal: (mal: Statusmal) => void
}) {
  const [alla, setAlla] = useState(false)
  const visaPlanerade = !!planerade && planerade.totalt > 0
  if (delar.length === 0 && !visaPlanerade) return null
  const dolda = delar.length - FORST
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {visaPlanerade && (
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground tabular-nums">
            {planerade.planerade} av {planerade.totalt}
          </span>{' '}
          måltider planerade
        </p>
      )}
      {delar.length > 0 && (
        <ul aria-label="Det som behöver göras i matsedeln" className="flex flex-wrap items-center gap-2">
          {delar.map(({ nyckel, text, mal, neutral }, i) => {
            const innehall = (
              <>
                <span aria-hidden className={cn('size-2 shrink-0 rounded-full', neutral ? 'bg-muted-foreground' : 'bg-accent')} />
                <span className="min-w-0 text-left wrap-anywhere">{text}</span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </>
            )
            return (
              <li key={nyckel} className={cn('max-w-full', i >= FORST && !alla && 'hidden')}>
                {mal.typ === 'packning' ? (
                  <Link to={packning} className={knapp}>
                    {innehall}
                  </Link>
                ) : (
                  <button type="button" className={knapp} onClick={() => onMal(mal)}>
                    {innehall}
                  </button>
                )}
              </li>
            )
          })}
          {dolda > 0 && (
            <li>
              <button type="button" aria-expanded={alla} onClick={() => setAlla((a) => !a)} className={cn(textknappStil, 'px-1')}>
                {alla ? 'Visa färre' : `+${dolda} till`}
                <ChevronDown className={cn('size-4 transition-transform', alla && 'rotate-180')} aria-hidden />
              </button>
            </li>
          )}
        </ul>
      )}
      {forslag && (
        <button type="button" className={cn(textknappStil, 'ml-auto max-lg:hidden')} onClick={forslag.onValj}>
          <CopyPlus className="size-4 shrink-0" aria-hidden />
          {forslag.text}
        </button>
      )}
    </div>
  )
}
