import { Check, Columns2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { useJamfor } from '@/moduler/jamfor/hookar/useJamfor'
import type { Jamforsak } from '@/moduler/jamfor/logik/jamfor'
import { cn } from '@/lib/utils'

/**
 * Knappen Jämför: lägger saken i jämförelsen, eller tar bort den om den redan är vald. Med kant i detaljvyns fot, och
 * liten på korten i listan. Är två redan valda frågar listen vilken som ska ersättas.
 *
 * I en saks vy (vy är vyns adressparameter) stänger knappen vyn och öppnar jämförelsen direkt, där man väljer den andra
 * saken. rad är kortets data-detalj när det är ett annat än vyns parameter. Saknar sidan Jämför-listen, som en påse
 * öppnad i en tur, läggs saken bara till.
 */
export function JamforKnapp({ sak, liten = false, vy, rad, className }: { sak: Jamforsak; liten?: boolean; vy?: string; rad?: string; className?: string }) {
  const { saker, lista, vaxla, borja } = useJamfor()
  const detalj = useDetaljParam(vy ?? '')
  const direkt = vy !== undefined && lista
  const vald = !direkt && saker.some((s) => s.id === sak.id)
  const Ikon = vald ? Check : Columns2
  return (
    <Button
      variant="outline"
      aria-pressed={direkt ? undefined : vald}
      aria-haspopup={direkt ? 'dialog' : undefined}
      aria-label={liten ? `Jämför ${sak.namn}` : undefined}
      onClick={(e) => {
        // På korten ligger knappen bredvid knappen som öppnar kortet. Klicket ska bara gälla jämförelsen.
        e.stopPropagation()
        if (!direkt) return vaxla(sak)
        borja(sak)
        detalj.bytTill('jamfor', '1', rad)
      }}
      className={cn(liten && 'px-3', vald && 'border-primary bg-primary-soft text-primary hover:bg-primary-soft', className)}
    >
      <Ikon className="size-4" aria-hidden />
      Jämför
    </Button>
  )
}
