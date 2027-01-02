import { Check, Minus, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { DETALJ_ATTRIBUT } from '@/components/ui/detaljvy'
import { cn } from '@/lib/utils'

/** Mellanrubriken för en sort i en kategori. */
export const underrubrik = 'pt-5 text-[1.0625rem] leading-snug font-semibold tracking-normal text-primary'

/** Raden under namnet. */
export const dampad = 'text-[0.9375rem] leading-snug font-normal text-muted-foreground'

/**
 * En rad i förrådets lista, för en sak eller ett eget kök: texten öppnar det raden visar, och knappen till höger tar med
 * det på tur. Knappen är ett plus i en smal lista och Ta med i en bred.
 */
export function Listrad({
  id,
  namn,
  vald,
  garAttTaMed = true,
  onVaxla,
  onVisa,
  children,
  vikt,
}: {
  id: string
  namn: string
  /** "delvis" när bara några av kökets delar är valda. */
  vald: boolean | 'delvis'
  garAttTaMed?: boolean
  onVaxla: () => void
  onVisa: () => void
  /** Namnet och raden under. */
  children: ReactNode
  vikt: ReactNode
}) {
  return (
    <div className="flex items-center gap-1 border-b border-border @xl:gap-4">
      <button
        type="button"
        aria-haspopup="dialog"
        {...{ [DETALJ_ATTRIBUT]: id }}
        onClick={onVisa}
        // Fokus får inte hamna bakom raden längst ner.
        className="flex min-h-[4.125rem] min-w-0 flex-1 scroll-mb-44 cursor-pointer items-center gap-3 py-2 text-left hover:text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span className="min-w-0 flex-1 text-[1.0625rem] leading-snug font-semibold break-words">{children}</span>
        <span className="shrink-0 text-right text-[1.0625rem] font-semibold tabular-nums">{vikt}</span>
      </button>
      <button
        type="button"
        aria-label={`Ta med ${namn}`}
        aria-pressed={vald === 'delvis' ? 'mixed' : vald}
        disabled={!garAttTaMed}
        onClick={onVaxla}
        className="group flex h-11 min-w-11 shrink-0 scroll-mb-44 cursor-pointer items-center justify-center rounded-full hover:text-primary focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-50 max-@xl:-mr-1.5"
      >
        <span
          aria-hidden
          className={cn(
            'flex size-8.5 items-center justify-center rounded-full border transition-colors @xl:hidden',
            vald ? 'border-primary bg-primary text-primary-foreground' : 'border-kontroll group-hover:bg-primary-soft',
          )}
        >
          {vald === 'delvis' ? <Minus className="size-4.5" strokeWidth={2.5} /> : vald ? <Check className="size-4.5" strokeWidth={2.5} /> : <Plus className="size-4.5" />}
        </span>
        <span
          aria-hidden
          className={cn(
            'hidden h-11 w-26 items-center justify-center gap-1.5 rounded-full border text-[0.9375rem] font-semibold transition-colors @xl:flex',
            vald ? 'border-primary bg-primary-soft' : 'border-kontroll group-hover:bg-muted',
          )}
        >
          {vald === 'delvis' ? <Minus className="size-4" strokeWidth={2.5} /> : vald && <Check className="size-4" strokeWidth={2.5} />}
          {vald === 'delvis' ? 'Delvis' : vald ? 'Med' : 'Ta med'}
        </span>
      </button>
    </div>
  )
}
