import { Compass, Minus, Play, Plus, RotateCw, Satellite, Square, Undo2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Laddfel } from '@/components/app/Laddfel'
import { Ikon } from '@/components/ikoner/Ikon'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { textknappStil } from '@/components/ui/knappStil'
import type { Tur } from '@/lib/typer'
import { useMinBredd } from '@/hooks/useMinBredd'
import { cn } from '@/lib/utils'
import { hamta3d } from '@/moduler/turer/hookar/hamta3d'
import { hamtaPlatser, hamtaRuta, hamtaRutor } from '@/moduler/turer/hookar/hamtaKartlager'
import type { Egenvag } from '@/moduler/turer/hookar/useStugforslag'
import { TAL } from '@/moduler/turer/komponenter/etappstil'
import { Minikurva } from '@/moduler/turer/komponenter/Hojdkurva'
import { Hojdmeter } from '@/moduler/turer/komponenter/Hojdmeter'
import { klarar3d, skapaKarta3d, type Karta3D } from '@/moduler/turer/komponenter/karta3d'
import { GaHit, Stuginfo } from '@/moduler/turer/komponenter/Stugruta3D'
import type { SparaTurandring } from '@/moduler/turer/komponenter/Vistelse'
import { etapprubrik, etappsumma, kmFran, kmText, type Etappdag } from '@/moduler/turer/logik/etapper'
import { helaTuren, kurvskala, turrubrik, turstracka } from '@/moduler/turer/logik/etappvy'
import { dagFran, passerar3D, passerarPaDagen, stallen3D, stalletext, type Omrade3D, type Passerar3D, type Stalle3D } from '@/moduler/turer/logik/kart3d'
import { avstandKm, type Dagslinje } from '@/moduler/turer/logik/karta'
import { kartplatser, rutorIOmradet, type Kartplats } from '@/moduler/turer/logik/kartlager'
import type { Hojdprofil } from '@/moduler/turer/logik/ledhojd'
import { tolkaPlats } from '@/moduler/turer/logik/platsnamn'

export interface Angraval {
  text: string
  sekunder: number
  onAngra: () => void
}

/** Vindskydden, vadställena och de andra platserna i området. */
async function platserIOmradet([vast, syd, ost, nord]: Omrade3D['ram']): Promise<Kartplats[]> {
  const rutor = rutorIOmradet({ vast, syd, ost, nord }, await hamtaRutor())
  return (await Promise.all(rutor.map(async (r) => kartplatser(r, await hamtaRuta(r))))).flat()
}

/**
 * Turen i 3D över hela skärmen. Man vrider och zoomar, väljer dag och åker längs leden. Det enda man ändrar här är att
 * lägga in en stuga som turen inte stannar vid, resten gör man på den vanliga kartan. Etappvyn börjar om med en ny karta
 * när turens vägar har ändrats. Stängs med krysset, Esc och bakåtknappen.
 */
export function Visa3D({
  omrade,
  tur,
  dagar,
  linjer,
  profiler,
  forst,
  angra,
  onSpara,
  onRita,
  onStang,
}: {
  omrade: Omrade3D
  tur: Tur
  dagar: readonly Etappdag[]
  linjer: readonly Dagslinje[]
  profiler: ReadonlyMap<number, Hojdprofil>
  /** Dagen som var vald på den vanliga kartan, eller null för hela turen. */
  forst: number | null
  /** Ändringen som nyss sparades och går att ångra. */
  angra: Angraval | null
  /** Sparar en stuga i turen, och null för den som bara får titta. */
  onSpara: SparaTurandring | null
  /** Öppnar den vanliga kartan där man ritar vägen till en stuga utan led. */
  onRita: ((egen: Egenvag) => void) | null
  onStang: () => void
}) {
  const ruta = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const bubbla = useRef<HTMLDivElement>(null)
  const verktyg = useRef<HTMLDivElement>(null)
  const rubrik = useRef<HTMLDivElement>(null)
  const markor = useRef<HTMLSpanElement>(null)
  const karta = useRef<Karta3D | null>(null)
  // Turen som den var när 3D öppnades.
  const [turen] = useState({ omrade, linjer })
  const [lage, setLage] = useState<'laddar' | 'klar' | 'fel' | 'gar-inte'>(() => (klarar3d() ? 'laddar' : 'gar-inte'))
  const [forsok, setForsok] = useState(0)
  const [vald, setVald] = useState(() => (linjer.some((l) => l.dag.dag === forst) ? forst : null))
  const valdNu = useRef(vald)
  const [foljer, setFoljer] = useState(false)
  const [satellit, setSatellit] = useState(false)
  const satellitNu = useRef(satellit)
  const [hjalp, setHjalp] = useState(true)
  const [passerar, setPasserar] = useState<readonly Passerar3D[]>([])
  /** Platserna ur kartlagret, med det som står om stugorna där. */
  const [lagret, setLagret] = useState<readonly Kartplats[]>([])
  /** Stugan man har tryckt på. */
  const [stalle, setStalle] = useState<Stalle3D | null>(null)
  /** Förslaget på väg dit man har valt, i listan eller på kartan. Då får det hela rutan. */
  const [forslag, setForslag] = useState<number | null>(null)
  /** På breda skärmar ligger det om stugan i en ruta bredvid den på kartan, och annars i panelen längst ner. */
  const bred = useMinBredd(64)
  const dagrad = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ruta.current
    if (!el || !klarar3d()) return
    const avbryt = new AbortController()
    const stor = Math.min(screen.width, screen.height) >= 700
    Promise.all([hamta3d(turen.omrade, stor, avbryt.signal), hamtaPlatser().catch(() => []), platserIOmradet(turen.omrade.ram).catch(() => [])]).then(
      ([paket, platser, lagret]) => {
        if (avbryt.signal.aborted) return
        const stugor = platser.map(tolkaPlats).filter((p) => p.typ === 'stuga')
        const stallen = stallen3D(turen.linjer, stugor, turen.omrade.ram)
        const langs = passerar3D(turen.linjer, lagret, paket, stallen)
        setPasserar(langs)
        setLagret(lagret)
        try {
          karta.current = skapaKarta3d(el, {
            ...turen,
            paket,
            stallen,
            passerar: langs,
            hinder: () => [panel.current, verktyg.current, rubrik.current].filter((e) => e !== null),
            bubbla: () => bubbla.current,
            onAndel: (andel) => {
              setFoljer(andel !== null)
              if (markor.current) markor.current.style.left = `${(andel ?? 0) * 100}%`
            },
            onStalle: (s) => {
              setStalle(s)
              setForslag(null)
              setHjalp(false)
            },
            onForslag: setForslag,
            onFoljer: (d) => {
              valdNu.current = d
              setVald(d)
              setStalle(null)
            },
            onDag: (d) => {
              valdNu.current = d
              setVald(d)
              setStalle(null)
              karta.current?.visa(d)
            },
            onFel: () => setLage('fel'),
          })
        } catch {
          setLage('gar-inte')
          return
        }
        karta.current.satellit(satellitNu.current)
        karta.current.visa(valdNu.current)
        setLage('klar')
      },
      () => {
        if (!avbryt.signal.aborted) setLage('fel')
      },
    )
    const farga = () => karta.current?.farga()
    const tema = new MutationObserver(farga)
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] })
    const enhet = window.matchMedia('(prefers-color-scheme: dark)')
    enhet.addEventListener('change', farga)
    return () => {
      avbryt.abort()
      tema.disconnect()
      enhet.removeEventListener('change', farga)
      karta.current?.stang()
      karta.current = null
    }
  }, [turen, forsok])

  // Först när rutan om stället finns vet kartan hur mycket plats den tar.
  useEffect(() => {
    if (stalle) karta.current?.visaStalle(stalle)
  }, [stalle])
  useEffect(() => {
    karta.current?.valjForslag(forslag)
    ;(bubbla.current ?? panel.current)?.scrollTo({ top: 0 })
  }, [forslag])
  // Rutan växer när vägarna har räknats ut och när man väljer en av dem.
  useEffect(() => {
    const el = bubbla.current
    if (!el) return
    const storlek = new ResizeObserver(() => karta.current?.matt())
    storlek.observe(el)
    return () => storlek.disconnect()
  }, [stalle, bred])

  // Dagarna med en linje, och hela turen först.
  const val: (number | null)[] = [null, ...linjer.map((l) => l.dag.dag)]
  function valj(dag: number | null) {
    setVald(dag)
    setStalle(null)
    valdNu.current = dag
    karta.current?.visa(dag)
  }
  /** Stänger rutan om stället, och kartan ligger kvar där man är. */
  function stangStalle() {
    setStalle(null)
    setForslag(null)
    karta.current?.slappStalle()
  }
  // Den valda dagen syns alltid i raden, också när man valde den på kartan.
  useEffect(() => {
    const rad = dagrad.current
    const knapp = rad?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (rad && knapp) rad.scrollTo({ left: knapp.offsetLeft - (rad.clientWidth - knapp.offsetWidth) / 2, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [vald, lage, stalle])
  const linje = linjer.find((l) => l.dag.dag === vald)
  const dag = dagar.find((d) => d.dag === vald)
  const hela = helaTuren(dagar, profiler)
  const profil = vald === null ? (hela?.profil ?? null) : (profiler.get(vald) ?? null)
  const km = vald === null ? etappsumma(dagar).km : kmFran(dag?.etapp?.km)
  const klar = lage === 'klar'
  const langs = vald === null ? [] : passerarPaDagen(passerar, vald)
  const vidare = stalle && dagFran(linjer, stalle)
  const ikartan = stalle && (lagret.find((p) => (p.sort === 'stuga' || p.sort === 'obemannad') && p.namn && avstandKm(p.punkt, stalle.punkt) < 0.5) ?? null)

  const omStallet = stalle && (
    <div aria-live="polite">
      <div className="flex items-start gap-2">
        <h3 className="mt-1 min-w-0 flex-1 text-xl leading-tight break-words">{stalle.namn}</h3>
        <IkonKnapp etikett={`Stäng ${stalle.namn}`} className="-mt-1 -mr-2" onClick={stangStalle}>
          <X className="size-5" aria-hidden />
        </IkonKnapp>
      </div>
      {forslag === null && (
        <p className="mt-1 text-pretty text-muted-foreground">
          {stalletext(linjer, stalle)}
          {stalle.dagar.length > 0 && vidare === null && ' Det är slutet på turen.'}
        </p>
      )}
      {vidare !== null && (
        <Button className="mt-3 w-full px-3" onClick={() => karta.current?.folj(vidare, true)}>
          <Play className="size-4" aria-hidden />
          Visa turen härifrån
        </Button>
      )}
      {forslag === null && <Stuginfo stalle={stalle} ikartan={ikartan} avresa={tur.avresa} />}
      {stalle.sort === 'stuga' && stalle.dagar.length === 0 && (
        <GaHit
          key={stalle.punkt.join()}
          stalle={stalle}
          tur={tur}
          dagar={dagar}
          linjer={linjer}
          vald={forslag}
          onValj={setForslag}
          onForslag={(alla) => karta.current?.forslag(alla.map((f) => f.dagar.map((d) => d.vag.linje)))}
          onSpara={onSpara}
          onRita={onRita}
        />
      )}
    </div>
  )

  return (
    <Dialog etikett="Turen i 3D" fokusPaDialogen onStang={onStang} className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden rounded-none bg-background">
      <div className="relative h-dvh overflow-hidden select-none">
        <div ref={ruta} className="absolute inset-0" onPointerDown={() => setHjalp(false)} />
        <div ref={rubrik} className="pointer-events-none absolute top-[max(0.75rem,env(safe-area-inset-top))] left-4 max-w-[calc(100%-6rem)] rounded-ruta bg-background/85 px-3 py-2 lg:left-6">
          <h2 className="text-xl leading-tight text-balance lg:text-3xl">{turrubrik(dagar)}</h2>
          {klar && hjalp && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              <span className="pointer-fine:hidden">Dra för att flytta. Tryck på en stuga.</span>
              <span className="hidden pointer-fine:inline">Dra för att flytta, rulla för att zooma och dra med höger musknapp för att vrida. Tryck på en stuga eller på leden.</span>
            </p>
          )}
        </div>
        <div ref={verktyg} className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-3 flex flex-col items-center rounded-knapp bg-background shadow-soft lg:right-4">
          <IkonKnapp etikett="Stäng 3D" onClick={onStang}>
            <X className="size-5" aria-hidden />
          </IkonKnapp>
          {klar && (
            <>
              <IkonKnapp etikett="Zooma in" onClick={() => karta.current?.zooma(0.65)}>
                <Plus className="size-5" aria-hidden />
              </IkonKnapp>
              <IkonKnapp etikett="Zooma ut" onClick={() => karta.current?.zooma(1 / 0.65)}>
                <Minus className="size-5" aria-hidden />
              </IkonKnapp>
              <IkonKnapp etikett="Vrid kartan" onClick={() => karta.current?.vrid()}>
                <RotateCw className="size-5" aria-hidden />
              </IkonKnapp>
              <IkonKnapp etikett="Norr uppåt" onClick={() => karta.current?.norr()}>
                <Compass className="size-5" aria-hidden />
              </IkonKnapp>
              <IkonKnapp
                etikett="Satellitbild"
                aria-pressed={satellit}
                className={cn(satellit && 'bg-primary-soft text-primary')}
                onClick={() => {
                  satellitNu.current = !satellit
                  setSatellit(!satellit)
                  karta.current?.satellit(!satellit)
                }}
              >
                <Satellite className="size-5" aria-hidden />
              </IkonKnapp>
            </>
          )}
        </div>

        {!klar && (
          <div className="absolute inset-0 grid place-content-center px-6 text-center" style={{ pointerEvents: lage === 'laddar' ? 'none' : undefined }}>
            {lage === 'laddar' && (
              <p role="status" className="text-lg text-muted-foreground">
                Hämtar fjällen
              </p>
            )}
            {lage === 'fel' && (
              <Laddfel
                vad="kartan i 3D"
                onForsokIgen={() => {
                  setLage('laddar')
                  setForsok((n) => n + 1)
                }}
              />
            )}
            {lage === 'gar-inte' && (
              <div className="space-y-4">
                <p className="max-w-sm text-pretty">Den här webbläsaren kan inte visa kartan i 3D. Den vanliga kartan fungerar som förut.</p>
                <Button onClick={onStang}>Till kartan</Button>
              </div>
            )}
          </div>
        )}

        <section
          ref={panel}
          aria-label={stalle && !bred ? stalle.namn : stalle ? 'Dagarna' : vald === null ? 'Hela turen' : `Dag ${vald}`}
          className={cn('absolute inset-x-2 bottom-[calc(1.75rem+env(safe-area-inset-bottom))] max-h-[56dvh] overflow-y-auto rounded-yta bg-background px-4 pt-1.5 pb-3 shadow-lyft sm:max-h-[calc(100dvh-10rem)] sm:right-auto sm:left-4 sm:w-128 lg:left-6', !klar && 'invisible')}
        >
          <div ref={dagrad} role="group" aria-label="Välj dag" className="relative -mx-4 flex gap-0.5 overflow-x-auto px-4 pt-1.5 pb-1 [scrollbar-width:none] sm:flex-wrap">
            {val.map((d) => (
              <button
                key={d ?? 'hela'}
                type="button"
                aria-pressed={!stalle && d === vald}
                aria-label={d === null ? undefined : `Dag ${d}`}
                onClick={() => valj(d)}
                className={cn(
                  'min-h-11 min-w-11 shrink-0 rounded-knapp px-3 font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                  !stalle && d === vald ? 'bg-primary-soft text-primary' : 'text-muted-foreground hover:bg-muted',
                )}
              >
                {d ?? 'Hela turen'}
              </button>
            ))}
          </div>
          {angra && (
            <div className="my-1 flex items-center gap-3 rounded-ruta bg-primary-soft px-3 py-1">
              <p role="status" className="min-w-0 flex-1 font-semibold text-pretty">
                {angra.text}
              </p>
              <button type="button" className={textknappStil} onClick={angra.onAngra}>
                <Undo2 className="size-4" aria-hidden />
                Ångra <span aria-hidden>({angra.sekunder})</span>
              </button>
            </div>
          )}
          {stalle && !bred && omStallet}
          {!stalle && (
            <>
          {vald !== null && <p className="text-sm text-muted-foreground">Dag {vald} av {dagar.filter((d) => !d.efterTuren).length}</p>}
          <h3 className="text-xl leading-tight break-words">{vald === null ? turstracka(dagar) : (etapprubrik(dag?.etapp ?? null) ?? 'Utan plats')}</h3>
          {linje?.vila ? (
            <p className="mt-1 text-muted-foreground">Ni stannar här hela dagen</p>
          ) : (
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-4">
              {km !== null && km > 0 && <p className={cn(TAL, 'text-3xl')}>{kmText(km)}</p>}
              {profil && <Hojdmeter profil={profil} />}
            </div>
          )}
          {langs.length > 0 && (
            <ul aria-label="Det kartan visar längs dagen" className="mt-1 flex flex-wrap gap-x-3.5 gap-y-1 text-sm text-muted-foreground">
              {langs.map(({ ikon, text }) => (
                <li key={text} className="flex items-center gap-1.5">
                  <Ikon namn={ikon} storlek={18} className="text-primary" />
                  {text}
                </li>
              ))}
            </ul>
          )}
          {profil && !linje?.vila && (
            <div className="relative mt-2">
              <Minikurva profil={profil} skala={kurvskala(profil)} className="h-10 w-full sm:h-14" />
              <span ref={markor} aria-hidden className={cn('absolute inset-y-0 -ml-px w-0.5 bg-accent', !foljer && 'invisible')} />
            </div>
          )}
          <div className="mt-3 grid auto-cols-fr grid-flow-col gap-2">
            {!linje?.vila && (
              <Button
                className="px-3"
                onClick={() => {
                  if (foljer) return karta.current?.stanna()
                  setHjalp(false)
                  const forsta = linje ?? linjer.find((l) => !l.vila)
                  if (!forsta) return
                  karta.current?.folj(forsta.dag.dag, vald === null)
                }}
              >
                {foljer ? <Square className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
                {foljer ? 'Stanna' : 'Följ leden'}
              </Button>
            )}
          </div>
            </>
          )}
        </section>
        {stalle && bred && (
          <section key={stalle.punkt.join()} ref={bubbla} aria-label={stalle.namn} className="karta3d-bubbla w-104 overflow-y-auto rounded-yta bg-background px-4 pt-3 pb-3 shadow-lyft">
            {omStallet}
          </section>
        )}
        <p className="absolute inset-x-0 bottom-0 truncate bg-background/85 px-4 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] text-sm text-muted-foreground lg:px-6">
          Copernicus, <span className="hidden sm:inline">ESA WorldCover, </span>©{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">
            OpenStreetMap
          </a>
          . <span className="sm:hidden">Höjderna gånger 1,5.</span>
          <span className="hidden sm:inline">Bergen är 1,5 gånger så höga som på riktigt.</span>
        </p>
      </div>
    </Dialog>
  )
}
