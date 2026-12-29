import { useId } from 'react'
import { Plus } from 'lucide-react'
import { Ikon } from '@/components/ikoner/Ikon'
import { Bricka } from '@/components/ui/bricka'
import { Rattnamn } from '@/moduler/mat/komponenter/Rattnamn'
import { Barare } from '@/moduler/mat/komponenter/AtareOchBarare'
import { Kostkort } from '@/moduler/mat/komponenter/Kostvarningar'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { HELA_TUREN_IKON } from '@/moduler/mat/komponenter/maltidsikon'
import { bandEnergi, SNACKS_OCH_FIKA, SNACKS_TEXT, type Dagsdel } from '@/moduler/mat/logik/helaTuren'
import { cn } from '@/lib/utils'
import { kortnamn, turkost } from '@/moduler/mat/logik/matsedel'
import { bararText } from '@/moduler/mat/logik/mat'

/** Det som visas i bandet: sakerna med dagens del, energin, vem som bär och vad man får göra. */
export interface Turband {
  saker: readonly Dagsdel[]
  energi: { kcal: number; minst: boolean } | null
  /** Öppnar Lägg till i Snacks och basvaror ovanpå dagvyn. null för läsare. */
  onLaggTill: (() => void) | null
  /** Öppnar panelen för en sak (vem bär och äter) ovanpå dagvyn. null för läsare. */
  onVem: ((id: string) => void) | null
}

/**
 * Snacks och basvaror under dagens måltider, i samma stil som måltidskolumnerna: grå yta och ram, rubriken med kaffekoppen
 * och energin som etikett till höger, sakerna som vita kort med namnet, dagens del per person ("50 g per person", eller
 * "bara Oscar" när bara en äter) och bäraren, och Lägg till som sista kort med streckad ram. Rubriken öppnar Snacks och basvaror, ett kort öppnar samma
 * panel som raden där ovanpå dagvyn, och Lägg till lägger till utan att lämna dagen. Personfiltret gäller: med en vald
 * person bara det hen äter och hens energi.
 */
export function HelaTurenBand({ band, data, onOppna }: { band: Turband; data: Matsedelsdata; onOppna: () => void }) {
  const namnFor = (id: string) => data.personer.find((p) => p.id === id)?.namn ?? 'En tidigare deltagare'
  const energi = bandEnergi(band.energi, !data.visa)
  const rubrikId = useId()
  return (
    <section aria-labelledby={rubrikId} className="flex min-w-0 flex-col gap-2 rounded-ruta border border-border bg-muted/50 p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-1 pt-0.5">
        <h3 id={rubrikId} className="text-lg lg:text-xl">
          <button
            type="button"
            onClick={onOppna}
            className="-mx-1 flex min-h-11 items-center gap-2 rounded-knapp px-1 transition-colors hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Ikon namn={HELA_TUREN_IKON} className="text-primary" />
            {SNACKS_OCH_FIKA}
          </button>
        </h3>
        {energi && <Bricka>{energi}</Bricka>}
      </div>
      {band.saker.length === 0 && <p className="px-1 text-sm text-muted-foreground">{SNACKS_TEXT}</p>}
      {(band.saker.length > 0 || band.onLaggTill) && (
        // Lika breda kort som bryts till nästa rad, två i bredd i mobilen. Lägg till är det sista kortet.
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,13.5rem)]">
          {band.saker.map((s) => {
            const ratt = data.uppslag.ratter.get(s.rattId)
            const namn = ratt ? kortnamn(ratt, data.uppslag.pasar) : ''
            const kost = turkost({ id: s.id, ratt_id: s.rattId }, data, data.visa).kort
            const mangd = s.ensam ? [s.mangd, `bara ${namnFor(s.ensam)}`].filter(Boolean).join(', ') : s.mangd && `${s.mangd} per person`
            const innehall = (
              <>
                {/* Namnet överst över hela kortet, så att det får plats också två i bredd i mobilen. */}
                <span>
                  <Rattnamn namn={namn} className="line-clamp-2 font-medium break-words" />
                  {kost && <Kostkort {...kost} />}
                </span>
                <span className="flex min-h-7 items-center justify-between gap-2">
                  <span className="min-w-0 text-xs text-muted-foreground">{mangd}</span>
                  <span className="flex shrink-0">
                    <Barare barare={s.barsAv ? [s.barsAv] : []} namnFor={namnFor} farger={data.farger} storlek="stor" />
                  </span>
                </span>
                <span className="sr-only">{`, ${(s.barsAv && bararText([s.barsAv], namnFor)) ?? 'ingen bär än'}`}</span>
              </>
            )
            const stil = 'flex h-full min-h-13 w-full flex-col justify-between gap-1 rounded-ruta px-3 py-2.5 text-left text-sm leading-snug'
            return (
              <li key={s.id} className="rounded-ruta border border-border bg-card shadow-soft">
                {band.onVem ? (
                  <button
                    type="button"
                    onClick={() => band.onVem!(s.id)}
                    className={cn(stil, 'transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring')}
                  >
                    {innehall}
                  </button>
                ) : (
                  <div className={stil}>{innehall}</div>
                )}
              </li>
            )
          })}
          {band.onLaggTill && (
            <li>
              <button
                type="button"
                onClick={band.onLaggTill}
                className="flex h-full min-h-13 w-full items-center gap-1.5 rounded-ruta border border-dashed border-border px-3 py-2.5 text-left text-sm text-primary transition-colors hover:bg-card hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <Plus className="size-4 shrink-0 text-hjortron-ikon" aria-hidden />
                Lägg till
                <span className="sr-only"> i {SNACKS_OCH_FIKA}</span>
              </button>
            </li>
          )}
        </ul>
      )}
    </section>
  )
}
