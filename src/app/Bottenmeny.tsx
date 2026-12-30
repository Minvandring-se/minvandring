import { Link } from 'react-router'
import { Menyikon } from '@/app/Menyikon'
import { MENY, SIDOR, UNDERSIDOR, type Sida } from '@/lib/meny'
import { cn } from '@/lib/utils'

/** Bottenmenyn i mobil: samma fem sidor och samma ordning som sidomenyn. Inställningar nås från bilden överst. */
export function Bottenmeny({ aktiv }: { aktiv: Sida | null }) {
  return (
    <nav
      aria-label="Huvudmeny"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {MENY.map((sida) => {
          const markerad = aktiv === sida
          const { namn, till } = SIDOR[sida]
          return (
            <li key={sida}>
              <Link
                to={till}
                // En sida med delar markerar delen i flikraden som page, och sidan här bara som aktuell.
                aria-current={markerad ? (UNDERSIDOR[sida] ? 'true' : 'page') : undefined}
                className={cn(
                  'flex min-h-16 w-full flex-col items-center justify-center gap-0.5 text-xs transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                  markerad ? 'font-semibold text-primary' : 'font-medium text-muted-foreground',
                )}
              >
                <Menyikon sida={sida} storlek={24} aktiv={markerad} />
                <span>{namn}</span>
                {/* Markerad flik: fet text, fetare ikon och ett kort rostfärgat streck under. */}
                <span aria-hidden className={cn('h-[3px] w-[18px] rounded-full', markerad ? 'bg-accent' : 'bg-transparent')} />
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
