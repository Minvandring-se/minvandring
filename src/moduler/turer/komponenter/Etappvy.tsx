import { ArrowLeft, ArrowRight, ArrowUpDown, Box, ExternalLink, House, Map as MapIcon, Pencil, PencilLine, Plus, Route } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react'
import { Ikon } from '@/components/ikoner/Ikon'
import { Skelett } from '@/components/app/Laddar'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { textlankStil } from '@/components/ui/knappStil'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { useFokusTillbaka } from '@/hooks/useFokusTillbaka'
import { BytStugaPanel } from '@/moduler/turer/komponenter/BytStugaPanel'
import { DelaDag } from '@/moduler/turer/komponenter/DelaDag'
import { UtanforLed, UtanforLedMarke } from '@/moduler/turer/komponenter/UtanforLed'
import type { Angraval } from '@/moduler/turer/komponenter/Visa3D'
import { KortaTuren, SammaVagTillbaka, StannaKvar, TaBortDag, type SparaTurandring } from '@/moduler/turer/komponenter/Vistelse'
import { Sovruta, type SparaNatt } from '@/moduler/turer/komponenter/Sovruta'
import { EtappFormular } from '@/moduler/turer/komponenter/EtappFormular'
import { TAL } from '@/moduler/turer/komponenter/etappstil'
import { Hojdkurva, Minikurva } from '@/moduler/turer/komponenter/Hojdkurva'
import { LaddaNerGpx } from '@/moduler/turer/komponenter/LaddaNerGpx'
import { Hundvarning } from '@/moduler/turer/komponenter/Hundvarning'
import { Hojdmeter } from '@/moduler/turer/komponenter/Hojdmeter'
import { useBytStuga } from '@/moduler/turer/hookar/useBytStuga'
import { useHundparker } from '@/moduler/turer/hookar/useHundparker'
import { useHojdprofiler } from '@/moduler/turer/hookar/useHojdprofiler'
import { garAttByta, nastaDag, vandTuren, type Bytesrad } from '@/moduler/turer/logik/bytstuga'
import { omradeForTuren } from '@/moduler/turer/logik/rutor3d'
import { arDagstur, arPlanerad, arVila, boenderad, bokningslage, etapprubrik, kmFran, kmText, type Etappdag, type Etappsumma } from '@/moduler/turer/logik/etapper'
import { dagstext } from '@/moduler/turer/logik/dagstext'
import { utanDag } from '@/moduler/turer/logik/dagval'
import { helaTuren, kurvskala, lasMerOm, punktITuren, punktPaDagen, turrubrik, turstracka, turtext } from '@/moduler/turer/logik/etappvy'
import { gangarna, hundstopp } from '@/moduler/turer/logik/hundregler'
import type { Dagslinje, Punkt } from '@/moduler/turer/logik/karta'
import { stugtext } from '@/moduler/turer/logik/ledfakta'
import { hojdText, type Hojdprofil } from '@/moduler/turer/logik/ledhojd'
import { stangdaNatter } from '@/moduler/turer/logik/stugtider'
import { dagensDatum } from '@/lib/datum'
import { uppraknade } from '@/lib/texter'
import type { Tur } from '@/lib/typer'
import { cn } from '@/lib/utils'

// Leaflet är stort, så kartan laddas för sig.
const Etappkartvy = lazy(() => import('@/moduler/turer/komponenter/Etappkartvy').then((m) => ({ default: m.Etappkartvy })))

// Kartan i 3D hämtas först när man öppnar den.
const Visa3D = lazy(() => import('@/moduler/turer/komponenter/Visa3D').then((m) => ({ default: m.Visa3D })))

/** En annan stuga än i dag som man ritar vägen till. */
export interface Ritmal {
  ort: string
  /** Stugan man går från och den man går till, så att båda syns på kartan. */
  fokus: Punkt[]
  /** Dagarna att spara, utan linjen, och dagarna de räknades från. */
  rader: Bytesrad[]
  dagar: readonly Etappdag[]
}

/** Så länge glider den förra dagen ut innan nästa kommer in, i ms. */
const UT_MS = 130

/**
 * Etapperna på kartan: leden ritas upp när vyn öppnas, och man bläddrar mellan dagarna på kartan, med pilarna eller i
 * listan. Panelen bredvid, under i mobil, visar sträckan, höjdkurvan, en kort text och var man sover. Den valda dagen
 * står i adressen (?dag=3), så att bakåtknappen går tillbaka till hela turen.
 */
export function Etappvy({
  tur,
  dagar,
  linjer,
  summa,
  kanAndra,
  harHund,
  onAndraRutten,
  onRitaDag,
  onSpara,
  onTaBort,
  onSparaRader,
  onSparaAndring,
  onSparaNatt,
  angra,
  nyDag,
}: {
  tur: Tur
  dagar: readonly Etappdag[]
  linjer: readonly Dagslinje[]
  summa: Etappsumma
  kanAndra: boolean
  harHund: boolean
  onAndraRutten: () => void
  /** Öppnar kartan där man ritar just den dagen. */
  onRitaDag: (dag: number, mal?: Ritmal) => void
  onSpara: (dag: number, ...varden: Parameters<ComponentProps<typeof EtappFormular>['onSpara']>) => Promise<string | null>
  onTaBort: (id: string) => Promise<boolean>
  /** Sparar flera dagar på en gång. text är det som går att ångra. Svarar med ett fel att visa, eller null när det gick. */
  onSparaRader: (rader: Bytesrad[], text: string, vander?: boolean) => Promise<string | null>
  /** Sparar dagar man stannar kvar eller vägen hem, som också kan ändra turens längd. */
  onSparaAndring: SparaTurandring
  /** Sparar hur man sover. text visas med Ångra när något behöver sägas. */
  onSparaNatt: SparaNatt
  /** Ändringen som går att ångra, för 3D-kartan som täcker raden med Ångra. */
  angra: Angraval | null
  /** Knappen som lägger in en dag i turen. */
  nyDag: ReactNode
}) {
  const param = useDetaljParam('dag')
  const vald = dagar.find((d) => String(d.dag) === param.id)?.dag ?? null
  const profiler = useHojdprofiler(linjer)
  const hundparker = useHundparker(harHund)
  // Kartan i 3D visar turen, och där går det att lägga in en stuga till. Den i 2D finns överallt, och den i 3D bara i fjällen.
  const vy3d = useDetaljParam('vy')
  const omrade3d = useMemo(() => omradeForTuren(linjer), [linjer])
  const gar = linjer.some((l) => !l.vila)
  const i3d = gar && (vy3d.id === '2d' || (vy3d.id === '3d' && !!omrade3d))
  // Byter man dag i 3D byts den i adressen utan ett nytt steg. Steget bakåt är därför kvar på dagen man kom ifrån, och när
  // 3D stängs, med krysset eller bakåtknappen, får det dagen man valde senast.
  const dagI3D = useRef<number | null | undefined>(undefined)
  const efter3D = useEffectEvent(() => {
    const dag = dagI3D.current
    dagI3D.current = undefined
    if (dag !== undefined && dag !== vald) param.byt(dag === null ? null : String(dag))
  })
  useEffect(() => {
    if (!i3d) efter3D()
  }, [i3d])
  const visaI3D = gar && (
    <div className="flex flex-wrap gap-2">
      {omrade3d && (
        <Button variant="outline" onClick={() => vy3d.oppna('3d')}>
          <Box className="size-4" aria-hidden />
          Visa i 3D
        </Button>
      )}
      <Button variant="outline" onClick={() => vy3d.oppna('2d')}>
        <MapIcon className="size-4" aria-hidden />
        Visa i 2D
      </Button>
    </div>
  )
  const [andel, setAndel] = useState<number | null>(null)
  // Dagen i formuläret. Byter man dag stängs det.
  const [andrar, setAndrar] = useState<number | null>(null)
  // Dagen där man byter stuga.
  const [byter, setByter] = useState<number | null>(null)
  const byt = useBytStuga(dagar, linjer, byter)
  const topp = useRef<HTMLDivElement>(null)

  // Panelen visar förra dagen tills den har glidit ut.
  const [visad, setVisad] = useState({ dag: vald, hall: 1 })
  const hall = (vald ?? 0) >= (visad.dag ?? 0) ? 1 : -1
  useEffect(() => {
    if (visad.dag === vald) return
    const t = setTimeout(() => setVisad({ dag: vald, hall }), UT_MS)
    return () => clearTimeout(t)
  }, [vald, visad.dag, hall])

  function valj(dag: number | null) {
    if (dag === vald) return
    setAndel(null)
    setAndrar(null)
    setByter(null)
    if (dag === null) param.stang()
    else if (vald === null) param.oppna(String(dag))
    else param.byt(String(dag))
  }

  const steg = (n: 1 | -1) => dagar[dagar.findIndex((d) => d.dag === vald) + n]
  const tangent = useEffectEvent((e: KeyboardEvent) => {
    const i = e.target instanceof HTMLElement ? e.target : null
    if (vald === null || vy3d.id || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || i?.closest('input, textarea, select, dialog, [role=slider]')) return
    if (e.key === 'Escape' && byt) {
      if (byt.vald) byt.valj(null)
      else setByter(null)
    } else if (e.key === 'Escape') valj(null)
    else if (e.key === 'ArrowRight' && steg(1)) valj(steg(1).dag)
    else if (e.key === 'ArrowLeft' && steg(-1)) valj(steg(-1).dag)
  })
  useEffect(() => {
    const lyssna = (e: KeyboardEvent) => tangent(e)
    window.addEventListener('keydown', lyssna)
    return () => window.removeEventListener('keydown', lyssna)
  }, [])

  const synliga = byt?.synliga
  const forslag = useMemo(() => synliga?.map((v) => ({ id: v.id, ort: v.plats.ort, punkt: v.plats.punkt })) ?? null, [synliga])
  const forhand = byt?.vald ? { id: byt.vald.id, dag: byt.vald.vag.linje, nasta: byt.vald.nasta?.linje ?? null, nastaDag: (byter !== null && nastaDag(dagar, byter)?.dag) || null, rak: !!byt.vald.utanLed } : null
  function tillKartan() {
    const lugn = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // Syns kartan redan står sidan still.
    const y = topp.current?.getBoundingClientRect().top ?? 0
    if (y < 0 || y > window.innerHeight / 3) topp.current?.scrollIntoView({ behavior: lugn ? 'instant' : 'smooth' })
  }

  /** Stänger bytet av stuga när det är sparat. */
  function bytt(fel: string | null) {
    if (fel === null) {
      setAndel(null)
      setByter(null)
      tillKartan()
    }
    return fel
  }

  const namn = useCallback((dag: number) => dagar.find((d) => d.dag === dag)?.etapp?.till ?? null, [dagar])
  const medProfil = useMemo(() => linjer.filter((l) => profiler.has(l.dag.dag)), [linjer, profiler])
  const hela = helaTuren(dagar, profiler)
  const skala = useMemo(() => {
    const alla = [...profiler.values()]
    return alla.length > 0 ? kurvskala({ lagst: Math.min(...alla.map((p) => p.lagst)), hogst: Math.max(...alla.map((p) => p.hogst)) }) : null
  }, [profiler])

  /** Punkten på kartan för en plats i höjdkurvan. */
  const prick = ((): Punkt | null => {
    if (andel === null) return null
    if (byt?.vald) return punktPaDagen({ linje: byt.vald.vag.linje, vag: byt.vald.vag }, andel)
    if (vald !== null) {
      const l = linjer.find((l) => l.dag.dag === vald)
      return l ? punktPaDagen(l, andel) : null
    }
    return punktITuren(medProfil, profiler, andel)
  })()

  const lasMer = lasMerOm(dagar)
  const turensLeder = new Set(dagar.flatMap((d) => d.etapp?.led ?? []))
  const lank = lasMer && (
    <a href={lasMer.adress} target="_blank" rel="noopener noreferrer" className={textlankStil}>
      Läs mer om {turensLeder.size > 1 ? lasMer.led : 'leden'} hos {lasMer.namn}
      <ExternalLink className="size-4 shrink-0" aria-hidden />
      <span className="sr-only">(öppnas i ny flik)</span>
    </a>
  )
  const visadDag = dagar.find((d) => d.dag === visad.dag)
  const visadLinje = linjer.find((l) => l.dag.dag === visad.dag)

  return (
    <div ref={topp} className="scroll-mt-20 space-y-8 lg:space-y-10">
      {i3d && (
        <Suspense fallback={null}>
          <Visa3D
            // Ändras turens vägar börjar kartan om med de nya.
            key={linjer.map((l) => [l.dag.dag, l.linje.length, l.linje[0], l.linje.at(-1)].join()).join(';')}
            omrade={omrade3d}
            tur={tur}
            dagar={dagar}
            linjer={linjer}
            profiler={profiler}
            valdDag={vald}
            onVald={(dag) => {
              setAndel(null)
              setAndrar(null)
              setByter(null)
              dagI3D.current = dag
              param.byt(dag === null ? null : String(dag))
            }}
            hundparker={hundparker}
            angra={angra}
            onSpara={kanAndra ? onSparaAndring : null}
            onRita={kanAndra ? ({ dag, fran, val, rader }) => onRitaDag(dag, { ort: val.plats.ort, fokus: [fran.punkt, val.plats.punkt], rader, dagar }) : null}
            platt={vy3d.id === '2d'}
            onPlatt={(platt) => vy3d.byt(platt ? '2d' : '3d')}
            onStang={vy3d.stangOversta}
          />
        </Suspense>
      )}
      <div className="lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-7">
        <Suspense fallback={<Skelett className="-mx-4 h-110 sm:mx-0 sm:rounded-yta lg:h-160" />}>
          <Etappkartvy
            linjer={linjer}
            vald={vald}
            onVald={valj}
            prick={prick}
            forslag={forslag}
            forhand={forhand}
            onForslag={(id) => {
              setAndel(null)
              byt?.valj(byt.synliga.find((v) => v.id === id) ?? null)
            }}
            namn={namn}
            start={linjer[0]?.dag.etapp?.fran ?? null}
            on3D={gar ? vy3d.oppna : null}
            med3D={!!omrade3d}
            className="-mx-4 h-110 sm:mx-0 sm:rounded-yta lg:h-160"
          />
        </Suspense>
        <section
          key={visad.dag ?? 'hela'}
          aria-label={visad.dag === null ? 'Hela turen' : `Dag ${visad.dag}`}
          className={cn(
            'relative z-10 -mx-4 -mt-[18px] rounded-t-yta bg-background px-4 pt-5 sm:mx-0 sm:px-5 lg:mt-0 lg:min-h-160 lg:rounded-none lg:p-0 lg:pt-1',
            visad.dag === vald ? 'etappanel-in' : 'etappanel-ut',
          )}
          style={{ '--hall': visad.dag === vald ? visad.hall : hall } as CSSProperties}
        >
          {visadDag ? (
            <Dagpanel
              key={visadDag.dag}
              dag={visadDag}
              dagar={dagar}
              linjer={linjer}
              onSparaAndring={onSparaAndring}
              onSparaNatt={onSparaNatt}
              tur={tur}
              linje={visadLinje}
              profil={profiler.get(visadDag.dag) ?? null}
              lank={lank}
              visaI3D={visaI3D}
              kanAndra={kanAndra}
              andrar={andrar === visadDag.dag}
              onAndra={(a) => setAndrar(a ? visadDag.dag : null)}
              onSpara={async (...varden) => {
                const fel = await onSpara(visadDag.dag, ...varden)
                if (fel === null) {
                  setAndrar(null)
                  tillKartan()
                }
                return fel
              }}
              onTaBort={async (id) => {
                const ok = await onTaBort(id)
                if (ok) setAndrar(null)
                return ok
              }}
              onAndel={setAndel}
              onByt={garAttByta(dagar, linjer, visadDag.dag) ? () => {
                setByter(visadDag.dag)
                tillKartan()
              } : null}
              onRita={visadDag.etapp?.linje ? () => onRitaDag(visadDag.dag) : null}
              sista={nastaDag(dagar, visadDag.dag) === null}
              byter={
                byt &&
                byter === visadDag.dag && (
                  <BytStugaPanel
                    byt={{
                      ...byt,
                      valj: (v) => {
                        setAndel(null)
                        byt.valj(v)
                        tillKartan()
                      },
                    }}
                    dag={visadDag}
                    nasta={nastaDag(dagar, visadDag.dag)}
                    tur={tur}
                    dagar={dagar}
                    onRita={() => onRitaDag(visadDag.dag)}
                    onRitaTill={(v) => byt.val && onRitaDag(visadDag.dag, { ort: v.plats.ort, fokus: [byt.val.fran.punkt, v.plats.punkt], rader: byt.rader(v), dagar })}
                    onAndel={setAndel}
                    onAvbryt={() => setByter(null)}
                    onByt={async (val) => bytt(await onSparaRader(byt.rader(val), `Dag ${visadDag.dag} slutar nu i ${val.plats.ort}.`))}
                    onDela={async (val, { plats }, andring) => bytt(await onSparaAndring(andring, `Ni sover nu i ${val.plats.ort} och ${plats.ort}.`))}
                  />
                )
              }
              pilar={
                <div className="flex shrink-0 gap-2">
                  <Button variant="outline" size="ikon" aria-label="Förra dagen" disabled={!steg(-1)} onClick={() => steg(-1) && valj(steg(-1).dag)}>
                    <ArrowLeft className="size-5" aria-hidden />
                  </Button>
                  <Button variant="outline" size="ikon" aria-label="Nästa dag" disabled={!steg(1)} onClick={() => steg(1) && valj(steg(1).dag)}>
                    <ArrowRight className="size-5" aria-hidden />
                  </Button>
                </div>
              }
            />
          ) : (
            <>
              <div>
                <p className="text-muted-foreground">{turstracka(dagar) ?? tur.namn}</p>
                <h2 className="mt-0.5 text-[1.9rem] leading-[1.08] text-balance lg:text-[2.5rem]">{turrubrik(dagar)}</h2>
              </div>
              <div className="mt-4 flex flex-wrap items-baseline gap-x-7 gap-y-1">
                <p className={cn(TAL, 'w-full text-4xl lg:text-5xl')}>{summa.km > 0 ? kmText(summa.km) : 'Ingen sträcka än'}</p>
                {hela && <Hojdmeter profil={hela.profil} />}
              </div>
              {hela && (
                <div>
                  <Hojdkurva profil={hela.profil} dagar={hela.dagar} onAndel={setAndel} />
                </div>
              )}
              <p className="mt-3 text-pretty">{turtext(linjer, profiler, summa.langsta)}</p>
              <Bokningar summa={summa} dagar={dagar} avresa={tur.avresa} />
              <Hundvarning stopp={hundstopp(hundparker, gangarna(linjer), tur.avresa)} className="mt-4 rounded-ruta bg-primary-soft px-4 py-3" />
              {summa.utanKm > 0 && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {summa.utanKm === 1 ? 'En dag saknar sträcka' : `${summa.utanKm} dagar saknar sträcka`} och räknas inte in.
                </p>
              )}
              {visaI3D && <div className="mt-4">{visaI3D}</div>}
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
                {lank}
                {kanAndra && (
                  <Button variant="outline" onClick={onAndraRutten}>
                    <Route className="size-4" aria-hidden />
                    Ändra rutten
                  </Button>
                )}
                {kanAndra && <Vand key={String(linjer[0]?.linje[0])} dagar={dagar} onSpara={async (...varden) => {
                  const fel = await onSparaRader(...varden)
                  if (fel === null) tillKartan()
                  return fel
                }} />}
                {kanAndra && <KortaTuren dagar={dagar} tur={tur} onSpara={onSparaAndring} />}
                {kanAndra && <SammaVagTillbaka dagar={dagar} tur={tur} onSpara={onSparaAndring} />}
                {linjer.some((l) => !l.vila) && <LaddaNerGpx turnamn={tur.namn} linjer={linjer} profiler={profiler} />}
              </div>
            </>
          )}
        </section>
      </div>

      <section aria-labelledby="alla-dagar">
        <h2 id="alla-dagar" className="mb-2 text-2xl lg:text-3xl">
          Alla dagar
        </h2>
        <ol className="border-b border-border">
          {dagar.map((d) => (
            <Rad
              key={d.dag}
              dag={d}
              sista={!dagar.some((x) => x.dag > d.dag && !x.efterTuren)}
              vald={d.dag === vald}
              profil={profiler.get(d.dag) ?? null}
              skala={skala}
              onVald={() => {
                valj(d.dag)
                tillKartan()
              }}
            />
          ))}
        </ol>
        {nyDag && <div className="mt-4">{nyDag}</div>}
        {medProfil.length > 0 && (
          <p className="mt-3 text-sm text-muted-foreground">
            Höjdmetrarna är ungefärliga och uträknade ur Copernicus höjdmodell.{medProfil.length < linjer.filter((l) => !l.vila).length && ' De saknas för några dagar.'}
          </p>
        )}
      </section>
    </div>
  )
}

/** Vilka nätter som inte är bokade, och vilka som inte går att boka. Bara när det finns något att säga. */
function Bokningar({ summa, dagar, avresa }: { summa: Etappsumma; dagar: readonly Etappdag[]; avresa: string | null }) {
  const stangda = stangdaNatter(avresa, dagar)
  const garInte = dagar.filter((d) => !d.efterTuren && bokningslage(d.etapp) === 'gar-inte').map((d) => d.dag)
  const lista = (tal: readonly number[]) => `${tal.length === 1 ? 'dag' : 'dagarna'} ${uppraknade(tal.map(String))}`
  if (summa.obokade.length === 0 && garInte.length === 0 && stangda.length === 0) return null
  return (
    <div className="mt-4 rounded-ruta bg-primary-soft px-4 py-3">
      {stangda.length > 0 && <p className="font-semibold text-accent-strong">Stugan är stängd: {lista(stangda)}</p>}
      {summa.obokade.length > 0 && <p className="font-semibold">Inte bokat: {lista(summa.obokade)}</p>}
      {garInte.length > 0 && <p className="text-pretty">Går inte att boka i förväg: {lista(garInte)}</p>}
    </div>
  )
}

/** Vänd turen: samma väg åt andra hållet. Frågar först när bokningar måste göras om, annars går det att ångra. */
function Vand({ dagar, onSpara }: { dagar: readonly Etappdag[]; onSpara: (rader: Bytesrad[], text: string, vander: boolean) => Promise<string | null> }) {
  const [fragar, setFragar] = useState(false)
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState<string | null>(null)
  const { rader, bokningar } = vandTuren(dagar)
  async function vand() {
    setSparar(true)
    setFel(null)
    const till = rader.at(-1)?.till
    setFel(await onSpara(rader, till ? `Nu går turen till ${till}.` : 'Turen är vänd.', true))
    setSparar(false)
    setFragar(false)
  }
  return (
    <>
      <Button variant="outline" disabled={sparar} onClick={() => (bokningar.length > 0 ? setFragar(true) : void vand())}>
        <ArrowUpDown className="size-4" aria-hidden />
        {sparar ? 'Vänder …' : 'Vänd turen'}
      </Button>
      {fel && (
        <p role="alert" className="w-full font-semibold text-accent-strong">
          {fel}
        </p>
      )}
      {fragar && (
        <Dialog etikett="Vända turen?" onStang={() => setFragar(false)} className="w-[min(100%-2rem,28rem)]">
          <div className="space-y-4 rounded-yta bg-card p-5">
            <h2 className="text-xl">Vända turen?</h2>
            <p className="text-pretty">
              Ni har bokat {bokningar.length === 1 ? 'natten efter dag' : 'nätterna efter dagarna'} {uppraknade(bokningar.map(String))}. Stugorna får andra datum när ni går åt andra hållet, så ni måste boka om själva.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button disabled={sparar} onClick={vand}>
                Vänd turen
              </Button>
              <Button variant="outline" disabled={sparar} onClick={() => setFragar(false)}>
                Avbryt
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  )
}

function Dagpanel({
  dag,
  dagar,
  linjer,
  onSparaAndring,
  onSparaNatt,
  tur,
  linje,
  profil,
  lank,
  visaI3D,
  pilar,
  kanAndra,
  andrar,
  onAndra,
  onSpara,
  onTaBort,
  onAndel,
  onByt,
  onRita,
  sista,
  byter,
}: {
  dag: Etappdag
  dagar: readonly Etappdag[]
  linjer: readonly Dagslinje[]
  onSparaAndring: SparaTurandring
  onSparaNatt: SparaNatt
  tur: Tur
  linje: Dagslinje | undefined
  profil: Hojdprofil | null
  lank: ReactNode
  /** Knapparna Visa i 3D och 2D, när turen går i ett område som har det. */
  visaI3D: ReactNode
  pilar: ReactNode
  kanAndra: boolean
  andrar: boolean
  onAndra: (andrar: boolean) => void
  onSpara: ComponentProps<typeof EtappFormular>['onSpara']
  onTaBort: (id: string) => Promise<boolean>
  onAndel: (andel: number | null) => void
  /** Öppnar byte av stuga, eller null när det inte går den här dagen. */
  onByt: (() => void) | null
  /** Öppnar en ritad dag för att ändra eller ta bort linjen. null när dagen inte är ritad. */
  onRita: (() => void) | null
  /** Ingen planerad dag kommer efter. */
  sista: boolean
  /** Bytet av stuga, när det är öppet. */
  byter: ReactNode
}) {
  const { etapp } = dag
  const knapp = useRef<HTMLButtonElement>(null)
  const bytknapp = useRef<HTMLButtonElement>(null)
  useFokusTillbaka(andrar, () => knapp.current)
  useFokusTillbaka(!!byter, () => bytknapp.current)
  const km = kmFran(etapp?.km)
  const datum = dag.efterTuren ? null : dagensDatum(tur.avresa, dag.dag)
  const egen = stugtext(etapp?.fran, etapp?.till)
  const texter = linje?.lage?.texter.length ? linje.lage.texter : linje && egen ? [egen] : []
  const vila = arVila(etapp)
  const utraknad = linje && !vila && texter.length === 0 ? dagstext(profil, linje.lage?.passerar) : null
  const planerad = arPlanerad(etapp)
  if (byter) return byter

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-muted-foreground">
            Dag {dag.dag}
            {datum && `, ${datum}`}
            {dag.efterTuren && ', efter turens sista vandringsdag'}
          </p>
          <h2 className="mt-0.5 text-[1.9rem] leading-[1.08] break-words lg:text-[2.5rem]">{etapp?.till ?? etapp?.fran ?? (planerad ? 'Utan plats' : 'Inte planerad')}</h2>
          {vila ? <p className="mt-0.5 text-muted-foreground">Ni stannar här hela dagen</p> : arDagstur(etapp) ? <p className="mt-0.5 text-muted-foreground">Dagstur härifrån</p> : etapp?.till && etapp.fran && <p className="mt-0.5 text-muted-foreground">från {etapp.fran}</p>}
        </div>
        {pilar}
      </div>
      {andrar ? (
        <div className="mt-4">
          <EtappFormular dag={dag} dagar={dagar} linjer={linjer} start={dag.dag === 1 ? tur.startpunkt : null} onSpara={onSpara} onTaBort={onTaBort} onAvbryt={() => onAndra(false)} />
        </div>
      ) : (
        <>
          {(km !== null || profil) && (
            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              {km !== null && <p className={cn(TAL, 'text-4xl lg:text-5xl')}>{kmText(km)}</p>}
              {profil && <Hojdmeter profil={profil} />}
            </div>
          )}
          {profil && (
            <div>
              <Hojdkurva profil={profil} onAndel={onAndel} />
            </div>
          )}
          {texter.length > 0 && (
            <div className="mt-3 space-y-2">
              {texter.map((t) => (
                <p key={t.text} className="text-pretty">
                  {texter.length > 1 && (
                    <span className="font-semibold">
                      {t.fran} till {t.till}.{' '}
                    </span>
                  )}
                  {t.text}
                </p>
              ))}
            </div>
          )}
          {utraknad && <p className="mt-3 text-pretty">{utraknad}</p>}
          {etapp?.linje && (
            <div className="mt-3">
              <UtanforLed linje={etapp.linje} />
            </div>
          )}
          <Sovruta key={etapp?.id} dag={dag} dagar={dagar} avresa={tur.avresa} kanAndra={kanAndra} sista={sista} onSpara={onSparaNatt} />
          {etapp?.notering && <p className="mt-3 border-l-2 border-border pl-3 break-words whitespace-pre-line text-muted-foreground">{etapp.notering}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {kanAndra && onByt && (
              <Button ref={bytknapp} variant="outline" onClick={onByt}>
                <House className="size-4" aria-hidden />
                {sista ? 'Byt slutmål' : 'Byt stuga'}
              </Button>
            )}
            {kanAndra && onRita && (
              <Button variant="outline" onClick={onRita}>
                <PencilLine className="size-4" aria-hidden />
                Ändra linjen
              </Button>
            )}
            {kanAndra && <DelaDag dagar={dagar} linje={linje} tur={tur} onSpara={onSparaAndring} />}
            {kanAndra && (
              <Button ref={knapp} variant="outline" onClick={() => onAndra(true)}>
                {etapp ? <Pencil className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
                {etapp ? 'Ändra dagen' : 'Planera dagen'}
              </Button>
            )}
            {kanAndra && (utanDag(dagar, dag.dag) ? <TaBortDag dagar={dagar} dag={dag} tur={tur} onSpara={onSparaAndring} /> : <StannaKvar dagar={dagar} dag={dag} tur={tur} onSpara={onSparaAndring} />)}
            {linje && visaI3D}
            {linje && egen ? (
              <a href={egen.lasMer.adress} target="_blank" rel="noopener noreferrer" className={textlankStil}>
                Läs mer om sträckan hos {egen.lasMer.namn}
                <ExternalLink className="size-4 shrink-0" aria-hidden />
                <span className="sr-only">(öppnas i ny flik)</span>
              </a>
            ) : (
              lank
            )}
          </div>
        </>
      )}
    </>
  )
}

function Rad({ dag, sista, vald, profil, skala, onVald }: { dag: Etappdag; sista: boolean; vald: boolean; profil: Hojdprofil | null; skala: { lagst: number; hogst: number } | null; onVald: () => void }) {
  const km = kmFran(dag.etapp?.km)
  const boende = boenderad(dag.etapp, sista)
  return (
    <li className="border-t border-border">
      <button
        type="button"
        aria-pressed={vald}
        onClick={onVald}
        className={cn(
          'grid w-full grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 px-1 py-3 text-left transition-colors hover:bg-primary-soft/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-3 lg:grid-cols-[2.875rem_minmax(0,1.1fr)_minmax(0,1.4fr)_5.5rem_7.5rem]',
          vald && 'bg-primary-soft/60',
        )}
      >
        <span className={cn('grid size-9 place-items-center rounded-full font-semibold transition-colors', vald ? 'bg-hjortron text-yta-stark' : 'bg-primary text-primary-foreground')}>{dag.dag}</span>
        <span className="min-w-0">
          <span className="block font-semibold break-words">{etapprubrik(dag.etapp) ?? (arPlanerad(dag.etapp) ? 'Utan plats' : 'Inte planerad')}{dag.etapp?.linje && <UtanforLedMarke linje={dag.etapp.linje} />}</span>
          {boende && (
            <span className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
              {dag.etapp?.boende && <Ikon namn={dag.etapp.boende === 'talt' ? 'talt' : 'hem'} storlek={16} />}
              <span className="min-w-0 break-words">{boende}</span>
            </span>
          )}
        </span>
        <span className={cn(TAL, 'text-right text-lg lg:col-start-4 lg:text-xl')}>{km !== null && kmText(km)}</span>
        {profil && skala && (
          <>
            <Minikurva profil={profil} skala={skala} className="col-start-2 h-7 w-full lg:col-start-3 lg:row-start-1 lg:h-9" />
            <span className="text-right text-sm whitespace-nowrap text-muted-foreground lg:col-start-5 lg:row-start-1">{hojdText(profil.upp)} upp</span>
          </>
        )}
      </button>
    </li>
  )
}
