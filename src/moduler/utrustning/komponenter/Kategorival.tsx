import { useEffect, useRef } from 'react'
import { Kategoriikon } from '@/moduler/utrustning/komponenter/Kategoriikon'
import type { Kategoriknapp } from '@/moduler/utrustning/logik/forradslista'
import type { KategoriNyckel } from '@/moduler/utrustning/logik/forrad'
import { cn } from '@/lib/utils'

/**
 * Kategorierna som runda ikoner med antal: lodrätt till vänster på dator och en rad att dra i sidled i mobil. Den valda
 * är fylld, och listan visar bara den. Allt visar hela förrådet och har antalet i ringen. Streckad ring i rost är en
 * kategori man inte har något i än, och öppnar Lägg till utrustning.
 */
export function Kategorival({
  val,
  vald,
  onValj,
  onLaggTill,
}: {
  val: readonly Kategoriknapp[]
  vald: KategoriNyckel | ''
  onValj: (kategori: KategoriNyckel | '') => void
  onLaggTill: (kategori: KategoriNyckel) => void
}) {
  const rad = useRef<HTMLUListElement>(null)
  // Den valda hålls synlig i raden, utan att sidan rullar.
  useEffect(() => {
    const ul = rad.current
    const knapp = ul?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (ul && knapp) ul.scrollTo({ left: knapp.offsetLeft - (ul.clientWidth - knapp.clientWidth) / 2 })
  }, [vald])
  return (
    <nav aria-label="Kategorier i förrådet" className="min-h-0 lg:overflow-y-auto">
      <ul ref={rad} className="relative flex gap-0.5 overflow-x-auto px-1 py-2 [scrollbar-width:none] sm:px-3 lg:flex-col lg:p-0">
        {val.map(({ nyckel, etikett, kort, antal, saknas }) => {
          const ar = nyckel === vald
          return (
            <li key={nyckel} className="shrink-0">
              <button
                type="button"
                aria-label={saknas ? `Lägg till i ${etikett}` : `${etikett}, ${antal}`}
                aria-haspopup={saknas ? 'dialog' : undefined}
                aria-pressed={saknas ? undefined : ar}
                onClick={() => (saknas && nyckel ? onLaggTill(nyckel) : onValj(nyckel))}
                className={cn(
                  'group flex w-18 cursor-pointer flex-col items-center gap-1 rounded-knapp py-1 text-[0.8125rem] leading-tight font-medium transition-colors hover:text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring lg:w-full lg:flex-row lg:gap-3 lg:px-1.5 lg:py-0.5 lg:text-left lg:text-base',
                  ar && 'font-bold lg:bg-primary-soft',
                )}
              >
                <span
                  className={cn(
                    'flex size-12 shrink-0 items-center justify-center rounded-full border-2 transition-colors lg:size-10',
                    saknas ? 'border-dashed border-accent group-hover:bg-accent-soft' : ar ? 'border-primary bg-primary text-primary-foreground' : 'border-primary group-hover:bg-primary-soft',
                  )}
                >
                  {nyckel ? (
                    <Kategoriikon kategori={nyckel} storlek={22} className={saknas ? 'text-accent' : ar ? 'text-primary-foreground' : undefined} />
                  ) : (
                    <span className="text-[1.0625rem] font-bold tabular-nums">{antal}</span>
                  )}
                </span>
                <span className={cn('lg:flex-1', saknas && 'text-accent-strong')}>
                  <span className="lg:hidden">{kort}</span>
                  <span className="hidden lg:inline">{etikett}</span>
                </span>
                {nyckel && !saknas && <span className="hidden pr-1.5 font-normal text-muted-foreground tabular-nums lg:inline">{antal}</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
