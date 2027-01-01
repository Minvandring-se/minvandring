import { useId, type ReactNode } from 'react'
import { Sakrader, type Radhjalp } from '@/moduler/utrustning/komponenter/Sakrader'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import type { Kategorigrupp } from '@/moduler/utrustning/logik/forrad'
import { sortera, type Listval } from '@/moduler/utrustning/logik/forradslista'

/**
 * En kategori i listan: namnet och vikten över en blå linje, och sakerna under i vald ordning. Sorten står på varje rad.
 * forst är en egen del före sakerna, som Anpassade kök i Kök.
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
      <Sakrader saker={sortera(grupp.saker, sortering)} etikett={id} {...radhjalp} />
    </section>
  )
}
