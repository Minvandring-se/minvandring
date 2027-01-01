import { TriangleAlert } from 'lucide-react'
import { useUtanforLed } from '@/moduler/turer/hookar/useUtanforLed'
import { linjeKm, type Punkt } from '@/moduler/turer/logik/karta'
import { utanforText } from '@/moduler/turer/logik/utanforled'

/** Liten varning när en ritad dag går där ingen markerad led går. */
export function UtanforLed({ linje }: { linje: readonly Punkt[] }) {
  const text = utanforText(useUtanforLed(linje), linjeKm(linje))
  return text ? (
    <p role="status" className="flex gap-2 text-sm font-semibold text-pretty text-accent-strong">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      {text}
    </p>
  ) : null
}
