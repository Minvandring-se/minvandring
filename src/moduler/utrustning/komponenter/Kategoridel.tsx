import { ChevronDown } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { Kategoriikon } from '@/moduler/utrustning/komponenter/Kategoriikon'
import { underrubrik } from '@/moduler/utrustning/komponenter/Listrad'
import { Sakrader, type Radhjalp } from '@/moduler/utrustning/komponenter/Sakrader'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import type { Kategorigrupp, KategoriNyckel } from '@/moduler/utrustning/logik/forrad'
import { sortera, type Listval } from '@/moduler/utrustning/logik/forradslista'
import { grupperaKategori } from '@/moduler/utrustning/logik/plaggtyp'
import { cn } from '@/lib/utils'

/**
 * En kategori i listan: en egen yta i bandets färg, med kategorins symbol, namnet och vikten överst. Hela rubriken är en
 * knapp som fäller ihop och öppnar kategorin. Hopfälld visar den antalet och hur många som är valda. Under står sakerna, grupperade efter sort (kläderna
 * efter plaggtyp, annat efter underkategori) med en mellanrubrik. Ordningen gäller inom varje sort. forst är en egen del före sakerna, som Anpassade kök i Kök.
 */
export function Kategoridel({
  grupp,
  sortering,
  oppen,
  onVaxlaOppen,
  forst,
  ...radhjalp
}: {
  grupp: Kategorigrupp
  sortering: Listval['sortering']
  oppen: boolean
  onVaxlaOppen: () => void
  forst?: ReactNode
} & Radhjalp) {
  const id = useId()
  const valda = grupp.saker.filter((s) => radhjalp.valda.has(s.id)).length
  return (
    <section aria-labelledby={id} className="rounded-xl bg-band px-3 @xl:px-5">
      <h2 id={id} className="text-[1.0625rem] leading-tight tracking-[-0.01em] @xl:text-xl">
        <button
          type="button"
          aria-expanded={oppen}
          aria-controls={`${id}-saker`}
          onClick={onVaxlaOppen}
          className="flex min-h-12 w-full cursor-pointer items-center gap-1 rounded-xl py-1.5 text-left transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-ring @xl:min-h-15 @xl:gap-4"
        >
          <span className="mr-1.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-background @xl:mr-0 @xl:size-9">
            <Kategoriikon kategori={grupp.kategori.nyckel as KategoriNyckel} storlek={20} />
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
          <span className="flex w-11 shrink-0 justify-center max-@xl:-mr-1.5 @xl:w-26 @xl:justify-end">
            <ChevronDown className={cn('size-5 text-primary transition-transform', oppen && 'rotate-180')} aria-hidden />
          </span>
        </button>
      </h2>
      <div id={`${id}-saker`} hidden={!oppen} className="pb-2 @xl:pb-3 @xl:pl-13">
        {forst}
        {grupperaKategori(grupp.kategori.nyckel, sortera(grupp.saker, sortering)).map((g) => (
          <div key={g.nyckel}>
            <h3 id={`${id}-${g.nyckel}`} className={underrubrik}>
              {g.etikett}
            </h3>
            <Sakrader saker={g.saker} etikett={`${id}-${g.nyckel}`} {...radhjalp} />
          </div>
        ))}
      </div>
    </section>
  )
}
