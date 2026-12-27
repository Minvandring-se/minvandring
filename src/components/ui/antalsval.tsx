import { Minus, Plus } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * Lägg till med antal på raden: ett plus tills något är valt, sedan minus, antalet och plus. Plusknappen står kvar på
 * samma plats, så att man kan trycka flera gånger i rad. Minus på 1 tar bort valet, och då går fokus till plusset.
 */
export function Antalsval({ namn, antal, max, onAntal, className }: { namn: string; antal: number; max: number; onAntal: (antal: number) => void; className?: string }) {
  const plus = useRef<HTMLSpanElement>(null)
  const valt = antal > 0
  return (
    <span role="group" aria-label={`Antal ${namn}`} className={cn('flex shrink-0 items-center rounded-knapp transition-colors motion-reduce:transition-none', valt && 'bg-primary-soft text-primary', className)}>
      {valt && (
        <Button
          type="button"
          variant="ghost"
          size="ikon"
          aria-label={antal === 1 ? `Ta bort ${namn}` : `Minska antal ${namn}`}
          onClick={() => {
            if (antal === 1) plus.current?.querySelector('button')?.focus()
            onAntal(antal - 1)
          }}
        >
          <Minus className="size-4" aria-hidden />
        </Button>
      )}
      <span aria-live="polite" className={cn('text-center font-semibold tabular-nums', valt && 'min-w-6')}>
        {valt ? antal : null}
      </span>
      <span ref={plus} className="flex">
        <Button
          type="button"
          variant={valt ? 'ghost' : 'outline'}
          size="ikon"
          aria-label={valt ? `Öka antal ${namn}` : `Lägg till ${namn}`}
          disabled={antal >= max}
          className="text-primary"
          onClick={() => onAntal(antal + 1)}
        >
          <Plus className="size-4" aria-hidden />
        </Button>
      </span>
    </span>
  )
}
