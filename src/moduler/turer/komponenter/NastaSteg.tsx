import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Sektion } from '@/components/ui/sektion'
import type { Steg } from '@/moduler/turer/logik/nastaSteg'

/**
 * Turens riktiga nästa steg, överst på översikten (nastaSteg). Varje steg är en länk dit man gör det. null medan
 * packlistan, matplanen, etapperna och uppgifterna hämtas.
 */
export function NastaSteg({ steg, className }: { steg: readonly Steg[] | null; className?: string }) {
  return (
    <Sektion rubrik="Nästa steg" className={className}>
      {steg === null ? (
        <Laddar text="Hämtar turens nästa steg" className="space-y-2">
          <Skelett className="h-11 rounded-lg" />
          <Skelett className="h-11 rounded-lg" />
        </Laddar>
      ) : steg.length === 0 ? (
        <p className="text-muted-foreground">Inget mer att göra just nu. Titta in igen när något ändras i gruppen.</p>
      ) : (
        <ul className="divide-y divide-border">
          {steg.map((s) => (
            <li key={s.nyckel}>
              <Link
                to={s.till}
                className="group flex min-h-11 items-center justify-between gap-3 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="min-w-0">
                  <span className="block font-medium break-words group-hover:underline">{s.text}</span>
                  {s.under && <span className="block text-sm break-words text-muted-foreground">{s.under}</span>}
                </span>
                <ChevronRight className="size-5 shrink-0 text-primary" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Sektion>
  )
}
