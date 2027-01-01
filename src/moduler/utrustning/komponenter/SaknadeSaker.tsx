import { Plus } from 'lucide-react'
import { useId } from 'react'
import type { SaknadGrundsak } from '@/moduler/utrustning/logik/forrad'

/** De fyra tunga som saknas, som rader med en streckad ring. Hela raden öppnar Lägg till utrustning. */
export function SaknadeSaker({ rubrik, saknade, onValj }: { rubrik: string; saknade: readonly SaknadGrundsak[]; onValj: (s: SaknadGrundsak) => void }) {
  const id = useId()
  if (saknade.length === 0) return null
  return (
    <section aria-labelledby={id} className="max-w-3xl">
      <h2 id={id} className="border-b-2 border-primary pb-2 text-2xl leading-tight tracking-[-0.03em] lg:text-[1.75rem]">
        {rubrik}
      </h2>
      <ul>
        {saknade.map((s) => (
          <li key={s.grupp} className="border-b border-border">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => onValj(s)}
              className="group flex min-h-[4.125rem] w-full cursor-pointer items-center gap-3 py-2 text-left hover:text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[1.0625rem] leading-snug font-semibold break-words">{s.rubrik}</span>
                <span className="block text-[0.9375rem] leading-snug break-words text-muted-foreground">{s.hjalp}</span>
              </span>
              <span aria-hidden className="flex size-8.5 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-accent text-accent transition-colors group-hover:bg-accent-soft">
                <Plus className="size-4.5" />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
