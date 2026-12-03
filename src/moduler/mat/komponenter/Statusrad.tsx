import { Check, ChevronDown, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { Statusdel, Statusmal } from '@/moduler/mat/logik/matsedel'
import { textknappStil } from '@/components/ui/knappStil'
import { cn } from '@/lib/utils'

const bricka = 'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm'
const knapp = cn(bricka, 'border-border bg-card transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring')

/** Så många delar visas i mobil innan resten fälls ihop. */
const FORST = 2

/**
 * Det som behöver göras, det viktigaste först, och de klara dagarna. Varje del leder dit den löses: en måltid,
 * inköpslistan, Packning eller kostbehoven. I mobil visas de två första, och resten med Visa till.
 */
export function Statusrad({ delar, packning, onMal }: { delar: readonly Statusdel[]; packning: string; onMal: (mal: Statusmal) => void }) {
  const [alla, setAlla] = useState(false)
  if (delar.length === 0) return null
  const dolda = delar.length - FORST
  return (
    <ul aria-label="Läget i matsedeln" className="flex flex-wrap gap-2">
      {delar.map(({ nyckel, text, mal, neutral }, i) => {
        const innehall = (
          <>
            <span aria-hidden className={cn('size-2 shrink-0 rounded-full', neutral ? 'bg-muted-foreground' : 'bg-accent')} />
            <span className="min-w-0 wrap-anywhere">{text}</span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </>
        )
        return (
          <li key={nyckel} className={cn('max-w-full', i >= FORST && !alla && 'max-sm:hidden')}>
            {mal === null ? (
              <span className={cn(bricka, 'border-transparent bg-primary-soft font-medium text-primary')}>
                <Check className="size-4 shrink-0" aria-hidden />
                {text}
              </span>
            ) : mal.typ === 'packning' ? (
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
        <li className="sm:hidden">
          <button type="button" aria-expanded={alla} onClick={() => setAlla((a) => !a)} className={textknappStil}>
            {alla ? 'Visa färre' : `Visa ${dolda} till`}
            <ChevronDown className={cn('size-4 transition-transform', alla && 'rotate-180')} aria-hidden />
          </button>
        </li>
      )}
    </ul>
  )
}
