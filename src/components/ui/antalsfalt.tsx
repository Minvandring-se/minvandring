import { Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'

const GRANS = 'aria-disabled:pointer-events-none aria-disabled:opacity-50'

/**
 * Ett antal som alltid är minst 1, med minus och plus i ett formulär (radens panel, Lägg till i packlista). Etiketten står
 * ovanför och anges med labelledby. Vid gränsen är knappen kvar och har kvar fokus, men gör inget. Ska man också kunna välja bort saken på raden finns Antalsval.
 */
export function Antalsfalt({ labelledby, namn, antal, max, disabled, onAntal }: { labelledby: string; /** Vad antalet gäller, när det finns flera fält på sidan. */ namn?: string; antal: number; max: number; disabled?: boolean; onAntal: (antal: number) => void }) {
  const av = namn ? ` ${namn}` : ''
  return (
    <div role="group" aria-labelledby={labelledby} className="flex items-center gap-1">
      <Button variant="outline" size="ikon" type="button" aria-label={`Minska antal${av}`} disabled={disabled} aria-disabled={antal <= 1} className={GRANS} onClick={() => antal > 1 && onAntal(antal - 1)}>
        <Minus className="size-4" aria-hidden />
      </Button>
      <span aria-live="polite" className="min-w-9 text-center font-semibold tabular-nums">
        {antal}
      </span>
      <Button variant="outline" size="ikon" type="button" aria-label={`Öka antal${av}`} disabled={disabled} aria-disabled={antal >= max} className={GRANS} onClick={() => antal < max && onAntal(antal + 1)}>
        <Plus className="size-4" aria-hidden />
      </Button>
    </div>
  )
}
