import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface Merrad {
  nyckel: string
  namn: string
  /** Det viktigaste just nu, till exempel "3 rätter utan bärare". */
  text: string
  /** Texten står i rost när något saknas. */
  varning?: boolean
  /** Utan något att öppna, till exempel medan matplanen hämtas, är raden bara text. */
  onOppna?: () => void
}

/** Raderna under packlistan: Vem bär maten, Gas till köket, Det gruppen behöver och Sparade listor. Raden säger läget och öppnar resten. */
export function Merrader({ rader }: { rader: readonly Merrad[] }) {
  if (rader.length === 0) return null
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-yta border border-border bg-card">
      {rader.map((r) => {
        const innehall = (
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{r.namn}</span>
            <span className={cn('block text-sm break-words', r.varning ? 'font-medium text-accent-strong' : 'text-muted-foreground')}>{r.text}</span>
          </span>
        )
        const klass = 'flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left sm:px-6'
        return (
          <li key={r.nyckel}>
            {r.onOppna ? (
              <button type="button" onClick={r.onOppna} className={cn(klass, 'transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring')}>
                {innehall}
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            ) : (
              <div className={klass}>{innehall}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
