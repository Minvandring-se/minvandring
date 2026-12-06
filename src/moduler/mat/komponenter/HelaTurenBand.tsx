import { Plus } from 'lucide-react'
import { Ikon } from '@/components/ikoner/Ikon'
import { Bricka } from '@/components/ui/bricka'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Initial } from '@/moduler/mat/komponenter/Initial'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { HELA_TUREN_IKON } from '@/moduler/mat/komponenter/maltidsikon'
import { bandEnergi, type Dagsdel } from '@/moduler/mat/logik/helaTuren'
import { kortnamn } from '@/moduler/mat/logik/matsedel'

/** Det som visas i bandet: sakerna med dagens del, energin och om man får lägga till. */
export interface Turband {
  saker: readonly Dagsdel[]
  energi: { kcal: number; minst: boolean } | null
  /** Öppnar Lägg till i Hela turen. null för läsare. */
  onLaggTill: (() => void) | null
}


/**
 * Hela turen som ett smalt band under dagens måltider: kaffekoppen, sakerna som små etiketter med dagens del per person
 * ("Choklad 50 g per person", med initialen när bara en äter) och energin till höger. Ett tryck öppnar Hela turen, och
 * det gula plusset lägger till. Personfiltret gäller: med en vald person bara det hen äter och hens energi.
 */
export function HelaTurenBand({ band, data, onOppna }: { band: Turband; data: Matsedelsdata; onOppna: () => void }) {
  const namnFor = (id: string) => data.personer.find((p) => p.id === id)?.namn ?? ''
  const energi = bandEnergi(band.energi, !data.visa)
  return (
    <section aria-label="Hela turen" className="relative rounded-ruta border border-border bg-card">
      <button
        type="button"
        onClick={onOppna}
        className="flex min-h-12 w-full flex-wrap items-center gap-x-3 gap-y-1.5 rounded-ruta py-2 pr-14 pl-3 text-left text-sm transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span className="flex shrink-0 items-center gap-2 font-semibold">
          <Ikon namn={HELA_TUREN_IKON} className="size-5 text-primary" />
          Hela turen
        </span>
        {band.saker.length === 0 ? (
          <span className="text-muted-foreground">Snacks och fika för alla dagar. Inget än.</span>
        ) : (
          <span className="order-last -mr-11 flex min-w-0 basis-full flex-wrap gap-1.5 sm:order-none sm:mr-0 sm:flex-1 sm:basis-0">
            {band.saker.map((s) => {
              const ratt = data.uppslag.ratter.get(s.rattId)
              const namn = ratt ? kortnamn(ratt, data.uppslag.pasar) : ''
              return (
                <Bricka key={s.id}>
                  {s.ensam && <Initial namn={namnFor(s.ensam)} farg={data.farger.get(s.ensam)} title={`Bara ${namnFor(s.ensam)}`} className="size-4 text-[9px]" />}
                  <span>
                    {namn}
                    {s.mangd && ` ${s.mangd}${s.ensam ? '' : ' per person'}`}
                  </span>
                  {s.ensam && <span className="sr-only">, bara {namnFor(s.ensam)}</span>}
                </Bricka>
              )
            })}
          </span>
        )}
        {energi && <span className="order-last -mr-11 basis-full text-muted-foreground tabular-nums sm:order-none sm:mr-0 sm:ml-auto sm:basis-auto sm:shrink-0">{energi}</span>}
        <span className="sr-only">. Öppna Hela turen</span>
      </button>
      {band.onLaggTill && (
        // Det runda gula plusset som i måltiderna, i mobil i hörnet överst. Tryckytan är 44 px.
        <IkonKnapp etikett="Lägg till i Hela turen" onClick={band.onLaggTill} className="group/plus absolute top-0.5 right-1 sm:top-1/2 sm:-translate-y-1/2">
          <span className="flex size-8 items-center justify-center rounded-full bg-hjortron text-yta-stark transition-transform group-hover/plus:scale-110">
            <Plus className="size-5" strokeWidth={2.5} aria-hidden />
          </span>
        </IkonKnapp>
      )}
    </section>
  )
}
