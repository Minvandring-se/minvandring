import { ChevronDown } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { Zonikon } from '@/moduler/utrustning/komponenter/Zonikon'
import { underrubrik } from '@/moduler/utrustning/komponenter/Listrad'
import { Sakrader, type Radhjalp } from '@/moduler/utrustning/komponenter/Sakrader'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import type { Kategorigrupp, KategoriNyckel } from '@/moduler/utrustning/logik/forrad'
import { sortera, type Listval } from '@/moduler/utrustning/logik/forradslista'
import { grupperaKategori } from '@/moduler/utrustning/logik/plaggtyp'
import { grupperaZon, type ZonNyckel } from '@/moduler/utrustning/logik/zoner'
import { cn } from '@/lib/utils'

/**
 * En kategori i listan: på sidans vita bakgrund med en linje under, med kategorins symbol, namnet och vikten överst. Hela rubriken är en
 * knapp som fäller ihop och öppnar kategorin. Hopfälld visar den antalet och hur många som är valda. Under står sakerna, grupperade efter sort (kläderna
 * efter plaggtyp, annat efter underkategori) med en mellanrubrik. Ordningen gäller inom varje sort. forst är en egen del före sakerna, som Anpassade kök i Kök. Med zon är det en zon ur bilden, till exempel Överkropp,
 * och sakerna grupperas efter zonens sorter. Med rubrikrad går den inte att fälla ihop, och sorterna står efter rubriken.
 */
export function Kategoridel({
  grupp,
  sortering,
  oppen,
  onVaxlaOppen,
  forst,
  rubrikrad = false,
  flikar,
  enSort = false,
  zon,
  ...radhjalp
}: {
  grupp: Kategorigrupp
  sortering: Listval['sortering']
  oppen: boolean
  onVaxlaOppen: () => void
  forst?: ReactNode
  /** Man tittar på bara den här kategorin: rubriken står fast, med sorterna på samma rad. */
  rubrikrad?: boolean
  /** Sorterna att välja bland, till höger om rubriken i rubrikraden. */
  flikar?: ReactNode
  /** En sort är vald i flikarna, så mellanrubriken syns inte. */
  enSort?: boolean
  zon?: ZonNyckel
} & Radhjalp) {
  const id = useId()
  const ordnade = sortera(grupp.saker, sortering)
  const grupper = zon ? grupperaZon(zon, ordnade) : grupperaKategori(grupp.kategori.nyckel, ordnade)
  const valda = grupp.saker.filter((s) => radhjalp.valda.has(s.id)).length
  return (
    <section aria-labelledby={id} className="border-b border-muted-foreground/35 pb-2 last-of-type:border-b-0 lg:pb-3">
      {rubrikrad ? (
        <div className="flex items-stretch border-b border-border pt-1.5 @xl:pt-3">
          <div className="flex max-w-[46%] shrink-0 flex-col justify-center py-1.5">
            <h2 id={id} className="text-xl leading-tight tracking-[-0.01em] @xl:text-2xl">
              {grupp.kategori.etikett}
            </h2>
            {grupp.saker.length > 0 && (
              <p className="text-[0.8125rem] text-muted-foreground tabular-nums">
                <Viktsumma saker={grupp.saker} enRad utanAntal />
              </p>
            )}
          </div>
          {flikar && (
            <>
              <span aria-hidden className="mx-3.5 my-3 w-px shrink-0 bg-border @xl:mx-6" />
              {flikar}
            </>
          )}
        </div>
      ) : (
        <h2 id={id} className="text-[1.0625rem] leading-tight tracking-[-0.01em] @xl:text-xl">
          <button
            type="button"
            aria-expanded={oppen}
            aria-controls={`${id}-saker`}
            onClick={onVaxlaOppen}
            className="flex min-h-12 w-full cursor-pointer items-center gap-1 rounded-xl py-1.5 text-left transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-ring @xl:min-h-15 @xl:gap-4"
          >
            <span className="mr-1.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-band @xl:mr-0 @xl:size-9">
              <Zonikon val={zon ? { zon } : { kategori: grupp.kategori.nyckel as KategoriNyckel }} />
            </span>
            <span className="min-w-0 flex-1">
              {grupp.kategori.etikett}
              {!oppen && grupp.saker.length > 0 && (
                <span className="text-sm font-normal tracking-normal whitespace-nowrap text-muted-foreground tabular-nums">
                  {' '}
                  ({grupp.saker.length}
                  {valda > 0 && `, ${valda} ${valda === 1 ? 'vald' : 'valda'}`})
                </span>
              )}
            </span>
            {grupp.saker.length > 0 && (
              <span className="shrink-0 text-sm font-normal @xl:text-[0.9375rem] tracking-normal text-muted-foreground tabular-nums">
                <Viktsumma saker={grupp.saker} enRad utanAntal />
              </span>
            )}
            {/* Lika bred som knappen på raderna, så att alla vikter står i samma kolumn. */}
            <span className="flex w-14 shrink-0 justify-center max-@xl:-mr-1.5 @xl:w-26 @xl:justify-end">
              <ChevronDown className={cn('size-5 text-primary transition-transform', oppen && 'rotate-180')} aria-hidden />
            </span>
          </button>
        </h2>
      )}
      <div id={`${id}-saker`} hidden={!oppen && !rubrikrad} className={cn('pb-2 @xl:pb-3', !rubrikrad && '@xl:pl-13')}>
        {forst}
        {grupper.map((g) => (
          <div key={g.nyckel}>
            <h3 id={`${id}-${g.nyckel}`} className={enSort ? 'sr-only' : underrubrik}>
              {g.etikett}
            </h3>
            <Sakrader saker={g.saker} etikett={`${id}-${g.nyckel}`} {...radhjalp} />
          </div>
        ))}
      </div>
    </section>
  )
}
