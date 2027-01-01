import { TriangleAlert } from 'lucide-react'
import { useUtanforLed } from '@/moduler/turer/hookar/useUtanforLed'
import { linjeKm, type Punkt } from '@/moduler/turer/logik/karta'
import { utanforText } from '@/moduler/turer/logik/utanforled'
import { cn } from '@/lib/utils'

/** Den orange triangeln som betyder att man går utanför de markerade lederna. */
export function Ledtriangel({ className }: { className?: string }) {
  return <TriangleAlert className={cn('size-5 shrink-0 fill-hjortron text-yta-stark', className)} aria-hidden />
}

/** Triangeln i listan med alla dagar, för en ritad dag som går utanför led. */
export function UtanforLedMarke({ linje }: { linje: readonly Punkt[] }) {
  return utanforText(useUtanforLed(linje), linjeKm(linje)) ? (
    <>
      <Ledtriangel className="ml-1.5 inline-block align-text-bottom" />
      <span className="sr-only">Går utanför led</span>
    </>
  ) : null
}

/** Liten varning när en ritad dag går där ingen markerad led går. */
export function UtanforLed({ linje }: { linje: readonly Punkt[] }) {
  const text = utanforText(useUtanforLed(linje), linjeKm(linje))
  return text ? (
    <p role="status" className="flex gap-2 text-sm font-semibold text-pretty">
      <Ledtriangel />
      {text}
    </p>
  ) : null
}
