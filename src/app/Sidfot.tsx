import { Link } from 'react-router'
import { Kontaktlank } from '@/components/Kontaktlank'
import { KONTAKT_LANK } from '@/lib/kontakt'
import { cn } from '@/lib/utils'

const lank =
  'inline-flex min-h-11 items-center rounded-sm underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/**
 * Sidfoten längst ner på alla sidor utom startsidan, både i mobil och på dator: kontakt,
 * integritetspolicyn och källorna. Den står inte i sidomenyn, så att menyn ryms utan att rullas.
 */
export function Sidfot({ className }: { className?: string }) {
  return (
    <footer className={cn('border-t border-border pt-2 text-sm text-muted-foreground', className)}>
      <ul className="flex flex-wrap items-center justify-center gap-x-5">
        {KONTAKT_LANK && (
          <li>
            <Kontaktlank className={lank}>Kontakt och feedback</Kontaktlank>
          </li>
        )}
        <li>
          <Link to="/integritet" className={lank}>
            Integritetspolicy
          </Link>
        </li>
        <li>
          <Link to="/kallor" className={lank}>
            Källor
          </Link>
        </li>
      </ul>
    </footer>
  )
}
