import { Check, Minus } from 'lucide-react'
import type { ReactNode } from 'react'
import { DETALJ_ATTRIBUT } from '@/components/ui/detaljvy'
import { useLangtryck } from '@/moduler/utrustning/hookar/useLangtryck'
import { cn } from '@/lib/utils'

/** Namnet och vikten, och underkategorin emellan när listan är bred. I markeringsläget en spalt för kryssrutan sist. */
const radkolumner = (markerar: boolean) =>
  cn('grid items-center gap-x-3', markerar ? 'grid-cols-[minmax(0,1fr)_auto_1.375rem] @xl:grid-cols-[minmax(0,1fr)_14rem_6.5rem_1.375rem]' : 'grid-cols-[minmax(0,1fr)_auto] @xl:grid-cols-[minmax(0,1fr)_14rem_6.5rem]')

/** Det dämpade efter namnet och i kolumnerna. */
export const dampad = 'text-sm font-normal text-muted-foreground'

/** Linjen mellan raderna, på varje li. */
export const radlinje = 'relative not-first:before:absolute not-first:before:inset-x-0 not-first:before:top-0 not-first:before:h-px not-first:before:bg-border'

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
        radkolumner(markerar),
        // Ytan vid hovring och markering går lite utanför texten, som annars står i linje med rubriken. Fokus får inte hamna bakom raden längst ner.
        '-mx-3 min-h-12 w-[calc(100%+1.5rem)] scroll-mb-44 rounded-sm px-3 cursor-pointer py-2 text-left transition-colors select-none [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-primary-soft disabled:cursor-default disabled:opacity-50',
        vald === true ? 'bg-primary-soft hover:bg-primary-soft' : 'hover:bg-primary-soft/50',
      )}
    >
      {children}
      {markerar && (
        <span
          aria-hidden
          className={cn(
            'flex size-5.5 items-center justify-center rounded-[0.4rem] border-[1.5px]',
            vald ? 'border-primary bg-primary text-primary-foreground' : 'border-kontroll bg-card',
          )}
        >
          {vald === 'delvis' ? <Minus className="size-4" strokeWidth={2.5} /> : vald && <Check className="size-4" strokeWidth={2.5} />}
        </span>
      )}
    </button>
  )
}
