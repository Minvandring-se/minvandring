import { CalendarDays, Flag, MapPin, Route, type LucideIcon } from 'lucide-react'
import { turfakta, type Turfakta } from '@/moduler/turer/logik/turlista'
import { cn } from '@/lib/utils'

const IKON: Record<Turfakta['nyckel'], LucideIcon> = { datum: CalendarDays, dagar: Route, plats: MapPin, start: Flag }

/**
 * Turens fakta (turfakta) som ikon och text, i turens huvud och på Nästa tur-kortet: en rad som bryter naturligt på
 * dator och en uppgift per rad i mobil. Ikonerna har samma storlek och färg som texten.
 */
export function Faktarad({ tur, className }: { tur: Parameters<typeof turfakta>[0]; className?: string }) {
  return (
    <ul className={cn('flex flex-col gap-1.5 text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-6 sm:gap-y-1.5', className)}>
      {turfakta(tur).map((f) => {
        const Symbol = IKON[f.nyckel]
        return (
          <li key={f.nyckel} className="flex min-w-0 items-center gap-2">
            <Symbol className="size-[1em] shrink-0" aria-hidden />
            <span className="min-w-0 break-words">{f.text}</span>
          </li>
        )
      })}
    </ul>
  )
}
