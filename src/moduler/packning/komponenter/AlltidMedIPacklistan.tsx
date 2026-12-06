import { Lock } from 'lucide-react'
import { Link } from 'react-router'
import { textlankStil } from '@/components/ui/knappStil'
import { cn } from '@/lib/utils'
import { formateraVikt } from '@/moduler/utrustning'
import type { AlltidMedSak } from '@/moduler/packning/logik/alltidMed'

/** Ens egna saker i Alltid med, sist i ens egen packlista. Läses direkt från profilen och syns bara för en själv. */
export function AlltidMedIPacklistan({ saker, packade, sparar, onBock }: { saker: readonly AlltidMedSak[]; packade: ReadonlySet<string>; sparar: boolean; onBock: (sak: AlltidMedSak, packad: boolean) => void }) {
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
        {saker.map((s) => {
          const packad = packade.has(s.id)
          return (
            <li key={s.id} className="py-2">
              <label className="flex min-h-11 cursor-pointer items-center gap-3">
                <input type="checkbox" checked={packad} disabled={sparar} onChange={(e) => onBock(s, e.target.checked)} className="size-5 shrink-0 accent-primary" />
                <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
                  <span className={cn('min-w-0 break-words', packad && 'text-muted-foreground line-through')}>{s.namn}</span>
                  <span className="shrink-0 text-sm tabular-nums">{s.vikt_g === null ? 'Ingen vikt' : formateraVikt(s.vikt_g)}</span>
                </span>
              </label>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
