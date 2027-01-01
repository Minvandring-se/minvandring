import { ExternalLink } from 'lucide-react'
import { lazy, Suspense, useCallback, useMemo, useRef, useState } from 'react'
import { Laddfel } from '@/components/app/Laddfel'
import { Skelett } from '@/components/app/Laddar'
import { textlankStil } from '@/components/ui/knappStil'
import { Ledetapper } from '@/moduler/turer/komponenter/Ledetapper'
import { useHittaleder } from '@/moduler/turer/hookar/useHittaleder'
import { useLedkarta } from '@/moduler/turer/hookar/useLedkarta'
import { omLeden } from '@/moduler/turer/logik/etappvy'
import { etapperForDel } from '@/moduler/turer/logik/ledetapper'
import { kartaForDel } from '@/moduler/turer/logik/ledkarta'
import { helaLeden, startstallen, strackKm } from '@/moduler/turer/logik/ledplan'
import { strackaMedNamn } from '@/moduler/turer/logik/strackor'
import { Strackval } from '@/moduler/turer/komponenter/Strackval'
import { dagarFor } from '@/moduler/turer/logik/ledforslag'
import { cn } from '@/lib/utils'

// Leaflet laddas bara när en led är vald.
const Etappkartvy = lazy(() => import('@/moduler/turer/komponenter/Etappkartvy').then((m) => ({ default: m.Etappkartvy })))

const KARTA = 'h-64 rounded-ruta @2xl:h-80'
/** Fler etapper än så ligger på varandra på den lilla kartan, och då visas bara ledens ändar. */
const MAX_SIFFROR = 8

/**
 * Leden man har valt i Ny tur: på kartan, och bredvid den (under i mobil) längden, dagarna och en kort text.
 * Överst väljer man var man börjar och slutar, om man bara vill gå en del. Under ligger etapperna med ställena att sova på. Ett tryck på en etapp visar den på kartan.
 */
export function ValdLed(props: Props) {
  return <Leden key={props.led} {...props} />
}

interface Props {
  led: string
  /** Delen av leden man vill gå. Saknas de visas hela. */
  fran?: string
  till?: string
  /** Man har valt var man börjar och slutar. Tomt när det är hela leden. */
  onDel: (del: { fran?: string; till?: string }) => void
}

function Leden({ led, fran, till, onDel }: Props) {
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
    <div className="@container space-y-4">
      {plan && !plan.varv && startstallen(plan).length > 2 && (
        <Strackval
          plan={plan}
          stracka={del ?? helaLeden(plan)}
          onAndra={(ny) => {
            setVald(null)
            // Börjar och slutar man på samma ställe gäller det man just valde, och den andra blir ledens bortre ände.
            if (strackKm(ny) < 1) return onDel(ny.start === (del ?? helaLeden(plan)).start ? { till: ny.slut.ort } : { fran: ny.start.ort })
            onDel(strackKm(ny) >= plan.gangKm(plan.slut) - 0.1 && ny.slut.pos > ny.start.pos ? {} : { fran: ny.start.ort, till: ny.slut.ort })
          }}
        />
      )}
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
