import { Plus } from 'lucide-react'
import { Ikon } from '@/components/ikoner/Ikon'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Barare } from '@/moduler/mat/komponenter/AtareOchBarare'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { HELA_TUREN_IKON } from '@/moduler/mat/komponenter/maltidsikon'
import { bandEnergi, SNACKS_OCH_FIKA, SNACKS_TEXT, type Dagsdel } from '@/moduler/mat/logik/helaTuren'
import { cn } from '@/lib/utils'
import { kortnamn } from '@/moduler/mat/logik/matsedel'

/** Det som visas i bandet: sakerna med dagens del, energin, vem som bär och vad man får göra. */
export interface Turband {
  saker: readonly Dagsdel[]
  energi: { kcal: number; minst: boolean } | null
  /** Öppnar Lägg till i Snacks och fika ovanpå dagvyn. null för läsare. */
  onLaggTill: (() => void) | null
  /** Öppnar panelen för en sak (vem bär och äter) ovanpå dagvyn. null för läsare. */
  onVem: ((id: string) => void) | null
}

/**
 * Snacks och fika som ett band under dagens måltider: rubriken med kaffekoppen och energin, och sakerna som små kort
 * med namnet, dagens del per person ("50 g per person", eller "bara Oscar" när bara en äter) och bärarens initial.
 * Rubriken öppnar Snacks och fika, ett kort öppnar samma panel som raden där ovanpå dagvyn, och det gula plusset lägger
 * till utan att lämna dagen. Personfiltret gäller: med en vald person bara det hen äter och hens energi.
 */
export function HelaTurenBand({ band, data, onOppna }: { band: Turband; data: Matsedelsdata; onOppna: () => void }) {
  const namnFor = (id: string) => data.personer.find((p) => p.id === id)?.namn ?? 'En tidigare deltagare'
  const energi = bandEnergi(band.energi, !data.visa)
  return (
    <section aria-label={SNACKS_OCH_FIKA} className="relative space-y-2 rounded-ruta border border-border bg-card px-3 pt-1.5 pb-3">
      <div className={cn('flex min-h-11 flex-wrap items-center gap-x-3', band.onLaggTill && 'pr-11')}>
        <button
          type="button"
          onClick={onOppna}
          className="-ml-1.5 flex min-h-11 items-center gap-2 rounded-md px-1.5 text-sm font-semibold transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Ikon namn={HELA_TUREN_IKON} className="size-5 text-primary" />
          {SNACKS_OCH_FIKA}
          <span className="sr-only">, öppna</span>
        </button>
        {energi && <span className="text-sm text-muted-foreground tabular-nums sm:ml-auto">{energi}</span>}
      </div>
      {band.saker.length === 0 ? (
        <p className="text-sm text-muted-foreground">{SNACKS_TEXT}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {band.saker.map((s) => {
            const ratt = data.uppslag.ratter.get(s.rattId)
            const namn = ratt ? kortnamn(ratt, data.uppslag.pasar) : ''
            const mangd = s.ensam ? [s.mangd, `bara ${namnFor(s.ensam)}`].filter(Boolean).join(', ') : s.mangd && `${s.mangd} per person`
            const innehall = (
              <>
                <span className="min-w-0">
                  <span className="block font-medium wrap-anywhere">{namn}</span>
                  {mangd && <span className="block text-xs text-muted-foreground">{mangd}</span>}
                </span>
                <Barare barare={s.barsAv ? [s.barsAv] : []} namnFor={namnFor} farger={data.farger} />
                <span className="sr-only">{s.barsAv ? `, ${namnFor(s.barsAv)} bär` : ', ingen bär än'}</span>
              </>
            )
            const stil = 'flex h-full min-h-11 w-full items-center justify-between gap-2 rounded-md sm:w-auto sm:max-w-60 border border-border bg-background px-2.5 py-1.5 text-left text-sm'
            return (
              <li key={s.id}>
                {band.onVem ? (
                  <button type="button" onClick={() => band.onVem!(s.id)} className={cn(stil, 'transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring')}>
                    {innehall}
                  </button>
                ) : (
                  <div className={stil}>{innehall}</div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {band.onLaggTill && (
        // Det runda gula plusset som i måltiderna, i hörnet överst. Tryckytan är 44 px.
        <IkonKnapp etikett={`Lägg till i ${SNACKS_OCH_FIKA}`} onClick={band.onLaggTill} className="group/plus absolute top-1 right-1">
          <span className="flex size-8 items-center justify-center rounded-full bg-hjortron text-yta-stark transition-transform group-hover/plus:scale-110">
            <Plus className="size-5" strokeWidth={2.5} aria-hidden />
          </span>
        </IkonKnapp>
      )}
    </section>
  )
}
