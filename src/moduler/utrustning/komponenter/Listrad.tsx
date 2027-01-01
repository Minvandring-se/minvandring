import { Check, Minus } from 'lucide-react'
import type { ReactNode } from 'react'
import { DETALJ_ATTRIBUT } from '@/components/ui/detaljvy'
import { useLangtryck } from '@/moduler/utrustning/hookar/useLangtryck'
import { cn } from '@/lib/utils'

/**
 * Kolumnerna i förrådets lista efter hur bred listan är: namnet och vikten, sedan underkategorin och till sist varianten
 * och antalet i egna kolumner. Den sista smala spalten ligger under kortets pil och har kryssrutan i markeringsläget.
 */
export const radkolumner =
  'grid items-center gap-x-2.5 pr-3 pl-3.5 grid-cols-[minmax(0,1fr)_auto_1.375rem] @xl:grid-cols-[minmax(0,1fr)_12rem_5.75rem_1.375rem] @4xl:grid-cols-[minmax(0,1fr)_minmax(9.5rem,15rem)_7.5rem_3.5rem_6.875rem_1.375rem]'

/** Det dämpade efter namnet och i kolumnerna. */
export const dampad = 'text-sm font-normal text-muted-foreground'

/** Linjen mellan raderna, på varje li. Den går inte ända ut i kanten. */
export const radlinje = 'relative not-first:before:absolute not-first:before:inset-x-3.5 not-first:before:top-0 not-first:before:h-px not-first:before:bg-border/75'

/**
 * En rad i förrådets lista, för en sak eller ett eget kök. Hela raden är en knapp som öppnar det den visar, och i
 * markeringsläget en kryssruta. Ett långt tryck startar markeringen. Innehållet fyller kolumnerna fram till kryssrutan.
 */
export function Listrad({
  id,
  markerar,
  vald,
  garAttMarkera = true,
  onVaxla,
  onVisa,
  children,
}: {
  id: string
  markerar: boolean
  /** "delvis" när bara några av kökets delar är markerade. */
  vald: boolean | 'delvis'
  garAttMarkera?: boolean
  onVaxla: () => void
  onVisa: () => void
  children: ReactNode
}) {
  const langtryck = useLangtryck(!markerar && garAttMarkera, onVaxla)
  return (
    <button
      type="button"
      {...(markerar ? { role: 'checkbox', 'aria-checked': vald === 'delvis' ? ('mixed' as const) : vald } : { 'aria-haspopup': 'dialog' as const, [DETALJ_ATTRIBUT]: id })}
      disabled={markerar && !garAttMarkera}
      onClick={markerar ? onVaxla : onVisa}
      {...langtryck}
      className={cn(
        radkolumner,
        // Fokus får inte hamna bakom raden längst ner.
        'min-h-12 w-full scroll-mb-44 cursor-pointer py-2 text-left transition-colors select-none [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-primary-soft disabled:cursor-default disabled:opacity-50 @4xl:min-h-11 @4xl:py-1.5',
        vald === true ? 'bg-primary-soft hover:bg-primary-soft' : 'hover:bg-muted/50',
      )}
    >
      {children}
      <span aria-hidden className="col-start-[-2]">
        {markerar && (
          <span
            className={cn(
              'flex size-5.5 items-center justify-center rounded-[0.4rem] border-[1.5px]',
              vald ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground bg-card',
            )}
          >
            {vald === 'delvis' ? <Minus className="size-4" strokeWidth={2.5} /> : vald && <Check className="size-4" strokeWidth={2.5} />}
          </span>
        )}
      </span>
    </button>
  )
}
