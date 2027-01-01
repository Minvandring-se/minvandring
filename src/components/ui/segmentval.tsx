import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface Segment<T extends string> {
  varde: T
  namn: string
  /** En ikon före namnet, dekor. */
  ikon?: ReactNode
}

/**
 * Segmentväljaren för att välja ett värde, som Utseende och Visa i första hand: lika breda delar på en tonad yta, och
 * den valda fylld i primary. Riktiga radioknappar, så att piltangenterna flyttar valet och skärmläsare säger vilket som
 * är valt. Skriv inga egna varianter.
 * Med rutor står valen som stora rutor med luft emellan, och det valda är ljusblått. För en fråga som står ensam (Efter turen).
 */
export function Segmentval<T extends string>({
  segment,
  vald,
  onValj,
  disabled = false,
  rutor = false,
  className,
  ...namn
}: {
  segment: readonly Segment<T>[]
  vald: T | null
  onValj: (v: T) => void
  disabled?: boolean
  rutor?: boolean
  className?: string
} & ({ 'aria-labelledby': string } | { 'aria-label': string })) {
  const id = useId()
  return (
    <div role="radiogroup" {...namn} className={cn('grid auto-cols-fr grid-flow-col', rutor ? 'gap-2 sm:gap-2.5' : 'gap-1 rounded-md bg-muted p-1', className)}>
      {segment.map((s) => (
        <label
          key={s.varde}
          className={cn(
            'min-w-0 flex min-h-11 cursor-pointer items-center justify-center gap-2 px-1 text-center transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring has-disabled:cursor-default has-disabled:opacity-60',
            rutor
              ? 'min-h-14 rounded-knapp border-[1.5px] border-kontroll font-semibold hover:bg-muted has-checked:border-primary has-checked:bg-primary-soft'
              : 'rounded-[0.625rem] text-sm font-medium text-muted-foreground hover:bg-card hover:text-foreground has-checked:bg-primary has-checked:font-semibold has-checked:text-primary-foreground has-checked:shadow-soft has-checked:hover:bg-primary-hover',
          )}
        >
          <input type="radio" name={id} value={s.varde} checked={vald === s.varde} disabled={disabled} onChange={() => onValj(s.varde)} className="sr-only" />
          {s.ikon}
          {s.namn}
        </label>
      ))}
    </div>
  )
}
