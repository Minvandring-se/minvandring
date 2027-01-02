import { useEffect, useRef, type ReactNode } from 'react'
import { Zonikon } from '@/moduler/utrustning/komponenter/Zonikon'
import type { Menyknapp } from '@/moduler/utrustning/logik/forradslista'
import { SCENNAMN, type Bildval, type Scen } from '@/moduler/utrustning/logik/zoner'
import { sakerText } from '@/moduler/packning'
import { cn } from '@/lib/utils'

/**
 * Kategorierna i två grupper, Kläder och skor och Utrustning: lodrätt till vänster på dator, och en rad runda ikoner att
 * dra i sidled i mobil, där bara gruppen som bilden visar är med. Valet är detsamma som ett tryck i bilden. Den valda är
 * fylld, och listan visar bara den. Streckad ring i rost är en kategori man inte har något i än.
 */
export function Kategorival({
  grupper,
  antal,
  vald,
  scen,
  onValj,
}: {
  grupper: Record<Scen, readonly Menyknapp[]>
  /** Alla träffar, för Allt. */
  antal: number
  /** Nyckeln för zonen eller kategorin. Tom text är Allt. */
  vald: string
  /** Gruppen som syns i mobil, eller null för båda. */
  scen: Scen | null
  onValj: (val: Bildval | null) => void
}) {
  const rad = useRef<HTMLDivElement>(null)
  // Den valda hålls synlig i raden, utan att sidan rullar.
  useEffect(() => {
    const del = rad.current
    const knapp = del?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (del && knapp) del.scrollTo({ left: knapp.offsetLeft - (del.clientWidth - knapp.clientWidth) / 2 })
  }, [vald, scen])
  return (
    <nav aria-label="Kategorier i förrådet" className="min-h-0 lg:overflow-y-auto lg:tunn-scroll">
      <div ref={rad} className="relative flex gap-0.5 overflow-x-auto px-1 py-1 [scrollbar-width:none] sm:px-3 lg:block lg:p-0">
        <Ring etikett="Allt" kort="Allt" antal={antal} vald={vald === ''} onClick={() => onValj(null)}>
          <span className="text-base font-bold tabular-nums lg:text-sm">{antal}</span>
        </Ring>
        {(['klader', 'utrustning'] as const).map((grupp) => (
          <div key={grupp} role="group" aria-label={SCENNAMN[grupp]} className={cn('flex gap-0.5 lg:mt-3 lg:block lg:border-t lg:border-border lg:pt-3', scen !== null && scen !== grupp && 'max-lg:hidden')}>
            <p aria-hidden className="px-1.5 pb-1 text-sm text-muted-foreground max-lg:hidden">
              {SCENNAMN[grupp]}
            </p>
            {grupper[grupp].map((k) => {
              const ar = k.nyckel === vald
              return (
                <Ring key={k.nyckel} etikett={k.etikett} kort={k.kort} antal={k.antal} vald={ar} saknas={k.saknas} onClick={() => onValj(k.val)}>
                  <Zonikon val={k.val} className={ar ? 'text-primary-foreground' : k.saknas ? 'text-accent' : undefined} />
                </Ring>
              )
            })}
          </div>
        ))}
      </div>
    </nav>
  )
}

/** Ett val: en rund ikon med namnet under i mobil, och bredvid med antalet till höger på dator. */
function Ring({ etikett, kort, antal, vald, saknas = false, onClick, children }: { etikett: string; kort: string; antal: number; vald: boolean; saknas?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={`${etikett}, ${sakerText(antal)}`}
      aria-pressed={vald}
      onClick={onClick}
      className={cn(
        'group flex w-16 shrink-0 cursor-pointer flex-col items-center gap-1 rounded-knapp py-1 text-xs leading-tight font-medium transition-colors hover:text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring lg:min-h-11 lg:w-full lg:flex-row lg:gap-3 lg:px-1.5 lg:text-left lg:text-base',
        vald && 'font-bold lg:bg-primary-soft',
      )}
    >
      <span
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-full border-2 transition-colors lg:size-8 lg:border-[1.5px]',
          vald ? 'border-primary bg-primary text-primary-foreground' : saknas ? 'border-dashed border-accent group-hover:bg-accent-soft' : 'border-primary group-hover:bg-primary-soft',
        )}
      >
        {children}
      </span>
      <span className="lg:flex-1">
        <span className="lg:hidden">{kort}</span>
        <span className="hidden lg:inline">{etikett}</span>
      </span>
      {etikett !== 'Allt' && <span className="hidden pr-1.5 font-normal text-muted-foreground tabular-nums lg:inline">{antal}</span>}
    </button>
  )
}
