import { TriangleAlert } from 'lucide-react'
import { LAS_FORPACKNINGEN, type Varning } from '@/moduler/mat/logik/kost'
import { cn } from '@/lib/utils'

/** Den korta kostraden under en rätts eller saks namn: "Passar inte Oscar" i rost, eller dämpat. */
export function Kostkort({ text, dampad }: { text: string; dampad: boolean }) {
  return (
    <span className={cn('mt-0.5 flex items-start gap-1 text-xs font-medium', dampad ? 'text-muted-foreground' : 'text-accent-strong')}>
      <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
      <span className="min-w-0 wrap-anywhere">{text}</span>
    </span>
  )
}

/** Hela varningarna, det som säkert inte passar i rost och det okända dämpat, med Läs alltid på förpackningen. */
export function Kostvarningar({ varningar, className }: { varningar: readonly Varning[]; className?: string }) {
  if (varningar.length === 0) return null
  return (
    <ul className={cn('space-y-0.5 text-sm', className)}>
      {varningar.map((v) => (
        <li key={v.text} className={v.okand ? 'text-muted-foreground' : 'font-medium text-accent-strong'}>
          {v.text}
        </li>
      ))}
      {varningar.some((v) => v.okand) && <li className="text-muted-foreground">{LAS_FORPACKNINGEN}</li>}
    </ul>
  )
}
