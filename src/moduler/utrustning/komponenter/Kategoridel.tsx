import { useId, type ReactNode } from 'react'
import { underrubrik } from '@/moduler/utrustning/komponenter/Listrad'
import { Sakrader, type Radhjalp } from '@/moduler/utrustning/komponenter/Sakrader'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import type { Kategorigrupp } from '@/moduler/utrustning/logik/forrad'
import { sortera, type Listval } from '@/moduler/utrustning/logik/forradslista'
import { grupperaKategori } from '@/moduler/utrustning/logik/plaggtyp'

/**
 * En kategori i listan: namnet och vikten över en blå linje, och sakerna under, grupperade efter sort (kläderna
 * efter plaggtyp, annat efter underkategori) med en mellanrubrik. Ordningen gäller inom varje sort. forst är en egen del före sakerna, som Anpassade kök i Kök.
 */
export function Kategoridel({ grupp, sortering, forst, ...radhjalp }: { grupp: Kategorigrupp; sortering: Listval['sortering']; forst?: ReactNode } & Radhjalp) {
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <div className="flex items-baseline justify-between gap-3 border-b-2 border-primary pb-2">
        <h2 id={id} className="min-w-0 text-2xl leading-tight tracking-[-0.03em] lg:text-[1.75rem]">
          {grupp.kategori.etikett}
        </h2>
        {grupp.saker.length > 0 && (
          <span className="shrink-0 text-[0.9375rem] text-muted-foreground tabular-nums">
            <Viktsumma saker={grupp.saker} enRad utanAntal />
          </span>
        )}
      </div>
      {forst}
      {grupperaKategori(grupp.kategori.nyckel, sortera(grupp.saker, sortering)).map((g) => (
        <div key={g.nyckel}>
          <h3 id={`${id}-${g.nyckel}`} className={underrubrik}>
            {g.etikett}
          </h3>
          <Sakrader saker={g.saker} etikett={`${id}-${g.nyckel}`} {...radhjalp} />
        </div>
      ))}
    </section>
  )
}
