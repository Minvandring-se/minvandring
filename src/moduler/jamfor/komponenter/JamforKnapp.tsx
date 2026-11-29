import { Check, Columns2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useJamfor } from '@/moduler/jamfor/hookar/useJamfor'
import type { Jamforsak } from '@/moduler/jamfor/logik/jamfor'
import { cn } from '@/lib/utils'

/**
 * Knappen Jämför: lägger saken i jämförelsen, eller tar bort den om den redan är vald. Med kant i detaljvyns fot, och
 * liten på korten i listan. Är två redan valda frågar listen vilken som ska ersättas.
 */
export function JamforKnapp({ sak, liten = false, className }: { sak: Jamforsak; liten?: boolean; className?: string }) {
  const { saker, vaxla } = useJamfor()
  const vald = saker.some((s) => s.id === sak.id)
  const Ikon = vald ? Check : Columns2
  return (
    <Button
      variant="outline"
      aria-pressed={vald}
      aria-label={liten ? `Jämför ${sak.namn}` : undefined}
      onClick={(e) => {
        // På korten ligger knappen bredvid knappen som öppnar kortet. Klicket ska bara gälla jämförelsen.
        e.stopPropagation()
        vaxla(sak)
      }}
      className={cn(liten && 'px-3', vald && 'border-primary bg-primary-soft text-primary hover:bg-primary-soft', className)}
    >
      <Ikon className="size-4" aria-hidden />
      Jämför
    </Button>
  )
}
