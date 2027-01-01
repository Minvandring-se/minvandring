import { ExternalLink } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Laddfel } from '@/components/app/Laddfel'
import { Skelett } from '@/components/app/Laddar'
import { textlankStil } from '@/components/ui/knappStil'
import { Ledkurva } from '@/moduler/turer/komponenter/Ledkurva'
import { useHittaleder } from '@/moduler/turer/hookar/useHittaleder'
import { useLedkarta } from '@/moduler/turer/hookar/useLedkarta'
import { omLeden } from '@/moduler/turer/logik/etappvy'
import { dagarFor } from '@/moduler/turer/logik/ledforslag'
import { cn } from '@/lib/utils'

// Leaflet laddas bara när en led är vald.
const Etappkartvy = lazy(() => import('@/moduler/turer/komponenter/Etappkartvy').then((m) => ({ default: m.Etappkartvy })))

const KARTA = 'h-64 rounded-ruta @2xl:h-80'
/** Skalan i höjdkurvan är aldrig mindre än så här, i meter, så att en led vid havet ser platt ut. */
const MINSTA_TOPP = 150
const inget = () => undefined
const utanNamn = () => null

/** Leden man har valt i Ny tur: på kartan, och bredvid den (under i mobil) längden, dagarna, höjdkurvan och en kort text. */
export function ValdLed({ led }: { led: string }) {
  const { karta, lage, forsokIgen } = useLedkarta(led)
  const { leder } = useHittaleder()
  const post = leder.find((l) => l.led === led)
  // Förslagen utan längd har ingen säker längd i kartan, och då visas bara dagarna.
  const km = post ? post.km : karta?.km ? Math.round(karta.km) : undefined
  const dagar = post || km ? dagarFor(post ?? { km }) : null
  const { text, lasMer } = omLeden(led)
  if (lage === 'klar' && !karta) return null
  const fakta = [dagar !== null && dagar > 1 && `Ungefär ${dagar} dagar.`, post?.hogst !== undefined && `Högsta punkten är ${post.hogst.toLocaleString('sv-SE')} meter.`].filter(Boolean)
  const harInfo = !!(km || post?.vag || fakta.length > 0 || text || lasMer)

  return (
    <div className="@container">
      <section aria-label={`Om ${led}`} className={cn('grid gap-4 @2xl:gap-8', harInfo && '@2xl:grid-cols-[3fr_2fr]')}>
        {lage === 'fel' ? (
          <Laddfel vad="kartan" onForsokIgen={forsokIgen} />
        ) : karta ? (
          <Suspense fallback={<Skelett className={KARTA} />}>
            <Etappkartvy key={led} liten linjer={karta.linjer} andar={karta.andar} vald={null} onVald={inget} namn={utanNamn} start={null} className={KARTA} />
          </Suspense>
        ) : (
          <Skelett className={KARTA} />
        )}
        {harInfo && (
          <div className="min-w-0 space-y-3">
            {(km || post?.vag) && (
              <p>
                {km && <b>{km} km. </b>}
                <span className="text-muted-foreground">{post?.vag}</span>
              </p>
            )}
            {post?.km && <Ledkurva led={led} max={Math.max(MINSTA_TOPP, post.hogst ?? 0)} dagstur={dagar === 1} varv={post.varv} className="h-14" />}
            {fakta.length > 0 && <p className="text-muted-foreground">{fakta.join(' ')}</p>}
            {text && <p>{text}</p>}
            {lasMer && (
              <a href={lasMer.adress} target="_blank" rel="noopener noreferrer" className={textlankStil}>
                Läs mer hos {lasMer.namn}
                <ExternalLink className="size-4 shrink-0" aria-hidden />
                <span className="sr-only">(öppnas i ny flik)</span>
              </a>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
