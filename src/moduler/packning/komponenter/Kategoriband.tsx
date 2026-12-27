import type { ReactNode } from 'react'
import { kategorifarg } from '@/moduler/utrustning'
import { cn } from '@/lib/utils'

/**
 * Det smala bandet med kategorins namn i packlistan, i Packa och i Lägg till utrustning: samma svaga ton som
 * underrubrikerna i Mitt förråd. Till höger kan vikten eller hur mycket som är packat stå. Bandet går ut till ytans
 * kanter, så ytan runt om ska inte ha någon egen luft på sidorna.
 */
export function Kategoriband({ id, kategori, ikon, hoger, className, children }: { id?: string; kategori: string; ikon?: ReactNode; hoger?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={cn('flex items-center justify-between gap-3 px-4 py-1.5 text-sm sm:px-6', kategorifarg(kategori).ton, className)}>
      <h3 id={id} className="flex min-w-0 items-center gap-2 font-sans text-sm font-semibold tracking-normal text-primary">
        {ikon}
        {children}
      </h3>
      {hoger && <span className="shrink-0 text-muted-foreground tabular-nums">{hoger}</span>}
    </div>
  )
}
