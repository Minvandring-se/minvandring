import { Initial } from '@/moduler/mat/komponenter/Initial'
import type { Person } from '@/moduler/mat/komponenter/RadPanel'
import { personviktText, type Personvikt } from '@/moduler/mat/logik/vemBar'

/**
 * Vikt per person överst i Vem bär maten: en staplad stapel per person med utrustningen (grå) och maten (i personens
 * färg), lika skala för alla, ljusare för hens del av det som ingen bär än, och
 * "mat + utrustning = startvikt" bredvid. Saknade vikter står med, aldrig som noll.
 */
export function Personvikter({ personer, farger, vikter, mitt }: { personer: readonly Person[]; farger: ReadonlyMap<string, string>; vikter: ReadonlyMap<string, Personvikt>; mitt: string | null }) {
  const storst = Math.max(1, ...personer.map((p) => vikter.get(p.id)?.start ?? 0))
  const andel = (g: number) => `${(g / storst) * 100}%`
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-sans text-base font-semibold">Vikt per person</h3>
        <p aria-hidden className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-muted-foreground/40" />
            Utrustning
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-primary" />
            Mat, i personens färg
          </span>
        </p>
      </div>
      <ul className="space-y-3">
        {personer.map((p) => {
          const v = vikter.get(p.id) ?? { utrustning: 0, mat: 0, andel: 0, start: 0, saknas: 0 }
          return (
            <li key={p.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1 sm:grid-cols-[auto_8rem_minmax(0,1fr)]">
              <Initial namn={p.namn} farg={farger.get(p.id)} className="size-7 text-xs" />
              <span className="min-w-0 truncate text-sm font-medium">{p.id === mitt ? `${p.namn} (du)` : p.namn}</span>
              <div className="col-span-2 space-y-1 sm:col-span-1">
                <div aria-hidden className="flex h-2.5 overflow-hidden rounded-full bg-muted">
                  <span className="h-full bg-muted-foreground/40" style={{ width: andel(v.utrustning) }} />
                  <span className="h-full bg-primary" style={{ width: andel(v.mat), backgroundColor: farger.get(p.id) }} />
                  <span className="h-full bg-primary opacity-40" style={{ width: andel(v.andel), backgroundColor: farger.get(p.id) }} />
                </div>
                <p className="text-xs text-muted-foreground tabular-nums">{personviktText(v)}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
