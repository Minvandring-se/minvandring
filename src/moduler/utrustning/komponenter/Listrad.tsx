import { Check, Minus, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { DETALJ_ATTRIBUT } from '@/components/ui/detaljvy'
import { cn } from '@/lib/utils'

/** Mellanrubriken för en sort i en kategori: liten och dämpad, så att sakernas namn syns mest. */
export const underrubrik = 'pt-2.5 text-[0.8125rem] leading-snug font-normal tracking-normal text-muted-foreground @xl:pt-4 @xl:text-sm'

/** Den vita ytan runt raderna i en sort. Rubrikerna ligger utanför, på kategorins ljusblå yta. */
export const radyta = '-mx-2 mt-1.5 divide-y divide-border rounded-lg bg-background px-2 @xl:-mx-3 @xl:mt-2 @xl:px-3'

/** Raden under namnet. */
export const dampad = 'text-[0.8125rem] leading-snug font-normal text-muted-foreground @xl:text-[0.9375rem]'

/**
 * En rad i förrådets lista, för en sak eller ett eget kök: texten öppnar det raden visar, och knappen till höger tar med
 * det på tur. Knappen är ett plus i en smal lista och Ta med i en bred. Det man har valt har en ljus roströd rad med ✓ Med.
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
    // Det man tar med är ljust rostrött över hela raden, så att det syns när man bläddrar.
    <div className={cn('flex items-center gap-1 transition-colors @xl:gap-4', vald && '-mx-2 rounded-knapp bg-accent-soft px-2 @xl:-mx-3 @xl:px-3')}>
      <button
        type="button"
        aria-haspopup="dialog"
        {...{ [DETALJ_ATTRIBUT]: id }}
        onClick={onVisa}
        // Fokus får inte hamna bakom raden längst ner.
        className="flex min-h-11 min-w-0 flex-1 scroll-mb-44 cursor-pointer items-center gap-3 py-1 text-left @xl:min-h-13 hover:text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug font-semibold break-words @xl:text-[1.0625rem]">{children}</span>
        <span className="shrink-0 text-right text-[0.9375rem] font-normal @xl:text-[1.0625rem] tabular-nums">{vikt}</span>
      </button>
      <button
        type="button"
        aria-label={`Ta med ${namn}`}
        aria-pressed={vald === 'delvis' ? 'mixed' : vald}
        disabled={!garAttTaMed}
        onClick={onVaxla}
        className="group flex h-11 w-14 shrink-0 @xl:w-auto scroll-mb-44 cursor-pointer items-center justify-center rounded-full hover:text-primary focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-50 max-@xl:-mr-1.5"
      >
        <span
          aria-hidden
          className={cn(
            'flex h-8 items-center justify-center gap-0.5 rounded-full border text-[0.8125rem] font-semibold transition-colors @xl:hidden',
            vald ? 'w-14 border-accent text-accent-strong' : 'w-8 border-kontroll bg-background group-hover:bg-primary-soft',
          )}
        >
          {vald === 'delvis' ? (
            <Minus className="size-4" strokeWidth={2.5} />
          ) : vald ? (
            <>
              <Check className="size-3.5" strokeWidth={2.75} />
              Med
            </>
          ) : (
            <Plus className="size-4.5" />
          )}
        </span>
        <span
          aria-hidden
          className={cn(
            'hidden h-11 w-26 items-center justify-center gap-1.5 rounded-full border text-[0.9375rem] font-semibold transition-colors @xl:flex',
            vald ? 'border-accent text-accent-strong' : 'border-kontroll bg-background group-hover:bg-muted',
          )}
        >
          {vald === 'delvis' ? <Minus className="size-4" strokeWidth={2.5} /> : vald && <Check className="size-4" strokeWidth={2.5} />}
          {vald === 'delvis' ? 'Delvis' : vald ? 'Med' : 'Ta med'}
        </span>
      </button>
    </div>
  )
}
