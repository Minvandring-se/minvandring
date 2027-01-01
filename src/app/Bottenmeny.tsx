import { Plus } from 'lucide-react'
import { Link } from 'react-router'
import { Menyikon } from '@/app/Menyikon'
import { BOTTENMENY, SIDOR, UNDERSIDOR, type Sida } from '@/lib/meny'
import { useNyTur } from '@/moduler/turer'
import { cn } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'

/**
 * Bottenmenyn i mobil: fyra sidor och Ny tur som ett stort plus i mitten, så att den går att nå från alla sidor. Vänner
 * och Inställningar nås från ikonerna överst.
 */
export function Bottenmeny({ aktiv }: { aktiv: Sida | null }) {
  const nyTur = useNyTur().lank()
  const rader = BOTTENMENY.map(({ sida, kort }) => {
    const markerad = aktiv === sida
    return (
      <li key={sida}>
        <Link
          to={SIDOR[sida].till}
          // En sida med delar markerar delen i flikraden som page, och sidan här bara som aktuell.
          aria-current={markerad ? (UNDERSIDOR[sida] ? 'true' : 'page') : undefined}
          className={cn(
            'flex min-h-16 w-full flex-col items-center justify-center gap-1 text-[0.8125rem] transition-colors hover:bg-muted/60',
            fokus,
            markerad ? 'font-bold text-foreground' : 'font-medium text-muted-foreground',
          )}
        >
          <Menyikon sida={sida} storlek={24} aktiv={markerad} className={markerad ? 'text-accent' : undefined} />
          <span>{kort}</span>
        </Link>
      </li>
    )
  })
  rader.splice(
    2,
    0,
    <li key="ny-tur">
      <Link
        to={nyTur.to}
        state={nyTur.state}
        className={cn('group flex min-h-16 w-full flex-col items-center justify-end gap-1 pb-2 text-[0.8125rem] font-bold text-foreground', fokus)}
      >
        <span className="-mt-6 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground ring-6 ring-background transition-colors group-hover:bg-primary-hover">
          <Plus className="size-7" strokeWidth={2.5} aria-hidden />
        </span>
        <span>Ny tur</span>
      </Link>
    </li>,
  )
  return (
    <nav aria-label="Huvudmeny" className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-5">{rader}</ul>
    </nav>
  )
}
