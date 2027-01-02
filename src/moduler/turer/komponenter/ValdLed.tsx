import { Box, ExternalLink, Map as MapIcon } from 'lucide-react'
import { lazy, Suspense, useCallback, useMemo, useRef, useState } from 'react'
import { Laddfel } from '@/components/app/Laddfel'
import { Skelett } from '@/components/app/Laddar'
import { Button } from '@/components/ui/button'
import { textlankStil } from '@/components/ui/knappStil'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { Ledetapper } from '@/moduler/turer/komponenter/Ledetapper'
import { useHittaleder } from '@/moduler/turer/hookar/useHittaleder'
import { useLedkarta } from '@/moduler/turer/hookar/useLedkarta'
import { omLeden } from '@/moduler/turer/logik/etappvy'
import { etapperForDel, somDagar } from '@/moduler/turer/logik/ledetapper'
import { kartaForDel } from '@/moduler/turer/logik/ledkarta'
import { omradeForTuren } from '@/moduler/turer/logik/rutor3d'
import { strackaMedNamn } from '@/moduler/turer/logik/strackor'
import { dagarFor } from '@/moduler/turer/logik/ledforslag'
import { cn } from '@/lib/utils'

// Leaflet laddas bara när en led är vald.
const Etappkartvy = lazy(() => import('@/moduler/turer/komponenter/Etappkartvy').then((m) => ({ default: m.Etappkartvy })))

// Kartan i 3D hämtas först när man öppnar den.
const Led3D = lazy(() => import('@/moduler/turer/komponenter/Led3D').then((m) => ({ default: m.Led3D })))

const KARTA = 'h-64 rounded-ruta @2xl:h-80'
/** Fler etapper än så ligger på varandra på den lilla kartan, och då visas bara ledens ändar. */
const MAX_SIFFROR = 8

/**
 * Leden man har valt i Ny tur: på kartan, och bredvid den (under i mobil) längden, dagarna och en kort text.
 * Under ligger etapperna med ställena att sova på. Ett tryck på en etapp visar den på kartan.
 */
export function ValdLed(props: Props) {
  return <Leden key={props.led} {...props} />
}

interface Props {
  led: string
  /** Delen av leden man vill gå. Saknas de visas hela. */
  fran?: string
  till?: string
}

function Leden({ led, fran, till }: Props) {
  const [vald, setVald] = useState<number | null>(null)
  const kartruta = useRef<HTMLDivElement>(null)
  const { karta: hela, lage, forsokIgen } = useLedkarta(led)
  const plan = hela?.plan ?? null
  const del = useMemo(() => plan && strackaMedNamn(plan, fran, till), [plan, fran, till])
  const karta = useMemo(() => (hela && plan && del ? { ...hela, ...kartaForDel(plan, del), etapper: etapperForDel(plan, del, hela.fil) } : hela), [hela, plan, del])
  const { leder } = useHittaleder()
  const post = leder.find((l) => l.led === led)
  // Förslagen utan längd har ingen säker längd i kartan, och då visas bara dagarna.
  const km = post && !del ? post.km : karta?.km ? Math.round(karta.km) : undefined
  const { text: omHela, lasMer } = omLeden(led)
  // Texten beskriver hela leden, från ände till ände.
  const text = del ? null : omHela
  const etapper = karta?.etapper ?? null
  const dagar = post || km ? dagarFor(post ?? { km }) : null
  const linjer = etapper?.linjer.length ? etapper.linjer : null
  // I adressen, så att bakåtknappen stänger 3D och inte Ny tur.
  const vy3d = useDetaljParam('vy')
  const omrade3d = useMemo(() => (linjer ? omradeForTuren(linjer) : null), [linjer])
  const leden = useMemo(() => (etapper && linjer ? somDagar(etapper, led) : null), [etapper, linjer, led])
  const namn = useCallback((dag: number) => etapper?.rader[dag - 1]?.till ?? null, [etapper])
  function visa(dag: number) {
    setVald(dag === vald ? null : dag)
    kartruta.current?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  if (lage === 'klar' && !karta) return null
  // Antalet ska vara detsamma som i listan under.
  const tid = etapper?.sort === 'ledens' ? `${etapper.rader.length} etapper.` : dagar !== null && dagar > 1 && `Ungefär ${etapper?.rader.length || dagar} dagar.`
  const fakta = [tid, !del && post?.hogst !== undefined && `Högsta punkten är ${post.hogst.toLocaleString('sv-SE')} meter.`].filter(Boolean)
  const vag = del ? `${del.start.ort} till ${del.slut.ort}` : post?.vag
  const harInfo = !!(km || vag || fakta.length > 0 || text || lasMer)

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
            {(km || vag) && (
              <p>
                {km && <b>{km} km. </b>}
                <span className="text-muted-foreground">{vag}</span>
              </p>
            )}
            {fakta.length > 0 && <p className="text-muted-foreground">{fakta.join(' ')}</p>}
            {text && <p>{text}</p>}
            {linjer?.some((l) => !l.vila) && (
              <div className="flex flex-wrap gap-2">
                {omrade3d && (
                  <Button type="button" variant="outline" onClick={() => vy3d.oppna('3d')}>
                    <Box className="size-4" aria-hidden />
                    Se leden i 3D
                  </Button>
                )}
                <Button type="button" variant="outline" onClick={() => vy3d.oppna('2d')}>
                  <MapIcon className="size-4" aria-hidden />
                  {omrade3d ? 'Se i 2D' : 'Se leden i 2D'}
                </Button>
              </div>
            )}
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
      {leden && (vy3d.id === '2d' || (vy3d.id === '3d' && omrade3d)) && (
        <Suspense fallback={null}>
          <Led3D led={led} leden={leden} omrade={omrade3d} platt={vy3d.id === '2d'} onPlatt={(platt) => vy3d.byt(platt ? '2d' : '3d')} onStang={vy3d.stangOversta} />
        </Suspense>
      )}
      {etapper && <Ledetapper lista={etapper} vald={vald} onVald={linjer ? visa : null} />}
    </div>
  )
}
