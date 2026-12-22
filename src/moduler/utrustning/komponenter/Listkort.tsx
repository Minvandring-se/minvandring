import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { kategorifarg } from '@/moduler/utrustning/komponenter/kategorifarg'
import { Kategoriikon } from '@/moduler/utrustning/komponenter/Kategoriikon'
import type { KategoriNyckel } from '@/moduler/utrustning/logik/forrad'
import { namnMedSlut } from '@/moduler/utrustning/logik/forradsrad'
import { cn } from '@/lib/utils'

/**
 * Ett kort i förrådets lista, för en kategori eller Egna kök: ett huvud i kategorins färg med ikon, namn, antal, vikt och pil, som fäller
 * ihop och ut innehållet. På de smalaste skärmarna står vikten under namnet. Rubriken har id:t `${id}-rubrik`.
 */
export function Listkort({
  id,
  ikon,
  etikett,
  antal,
  vikt,
  oppen,
  onVaxla,
  children,
}: {
  id: string
  ikon: KategoriNyckel
  etikett: string
  /** Texten i parentesen efter namnet, "(8)". */
  antal: string
  vikt?: ReactNode
  oppen: boolean
  onVaxla: () => void
  children: ReactNode
}) {
  const farg = kategorifarg(ikon)
  const { borjan, slut } = namnMedSlut(etikett)
  return (
    <section aria-labelledby={`${id}-rubrik`} className="overflow-hidden rounded-lg border border-border bg-card">
      <h2 id={`${id}-rubrik`} className="font-sans text-[0.96875rem] leading-snug tracking-normal">
        <button
          type="button"
          aria-expanded={oppen}
          aria-controls={`${id}-saker`}
          onClick={onVaxla}
          className={cn(
            'grid min-h-13 w-full cursor-pointer grid-cols-[1.875rem_minmax(0,1fr)_auto_1.375rem] items-center gap-x-1.5 py-2 pr-3 pl-2.5 text-left text-primary transition-[filter] hover:brightness-[0.97] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring max-[359px]:grid-cols-[1.875rem_minmax(0,1fr)_1.375rem] mork:hover:brightness-115 @4xl:min-h-12',
            farg.yta,
          )}
        >
          <span className={cn('flex size-7.5 items-center justify-center rounded-full max-[359px]:row-span-2', farg.marke)}>
            <Kategoriikon kategori={ikon} storlek={17} className="text-katmarke-ikon" />
          </span>
          <span className={cn('min-w-0 text-[0.9375rem] font-semibold', !vikt && 'max-[359px]:row-span-2')}>
            {borjan}
            <span className={cn(antal.length < 6 && 'whitespace-nowrap')}>
              {slut} <span className="text-sm font-normal whitespace-nowrap text-muted-foreground tabular-nums">{antal}</span>
            </span>
          </span>
          {vikt && (
            <span className="text-right text-[0.90625rem] leading-tight font-semibold tabular-nums max-[359px]:col-start-2 max-[359px]:row-start-2 max-[359px]:text-left">
              {vikt}
            </span>
          )}
          <ChevronDown
            className={cn('col-start-4 size-5 justify-self-end text-muted-foreground transition-transform max-[359px]:col-start-3 max-[359px]:row-span-2 max-[359px]:row-start-1', oppen && 'rotate-180')}
            aria-hidden
          />
        </button>
      </h2>
      <div id={`${id}-saker`} hidden={!oppen}>
        {children}
      </div>
    </section>
  )
}
