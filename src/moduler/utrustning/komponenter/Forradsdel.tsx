import type { ReactNode } from 'react'
import { BANDLUFT } from '@/components/ui/band'
import { kategorihuvud } from '@/moduler/utrustning/komponenter/kategorihuvud'
import { cn } from '@/lib/utils'

/**
 * En del av förrådets lista, för en kategori eller Egna kök: ett band från kant till kant med namnet stort, antalet och
 * vikten, och raderna direkt under. Från md står delarna i två kolumner. Varannan är tonad, i schackmönster när de står
 * bredvid varandra. Ensam är den enda delen på sidan, till exempel vid ett filter.
 */
export function Forradsdel({
  nyckel,
  etikett,
  antal,
  vikt,
  plats,
  ensam = false,
  children,
}: {
  nyckel: string
  etikett: string
  /** Antalet efter namnet, dämpat. */
  antal?: number
  vikt?: ReactNode
  /** Delens plats i listan, från 0. */
  plats: number
  ensam?: boolean
  children: ReactNode
}) {
  const id = kategorihuvud(nyckel)
  const vanster = plats % 2 === 0
  return (
    <section
      aria-labelledby={id}
      className={cn('min-w-0 pt-6 pb-4 lg:pt-9 lg:pb-7', BANDLUFT, vanster && 'max-md:bg-band', (ensam || plats % 4 === 0 || plats % 4 === 3) && 'md:bg-band')}
    >
      <div className={cn('@container w-full', ensam ? 'mx-auto max-w-[75rem]' : cn('mx-auto max-w-[35rem]', vanster ? 'md:mr-0' : 'md:ml-0'))}>
        <div className="mb-2 flex items-baseline justify-between gap-4">
          <h2
            id={id}
            tabIndex={-1}
            className="min-w-0 scroll-mt-9 rounded-sm text-[1.5625rem] leading-[1.1] tracking-[-0.03em] text-primary wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring lg:text-3xl"
          >
            {etikett}
            {antal !== undefined && <span className="ml-2 text-base font-normal tracking-normal text-muted-foreground tabular-nums">{antal}</span>}
          </h2>
          {vikt && <p className="shrink-0 text-right text-[1.0625rem] leading-tight font-semibold text-primary tabular-nums">{vikt}</p>}
        </div>
        {children}
      </div>
    </section>
  )
}
