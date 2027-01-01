import { ExternalLink } from 'lucide-react'
import { lazy, Suspense, useCallback, useRef, useState } from 'react'
import { Laddfel } from '@/components/app/Laddfel'
import { Skelett } from '@/components/app/Laddar'
import { textlankStil } from '@/components/ui/knappStil'
import { Ledetapper } from '@/moduler/turer/komponenter/Ledetapper'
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
/** Fler etapper än så ligger på varandra på den lilla kartan, och då visas bara ledens ändar. */
const MAX_SIFFROR = 8

/**
 * Leden man har valt i Ny tur: på kartan, och bredvid den (under i mobil) längden, dagarna, höjdkurvan och en kort text.
 * Under ligger etapperna med ställena att sova på. Ett tryck på en etapp visar den på kartan.
 */
export function ValdLed({ led }: { led: string }) {
  return <Leden key={led} led={led} />
}

function Leden({ led }: { led: string }) {
  const [vald, setVald] = useState<number | null>(null)
  const kartruta = useRef<HTMLDivElement>(null)
  const { karta, lage, forsokIgen } = useLedkarta(led)
  const { leder } = useHittaleder()
  const post = leder.find((l) => l.led === led)
  // Förslagen utan längd har ingen säker längd i kartan, och då visas bara dagarna.
  const km = post ? post.km : karta?.km ? Math.round(karta.km) : undefined
  const { text, lasMer } = omLeden(led)
  const etapper = karta?.etapper ?? null
  const dagar = post || km ? dagarFor(post ?? { km }) : null
  const linjer = etapper?.linjer.length ? etapper.linjer : null
  const namn = useCallback((dag: number) => etapper?.rader[dag - 1]?.till ?? null, [etapper])
  function visa(dag: number) {
    setVald(dag === vald ? null : dag)
    kartruta.current?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  if (lage === 'klar' && !karta) return null
  // Antalet ska vara detsamma som i listan under.
  const tid = etapper?.sort === 'ledens' ? `${etapper.rader.length} etapper.` : dagar !== null && dagar > 1 && `Ungefär ${etapper?.rader.length || dagar} dagar.`
  const fakta = [tid, post?.hogst !== undefined && `Högsta punkten är ${post.hogst.toLocaleString('sv-SE')} meter.`].filter(Boolean)
  const harInfo = !!(km || post?.vag || fakta.length > 0 || text || lasMer)

  return (
    <div className="@container">
      <section aria-label={`Om ${led}`} className={cn('grid gap-4 @2xl:gap-8', harInfo && '@2xl:grid-cols-[3fr_2fr]')}>
        {lage === 'fel' ? (
          <Laddfel vad="kartan" onForsokIgen={forsokIgen} />
        ) : karta ? (
          <Suspense fallback={<Skelett className={KARTA} />}>
            <div ref={kartruta} className="scroll-mt-20">
              <Etappkartvy liten avLeden linjer={linjer ?? karta.linjer} andar={linjer && linjer.length <= MAX_SIFFROR ? null : karta.andar} vald={vald} onVald={setVald} namn={namn} start={etapper?.start ?? null} className={KARTA} />
            </div>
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
      {etapper && <Ledetapper lista={etapper} vald={vald} onVald={linjer ? visa : null} />}
    </div>
  )
}
