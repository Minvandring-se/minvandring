import { CloudOff } from 'lucide-react'
import { klockslag } from '@/lib/datum'

/** Säger att sidan visar det som sparats på telefonen, och från när. */
export function SparatNotis({ hamtad }: { hamtad: string }) {
  return (
    <p role="status" className="flex items-start gap-2.5 rounded-lg bg-muted p-3 text-sm">
      <CloudOff className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span>
        <span className="font-medium">Du ser det som är sparat på telefonen</span>, från {klockslag(hamtad)}. Det uppdateras när du har nät igen.
      </span>
    </p>
  )
}
