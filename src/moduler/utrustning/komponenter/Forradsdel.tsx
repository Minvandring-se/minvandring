import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { BANDLUFT } from '@/components/ui/band'
import { kategorihuvud } from '@/moduler/utrustning/komponenter/kategorihuvud'
import { cn } from '@/lib/utils'

/**
 * En del av förrådets lista, för en kategori eller Egna kök: ett band från kant till kant med namnet stort, antalet och
 * vikten, och raderna direkt under. Ett tryck på rubriken minimerar delen, och namnet och vikten står kvar. Från md står delarna i två kolumner. Varannan är tonad, i schackmönster när de står
 * bredvid varandra. Ensam är den enda delen på sidan, till exempel vid ett filter.
 */
export function Forradsdel({
  nyckel,
  etikett,
  antal,
  vikt,
  plats,
  ensam = false,
  oppen = true,
  onVaxlaOppen,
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
  oppen?: boolean
  /** Utan den går delen inte att minimera, som bland träffarna i en sökning. */
  onVaxlaOppen?: () => void
  children: ReactNode
}) {
  const id = kategorihuvud(nyckel)
  const vanster = plats % 2 === 0
  const innehall = (
    <>
      <span className="min-w-0 flex-1 wrap-anywhere">
        {etikett}
        {antal !== undefined && <span className="ml-2 text-base font-normal tracking-normal text-muted-foreground tabular-nums">{antal}</span>}
      </span>
      {vikt && <span className="shrink-0 text-right text-[1.0625rem] leading-tight font-semibold tracking-normal tabular-nums">{vikt}</span>}
    </>
  )
  return (
    <section
      aria-labelledby={id}
      className={cn('min-w-0', oppen ? 'pt-4 pb-4 lg:pt-7 lg:pb-7' : 'py-2 lg:py-4', BANDLUFT, vanster && 'max-md:bg-band', (ensam || plats % 4 === 0 || plats % 4 === 3) && 'md:bg-band')}
    >
      <div className={cn('@container w-full', ensam ? 'mx-auto max-w-[75rem]' : cn('mx-auto max-w-[35rem]', vanster ? 'md:mr-0' : 'md:ml-0'))}>
        <h2
          id={id}
          tabIndex={-1}
          className={cn('scroll-mt-9 rounded-sm text-[1.5625rem] leading-[1.1] tracking-[-0.03em] text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring lg:text-3xl', oppen && 'mb-1')}
        >
          {onVaxlaOppen ? (
            <button
              type="button"
              aria-expanded={oppen}
              onClick={onVaxlaOppen}
              className="group flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-sm text-left hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
              {innehall}
              <ChevronDown className={cn('size-5 shrink-0 transition-transform motion-reduce:transition-none', oppen && 'rotate-180')} aria-hidden />
            </button>
          ) : (
            <span className="flex min-h-11 items-center gap-3">{innehall}</span>
          )}
        </h2>
        {oppen && children}
      </div>
    </section>
  )
}
