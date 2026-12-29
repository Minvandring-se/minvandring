import { hallIhop } from '@/lib/texter'
import type { PackradRad } from '@/lib/typer'
import { listnamn } from '@/moduler/utrustning'

/**
 * Överst i Planera tills jag har valt min första sak: det som brukar väga mest, i stället för en startvikt på 0 g. En rad
 * öppnar samma panel som i listan.
 */
export function BorjaMedTyngsta({ rader, onOppna }: { rader: readonly PackradRad[]; onOppna: (rad: PackradRad) => void }) {
  return (
    <div>
      <h3 className="text-xl">Vad väger din packning?</h3>
      <p className="text-sm text-muted-foreground">Börja med det som brukar väga mest.</p>
      <ul className="mt-1 divide-y divide-border">
        {rader.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => onOppna(r)}
              className="-mx-2 flex min-h-12 w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <span className="min-w-0 break-words">{hallIhop(listnamn(r))}</span>
              <span className="inline-flex min-h-9 shrink-0 items-center rounded-full border border-dashed border-muted-foreground/70 px-3 text-sm font-medium text-primary">Välj din</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
