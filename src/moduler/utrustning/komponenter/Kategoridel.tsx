import { ChevronDown } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { underrubrik } from '@/moduler/utrustning/komponenter/Listrad'
import { Sakrader, type Radhjalp } from '@/moduler/utrustning/komponenter/Sakrader'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import type { Kategorigrupp } from '@/moduler/utrustning/logik/forrad'
import { sortera, type Listval } from '@/moduler/utrustning/logik/forradslista'
import { grupperaKategori } from '@/moduler/utrustning/logik/plaggtyp'
import { cn } from '@/lib/utils'

/**
 * En kategori i listan: namnet och vikten över en blå linje. Hela rubriken är en knapp som fäller ihop och öppnar
 * kategorin. Hopfälld visar den antalet och hur många som är valda. Under står sakerna under, grupperade efter sort (kläderna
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
    // Hopfällda kategorier står tätare.
    <section aria-labelledby={id} className={cn(!oppen && 'mb-2')}>
      <h2 id={id} className="text-2xl leading-tight tracking-[-0.03em] lg:text-[1.75rem]">
        <button
          type="button"
          aria-expanded={oppen}
          aria-controls={`${id}-saker`}
          onClick={onVaxlaOppen}
          className="flex min-h-12 w-full cursor-pointer items-center gap-3 border-b-2 border-primary py-1.5 text-left transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span className="min-w-0 flex-1">
            {grupp.kategori.etikett}
            {!oppen && grupp.saker.length > 0 && (
              <span className="text-[0.9375rem] font-normal tracking-normal whitespace-nowrap text-muted-foreground tabular-nums">
                {' '}
                ({grupp.saker.length}
                {valda > 0 && `, ${valda} ${valda === 1 ? 'vald' : 'valda'}`})
              </span>
            )}
          </span>
          {grupp.saker.length > 0 && (
            <span className="shrink-0 text-[0.9375rem] font-normal tracking-normal text-muted-foreground tabular-nums">
              <Viktsumma saker={grupp.saker} enRad utanAntal />
            </span>
          )}
          <ChevronDown className={cn('size-5 shrink-0 text-primary transition-transform', oppen && 'rotate-180')} aria-hidden />
        </button>
      </h2>
      <div id={`${id}-saker`} hidden={!oppen}>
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
