import { Lock } from 'lucide-react'
import { Link } from 'react-router'
import { textlankStil } from '@/components/ui/knappStil'
import { cn } from '@/lib/utils'
import { formateraVikt } from '@/moduler/utrustning'
import type { AlltidMedSak } from '@/moduler/packning/logik/alltidMed'

/** Ens egna saker i Alltid med, sist i ens egen packlista. Läses direkt från profilen och syns bara för en själv. */
export function AlltidMedIPacklistan({ saker }: { saker: readonly AlltidMedSak[] }) {
  return (
    <div className="space-y-1">
      <h3 className="flex items-center gap-2 text-base font-semibold">
        <Lock className="size-4 text-muted-foreground" aria-hidden />
        Alltid med
      </h3>
      <p className="text-sm text-muted-foreground">
        Bara du ser dem.{' '}
        <Link to="/installningar" className={cn(textlankStil, 'min-h-0')}>
          Ändra under Inställningar
        </Link>
      </p>
      <ul className="divide-y divide-border">
        {saker.map((s) => (
          <li key={s.id} className="flex min-h-11 items-center justify-between gap-3 py-2">
            <span className="min-w-0 break-words">{s.namn}</span>
            <span className="shrink-0 text-sm tabular-nums">{s.vikt_g === null ? 'Ingen vikt' : formateraVikt(s.vikt_g)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
