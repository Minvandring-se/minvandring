import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { Kategoriikon } from '@/moduler/utrustning/komponenter/Kategoriikon'
import type { KategoriNyckel } from '@/moduler/utrustning/logik/forrad'
import { namnMedSlut } from '@/moduler/utrustning/logik/forradsrad'
import { cn } from '@/lib/utils'

/**
 * Ett kort i förrådets lista, för en kategori eller Egna kök: ett huvud med ikon, namn, antal, vikt och pil, som fäller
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
  const { borjan, slut } = namnMedSlut(etikett)
  return (
    <section aria-labelledby={`${id}-rubrik`} className="overflow-hidden rounded-lg border border-border bg-card">
      <h2 id={`${id}-rubrik`} className="font-sans text-[0.96875rem] leading-snug tracking-normal">
        <button
          type="button"
          aria-expanded={oppen}
          aria-controls={`${id}-saker`}
          onClick={onVaxla}
          className="grid min-h-13 w-full cursor-pointer grid-cols-[1.25rem_minmax(0,1fr)_auto_1.375rem] items-center gap-x-1.75 bg-muted/50 py-2 pr-3 pl-3.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring max-[359px]:grid-cols-[1.25rem_minmax(0,1fr)_1.375rem] @4xl:min-h-12"
        >
          <span className="max-[359px]:row-span-2">
            <Kategoriikon kategori={ikon} storlek={21} />
          </span>
          <span className={cn('min-w-0 pl-0.5 font-semibold', !vikt && 'max-[359px]:row-span-2')}>
            {borjan}
            <span className={cn(antal.length < 6 && 'whitespace-nowrap')}>
              {slut} <span className="font-normal whitespace-nowrap text-muted-foreground tabular-nums">{antal}</span>
            </span>
          </span>
          {vikt && (
            <span className="text-right text-[0.90625rem] leading-tight font-semibold tabular-nums max-[359px]:col-start-2 max-[359px]:row-start-2 max-[359px]:pl-0.5 max-[359px]:text-left">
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
