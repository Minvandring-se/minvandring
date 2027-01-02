import { ArrowLeft, ChevronDown, ChevronUp, Compass, ExternalLink, Layers, Minus, Pause, Play, Plus, RotateCcw, RotateCw, Satellite, Search, Undo2, X } from 'lucide-react'
import { useCallback, useEffect, useEffectEvent, useId, useRef, useState, type KeyboardEvent as Tangenttryck } from 'react'
import { Laddfel } from '@/components/app/Laddfel'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { textknappStil, textlankStil } from '@/components/ui/knappStil'
import { SokFalt } from '@/components/ui/sokfalt'
import type { Tur } from '@/lib/typer'
import { useMinBredd } from '@/hooks/useMinBredd'
import { uppraknade } from '@/lib/texter'
import { cn } from '@/lib/utils'
import { hamta3d, hamtaNamn3d } from '@/moduler/turer/hookar/hamta3d'
import { hamtaAnslutning, hamtaPlatser, hamtaRuta, hamtaRutor } from '@/moduler/turer/hookar/hamtaKartlager'
import type { Egenvag } from '@/moduler/turer/hookar/useStugforslag'
import { Etappkartvy, type Helskarm } from '@/moduler/turer/komponenter/Etappkartvy'
import { TAL } from '@/moduler/turer/komponenter/etappstil'
import { Hojdmeter } from '@/moduler/turer/komponenter/Hojdmeter'
import { Hundvarning } from '@/moduler/turer/komponenter/Hundvarning'
import { Kurva3D, type Kurva3DRef } from '@/moduler/turer/komponenter/Kurva3D'
import { Langs3D } from '@/moduler/turer/komponenter/Langs3D'
import { skapaKarta2d, type Kartstyrning } from '@/moduler/turer/komponenter/karta2d'
import { klarar3d, skapaKarta3d, type Karta3D } from '@/moduler/turer/komponenter/karta3d'
import { BytKnapp, GaHit, Oppettid, Stuginfo } from '@/moduler/turer/komponenter/Stugruta3D'
import type { SparaTurandring } from '@/moduler/turer/komponenter/Vistelse'
import { etapprubrik, etappsumma, kmFran, kmText, type Etappdag } from '@/moduler/turer/logik/etapper'
import { helaTuren, omLeden, turrubrik, turstracka } from '@/moduler/turer/logik/etappvy'
import { allaStugor } from '@/moduler/turer/logik/egnastugor'
import { ankomster3D, anslutningsplatser, vaglinjer } from '@/moduler/turer/logik/anslutning'
import { dagarFran, lagetext, passerar3D, passerarPaDagen, sokStugor, sokToppar, SAMMA_KM, stallen3D, stalletext, type Passerar3D, type Stalle3D, type Topp3D } from '@/moduler/turer/logik/kart3d'
import type { Omrade3D } from '@/moduler/turer/logik/rutor3d'
import { gangarna, hundstopp, type Hundpark } from '@/moduler/turer/logik/hundregler'
import { avstandKm, omrade as ramen, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'
import { kartplatser, rutnyckel, rutorIOmradet, type Kartplats } from '@/moduler/turer/logik/kartlager'
import type { Hojdprofil } from '@/moduler/turer/logik/ledhojd'
import { tolkaPlats } from '@/moduler/turer/logik/platsnamn'
import { utanVandring } from '@/moduler/turer/logik/stugfakta'
import { bytbarDag } from '@/moduler/turer/logik/stugaitur'
import { stangdaNatter } from '@/moduler/turer/logik/stugtider'

export interface Angraval {
  text: string
  sekunder: number
  onAngra: () => void
}

/** En rad i det man har sökt fram. */
const TRAFF = 'flex min-h-12 w-full items-baseline justify-between gap-3 px-1 py-2.5 text-left transition-colors hover:bg-primary-soft/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'

/** Vindskydden, vadställena och de andra platserna i området. */
async function platserIOmradet([vast, syd, ost, nord]: Omrade3D['ram']): Promise<Kartplats[]> {
  const rutor = rutorIOmradet({ vast, syd, ost, nord }, await hamtaRutor())
  return (await Promise.all(rutor.map(async (r) => kartplatser(r, await hamtaRuta(r))))).flat()
}

/** Vägarna, parkeringarna och hållplatserna i området. De små vägarna bara där turen går. Det som inte går att hämta är inte med. */
async function anslutningarna([vast, syd, ost, nord]: Omrade3D['ram'], linjer: readonly Dagslinje[]) {
  const rutor = rutorIOmradet({ vast, syd, ost, nord }, await hamtaRutor())
  const turens = new Set(linjer.flatMap((l) => l.linje.map(rutnyckel)))
  const hamta = (namn: string) => hamtaAnslutning(namn).catch(() => null)
  const filer = await Promise.all(rutor.flatMap((r) => [r, ...(turens.has(r) ? [`${r}-sma`] : [])]).map(async (r) => ({ r, fil: await hamta(r) })))
  const finns = filer.flatMap(({ r, fil }) => (fil ? [{ r, fil }] : []))
  return { vagar: finns.flatMap(({ fil }) => vaglinjer(fil)), ankomster: ankomster3D(linjer, finns.flatMap(({ r, fil }) => anslutningsplatser(r, fil))) }
}

/**
 * Turen över hela skärmen, i 3D eller på den vanliga kartan (2D). Man zoomar, väljer dag och åker längs leden. Det enda man ändrar här är att
 * lägga in en stuga som turen inte stannar vid eller byta en den stannar vid, resten gör man på den vanliga kartan. Etappvyn börjar om med en ny karta
 * när turens vägar har ändrats. Dagen man väljer är densamma som på den vanliga kartan. Stängs med krysset, Esc och
 * bakåtknappen. Med avLeden visas en led innan turen finns, och då går bara att titta.
 */
export function Visa3D({
  omrade,
  tur,
  dagar,
  linjer,
  profiler,
  valdDag,
  onVald,
  avLeden = null,
  hundparker,
  angra,
  onSpara,
  onRita,
  platt,
  onPlatt,
  onPlanera = null,
  onStang,
}: {
  /** null där det inte finns någon karta i 3D. Då går bara 2D att visa. */
  omrade: Omrade3D | null
  tur: Tur
  dagar: readonly Etappdag[]
  linjer: readonly Dagslinje[]
  profiler: ReadonlyMap<number, Hojdprofil>
  /** Dagen som är vald, eller null för hela turen. */
  valdDag: number | null
  onVald: (dag: number | null) => void
  /** Linjerna är en led och inte en tur: ledens egna etapper, eller dagarna vi föreslår. */
  avLeden?: 'etapper' | 'dagar' | null
  /** Parkerna där hunden inte får vara, tom utan hund. */
  hundparker: readonly Hundpark[]
  /** Ändringen som nyss sparades och går att ångra. */
  angra: Angraval | null
  /** Sparar en stuga i turen, och null för den som bara får titta. */
  onSpara: SparaTurandring | null
  /** Öppnar den vanliga kartan där man ritar vägen till en stuga utan led. */
  onRita: ((egen: Egenvag) => void) | null
  /** Den vanliga kartan (2D) i stället för den i 3D. Allt annat är detsamma. */
  platt: boolean
  onPlatt: (platt: boolean) => void
  /** Gör en tur av leden man tittar på. */
  onPlanera?: (() => void) | null
  onStang: () => void
}) {
  const ruta = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const bubbla = useRef<HTMLDivElement>(null)
  const verktyg = useRef<HTMLDivElement>(null)
  const rubrik = useRef<HTMLDivElement>(null)
  const kurva = useRef<Kurva3DRef>(null)
  const karta = useRef<Karta3D | null>(null)
  // Turen som den var när 3D öppnades.
  const [turen] = useState({ omrade, linjer })
  const [kan3d] = useState(klarar3d)
  const [hamtat, setLage] = useState<'laddar' | 'klar' | 'fel' | 'gar-inte'>('laddar')
  const lage = platt || (omrade && kan3d) ? hamtat : 'gar-inte'
  const [forsok, setForsok] = useState(0)
  // En dag som inte finns på kartan visas som hela turen.
  const vald = linjer.some((l) => l.dag.dag === valdDag) ? valdDag : null
  const [foljer, setFoljer] = useState<'nej' | 'aker' | 'pausad'>('nej')
  /** Panelen på telefonen är ihopfälld, så att kartan får plats. */
  const [hopfalld, setHopfalld] = useState(false)
  const [satellit, setSatellit] = useState(false)
  const satellitNu = useRef(satellit)
  /** Den detaljerade kartan i 2D, och annars terrängkartan. */
  const [detaljerad, setDetaljerad] = useState(true)
  const [styrning, setStyrning] = useState<Kartstyrning | null>(null)
  const [hjalp, setHjalp] = useState(true)
  const [passerar, setPasserar] = useState<readonly Passerar3D[]>([])
  /** Platserna ur kartlagret, med det som står om stugorna där. */
  const [lagret, setLagret] = useState<readonly Kartplats[]>([])
  /** Stugan man har tryckt på. */
  const [stalle, setStalle] = useState<Stalle3D | null>(null)
  const [stallena, setStallena] = useState<readonly Stalle3D[]>([])
  const [topparna, setTopparna] = useState<readonly Topp3D[]>([])
  /** Det man söker på, och null när man inte söker. */
  const [sok, setSok] = useState<string | null>(null)
  /** Träffen man har gått till med pilarna. */
  const [markerad, setMarkerad] = useState<number | null>(null)
  const traffId = useId()
  /** Stugan på turen som man byter mot en annan. */
  const [byter, setByter] = useState<Stalle3D | null>(null)
  /** Förslaget på väg dit man har valt, i listan eller på kartan. Då får det hela rutan. */
  const [forslag, setForslag] = useState<number | null>(null)
  /** På breda skärmar ligger det om stugan i en ruta bredvid den på kartan, och annars i panelen längst ner. */
  const bred = useMinBredd(64)
  const dagrad = useRef<HTMLDivElement>(null)
  const tappade = useRef(0)

  /** Telefonen kan ta tillbaka grafikminnet, oftast när man har varit i en annan app. Då ritas kartan om av sig själv. */
  const tappad = useEffectEvent((signal: AbortSignal) => {
    karta.current?.stang()
    karta.current = null
    setStalle(null)
    setForslag(null)
    setByter(null)
    setSok(null)
    setFoljer('nej')
    if (++tappade.current > 3) return setLage('fel')
    setLage('laddar')
    const igen = () => setForsok((n) => n + 1)
    if (document.hidden) document.addEventListener('visibilitychange', igen, { once: true, signal })
    else igen()
  })

  /** Kartan räknar ut vyn när panelen har fått sin nya höjd. */
  function visaSnart(dag: number | null) {
    requestAnimationFrame(() => karta.current?.visa(dag))
  }

  // Dagarna med en linje, och hela turen först.
  const val: (number | null)[] = [null, ...linjer.map((l) => l.dag.dag)]
  function valj(dag: number | null) {
    onVald(dag)
    setStalle(null)
    setSok(null)
    visaSnart(dag)
  }
  const visaVald = useEffectEvent(() => visaSnart(vald))
  /** Kartan har bytt dag, för att man tryckte på leden (flyg) eller åker längs den. */
  const bytDag = useEffectEvent((dag: number, flyg: boolean) => {
    if (dag !== vald) onVald(dag)
    setStalle(null)
    if (!flyg) return
    setSok(null)
    visaSnart(dag)
  })
  function visaStallet(s: Stalle3D) {
    setStalle(s)
    setForslag(null)
    setByter(null)
    setSok(null)
    setHjalp(false)
    setHopfalld(false)
  }
  /** Stänger rutan om stället, och kartan ligger kvar där man är. */
  function stangStalle() {
    setStalle(null)
    setForslag(null)
    setByter(null)
    karta.current?.slappStalle()
  }
  /** Ett tryck bredvid allt på kartan stänger stugan, men aldrig ett förslag man läser. */
  const tom = useEffectEvent(() => {
    if (stalle && forslag === null && byter === null) stangStalle()
  })
  /** Dagen är densamma när man byter mellan 2D och 3D, och resten börjar om. */
  function bytVy() {
    setStalle(null)
    setForslag(null)
    setByter(null)
    setSok(null)
    setFoljer('nej')
    setHjalp(true)
    setLage('laddar')
    onPlatt(!platt)
  }

  /** Det som inte täcks av panelen, rubriken eller knapparna. */
  function friyta() {
    const [yta, p, r, v] = [ruta, panel, rubrik, verktyg].map((e) => e.current?.getBoundingClientRect())
    const hela = { vanster: 0, topp: 0, hoger: window.innerWidth, nere: window.innerHeight }
    // Medan kartan öppnas, byts eller stängs finns inte alla delar, eller så har de ingen storlek.
    if (!yta?.width || !p || !r || !v) return hela
    const bredvid = p.width < yta.width * 0.7
    const fri = { vanster: bredvid ? p.right : 0, topp: bredvid ? 0 : r.bottom, hoger: v.left, nere: bredvid ? yta.height - 24 : p.top }
    // Utan yta kvar går det inte att räkna ut någon zoom.
    return fri.nere - fri.topp < 60 || fri.hoger - fri.vanster < 60 ? hela : fri
  }
  function visaMarke(punkt: Punkt) {
    const narmast = stallena.filter((s) => avstandKm(s.punkt, punkt) < SAMMA_KM).sort((a, b) => avstandKm(a.punkt, punkt) - avstandKm(b.punkt, punkt))[0]
    if (narmast) visaStallet(narmast)
  }
  const fritt = useEffectEvent(friyta)
  const valdNu = useEffectEvent(() => vald)
  const hel: Helskarm = { detaljerad, friyta, onKarta: setStyrning, onMarke: visaMarke }
  const till = useCallback((dag: number) => turen.linjer.find((l) => l.dag.dag === dag)?.dag.etapp?.till ?? null, [turen])

  // 2D: kartan syns direkt, och stugorna och topparna läggs på när de har hämtats.
  useEffect(() => {
    if (!platt || !styrning) return
    const avbryt = new AbortController()
    const { omrade, linjer } = turen
    const runt = ramen(linjer.map((l) => l.linje))
    const ram: Omrade3D['ram'] = omrade?.ram ?? (runt ? [runt[0][1] - 0.3, runt[0][0] - 0.15, runt[1][1] + 0.3, runt[1][0] + 0.15] : [0, 0, 0, 0])
    Promise.all([omrade ? hamtaNamn3d(omrade, avbryt.signal).catch(() => null) : null, hamtaPlatser().catch(() => []), platserIOmradet(ram).catch(() => [])]).then(([namn, platser, lagret]) => {
      if (avbryt.signal.aborted) return
      const stallen = stallen3D(linjer, allaStugor(platser).map(tolkaPlats), ram)
      const toppar = (namn?.toppar ?? []).map(([namn, lng, lat, hojd]): Topp3D => ({ namn, punkt: [lng, lat], hojd }))
      setPasserar(passerar3D(linjer, lagret, namn ?? { broar: [], batar: [] }, stallen))
      setLagret(lagret)
      setStallena(stallen)
      setTopparna(toppar)
      karta.current = skapaKarta2d(styrning, {
        linjer,
        stallen,
        toppar,
        vald: () => valdNu(),
        friyta: () => fritt(),
        bubbla: () => bubbla.current,
        onAndel: (andel, pausad) => {
          setFoljer(andel === null ? 'nej' : pausad ? 'pausad' : 'aker')
          kurva.current?.visa(andel)
        },
        onFoljer: (d) => bytDag(d, false),
        onDag: (d) => bytDag(d, true),
        onStalle: visaStallet,
        onForslag: setForslag,
        onTom: () => tom(),
      })
      setLage('klar')
    })
    return () => {
      avbryt.abort()
      karta.current?.stang()
      karta.current = null
    }
  }, [turen, platt, styrning])

  useEffect(() => {
    const el = ruta.current
    const { omrade, linjer } = turen
    if (platt || !el) return
    if (!omrade || !kan3d) return
    const avbryt = new AbortController()
    const stor = Math.min(screen.width, screen.height) >= 700
    Promise.all([hamta3d(omrade, stor, avbryt.signal), hamtaPlatser().catch(() => []), platserIOmradet(omrade.ram).catch(() => []), anslutningarna(omrade.ram, linjer).catch(() => ({ vagar: [], ankomster: [] }))]).then(
      ([paket, platser, lagret, anslutning]) => {
        if (avbryt.signal.aborted) return
        const stugor = allaStugor(platser).map(tolkaPlats)
        const stallen = stallen3D(linjer, stugor, omrade.ram)
        const langs = passerar3D(linjer, lagret, paket, stallen)
        setPasserar(langs)
        setLagret(lagret)
        setStallena(stallen)
        setTopparna(paket.toppar.map(([namn, lng, lat, hojd]) => ({ namn, punkt: [lng, lat], hojd })))
        try {
          karta.current = skapaKarta3d(el, {
            omrade,
            linjer,
            paket,
            stallen,
            passerar: langs,
            ...anslutning,
            hinder: () => [panel.current, verktyg.current, rubrik.current].filter((e) => e !== null),
            bubbla: () => bubbla.current,
            onAndel: (andel, pausad) => {
              setFoljer(andel === null ? 'nej' : pausad ? 'pausad' : 'aker')
              kurva.current?.visa(andel)
            },
            onStalle: visaStallet,
            onForslag: setForslag,
            onFoljer: (d) => bytDag(d, false),
            onDag: (d) => bytDag(d, true),
            onTom: () => tom(),
            onTappad: () => tappad(avbryt.signal),
          })
        } catch {
          setLage('gar-inte')
          return
        }
        karta.current.satellit(satellitNu.current)
        setLage('klar')
        visaVald()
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
  }, [turen, forsok, platt, kan3d])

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

  // Tangentbordet på telefonen täcker nederkanten, så när man söker ligger panelen ovanför det.
  const soker = sok !== null
  useEffect(() => {
    const el = panel.current
    if (!platt || soker || !el) return
    const storlek = new ResizeObserver(() => karta.current?.panelen?.())
    storlek.observe(el)
    return () => storlek.disconnect()
  }, [platt, soker])
  useEffect(() => {
    const [el, syn] = [panel.current, window.visualViewport]
    if (!soker || !el || !syn) return
    const flytta = () => {
      const tackt = syn.scale > 1.05 ? 0 : Math.max(0, window.innerHeight - syn.height - syn.offsetTop)
      el.style.setProperty('--tangentbord', `${Math.round(tackt)}px`)
      // Ytan som är kvar, utom en remsa av kartan högst upp.
      el.style.maxHeight = tackt > 80 ? `${Math.round(Math.max(160, syn.height - 72))}px` : ''
    }
    flytta()
    syn.addEventListener('resize', flytta)
    syn.addEventListener('scroll', flytta)
    return () => {
      syn.removeEventListener('resize', flytta)
      syn.removeEventListener('scroll', flytta)
      el.style.removeProperty('--tangentbord')
      el.style.maxHeight = ''
    }
  }, [soker])

  // Esc stänger det innersta först, och hela 3D-kartan när inget annat är öppet.
  const esc = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== 'Escape' || (!stalle && sok === null)) return
    e.preventDefault()
    e.stopPropagation()
    if (forslag !== null) setForslag(null)
    else if (stalle) stangStalle()
    else setSok(null)
  })
  useEffect(() => {
    const ner = (e: KeyboardEvent) => esc(e)
    window.addEventListener('keydown', ner, true)
    return () => window.removeEventListener('keydown', ner, true)
  }, [])
  // Den valda dagen syns alltid i raden, också när man valde den på kartan.
  useEffect(() => {
    const rad = dagrad.current
    const knapp = rad?.querySelector<HTMLElement>('[aria-pressed="true"]')
    // Hela turen ligger alltid kvar till vänster, så den har ingen egen plats att rulla till.
    if (rad && knapp) rad.scrollTo({ left: vald === null ? 0 : knapp.offsetLeft - (rad.clientWidth - knapp.offsetWidth) / 2, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [vald, lage, stalle])
  const linje = linjer.find((l) => l.dag.dag === vald)
  const dag = dagar.find((d) => d.dag === vald)
  const hela = helaTuren(dagar, profiler)
  /** En led som visas som en enda sträcka har inga dagar att välja mellan. */
  const enda = avLeden && dagar.length === 1 ? dagar[0].dag : null
  const profil = vald === null ? (hela?.profil ?? (enda === null ? null : (profiler.get(enda) ?? null))) : (profiler.get(vald) ?? null)
  const km = vald === null ? etappsumma(dagar).km : kmFran(dag?.etapp?.km)
  const klar = lage === 'klar'
  const langs = linje && !linje.vila ? passerarPaDagen(passerar, linje) : []
  const vidare = stalle ? dagarFran(linjer, stalle, vald) : []
  const ord = avLeden ? { hela: 'Hela leden', dag: avLeden === 'etapper' ? 'Etapp' : 'Dag', turen: 'leden' } : { hela: 'Hela turen', dag: 'Dag', turen: 'turen' }
  const ikartan = stalle && (lagret.find((p) => (p.sort === 'stuga' || p.sort === 'obemannad') && p.namn && avstandKm(p.punkt, stalle.punkt) < 0.5) ?? null)

  const stopp = hundstopp(hundparker, gangarna(linjer), tur.avresa)
  const hundstoppNu = vald === null ? stopp : stopp.flatMap((s) => (s.dagar.includes(vald) ? [{ ...s, dagar: [vald] }] : []))
  const byt = stalle && onSpara && stalle.sort === 'stuga' && stalle.dagar.length > 0 ? bytbarDag(dagar, linjer, stalle.punkt) : null
  const arByte = stalle !== null && byter === stalle
  const traffar = sok === null ? [] : sokStugor(stallena, sok)
  const topptraffar = sokToppar(topparna, sok ?? '')
  const antalTraffar = traffar.length + topptraffar.length
  const stangda = avLeden ? [] : stangdaNatter(tur.avresa, dagar).filter((d) => vald === null || d === vald)

  function visaToppen(t: Topp3D) {
    setSok(null)
    setHjalp(false)
    requestAnimationFrame(() => karta.current?.visaTopp(t.punkt))
  }
  /** Pilarna går mellan träffarna och Enter visar den markerade, eller den första när man har skrivit något. */
  function sokTangent(e: Tangenttryck) {
    if (!(e.target instanceof HTMLInputElement) || antalTraffar === 0) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const nasta = markerad === null ? (e.key === 'ArrowDown' ? 0 : antalTraffar - 1) : (markerad + (e.key === 'ArrowDown' ? 1 : -1) + antalTraffar) % antalTraffar
      setMarkerad(nasta)
      document.getElementById(`${traffId}-${nasta}`)?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter' && (markerad !== null || sok?.trim())) {
      e.preventDefault()
      const i = markerad ?? 0
      if (i < traffar.length) visaStallet(traffar[i])
      else visaToppen(topptraffar[i - traffar.length])
    }
  }

  /** Åker från dagens början, eller hela turen från start. */
  function borja() {
    const forsta = linje ?? linjer.find((l) => !l.vila)
    if (forsta) karta.current?.folj(forsta.dag.dag, vald === null)
  }

  const om = avLeden && tur.namn ? omLeden(tur.namn) : null
  const batHit = stalle && utanVandring(stalle.namn)

  const omStallet = stalle && (
    <div aria-live="polite">
      <div className="flex items-start gap-2">
        <h3 className="mt-1 min-w-0 flex-1 text-xl leading-tight break-words">{stalle.namn}</h3>
        <IkonKnapp etikett={`Stäng ${stalle.namn}`} className="-mt-1 -mr-2" onClick={stangStalle}>
          <X className="size-5" aria-hidden />
        </IkonKnapp>
      </div>
      {forslag === null && !arByte && (
        <p className="mt-1 text-pretty text-muted-foreground">
          {stalletext(linjer, stalle, avLeden)}
          {stalle.dagar.length > 0 && dagarFran(linjer, stalle, null).length === 0 && ` Det är slutet på ${ord.turen}.`}
        </p>
      )}
      {!arByte && (vidare.length > 0 || byt !== null) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {vidare.length > 1 && <p className="w-full font-semibold">Vart vill ni följa {ord.turen}?</p>}
          {vidare.map((d) => {
            const { etapp } = linjer.find((l) => l.dag.dag === d)!.dag
            const langd = kmFran(etapp?.km)
            return (
              <Button key={d} variant={vidare.length > 1 ? 'outline' : undefined} className="h-auto min-h-11 grow px-3 py-2 whitespace-normal" onClick={() => karta.current?.folj(d, false)}>
                <Play className="size-4 shrink-0" aria-hidden />
                <span className="text-pretty">
                  {vidare.length > 1 ? ord.dag : `Följ ${ord.dag.toLowerCase()}`} {d}
                  {etapp?.till && ` till ${etapp.till}`}
                  {vidare.length > 1 && langd !== null && `, ${kmText(langd)}`}
                </span>
              </Button>
            )
          })}
          {byt !== null && <BytKnapp key={byt} stalle={stalle} dagar={dagar} linjer={linjer} dag={byt} onByt={() => setByter(stalle)} />}
        </div>
      )}
      {arByte && forslag === null && (
        <button
          type="button"
          className={textknappStil}
          onClick={() => {
            setByter(null)
            karta.current?.forslag([])
          }}
        >
          <ArrowLeft className="size-4" aria-hidden />
          Tillbaka
        </button>
      )}
      {forslag === null && !arByte && <Oppettid stalle={stalle} avresa={tur.avresa} linjer={linjer} />}
      {stalle.sort === 'stuga' && stalle.dagar.length === 0 && batHit && <p className="mt-1.5 text-pretty">{batHit}</p>}
      {!avLeden && stalle.sort === 'stuga' && ((stalle.dagar.length === 0 && !batHit) || arByte) && (
        <GaHit
          key={stalle.punkt.join()}
          stalle={stalle}
          tur={tur}
          dagar={dagar}
          linjer={linjer}
          byt={arByte ? byt : null}
          hundparker={hundparker}
          vald={forslag}
          onValj={setForslag}
          onForslag={(alla) => {
            karta.current?.forslag(alla.map((f) => f.dagar.map((d) => d.vag.linje)))
            karta.current?.valjForslag(forslag)
          }}
          onSpara={onSpara}
          onRita={onRita}
        />
      )}
      {forslag === null && !arByte && <Stuginfo stalle={stalle} ikartan={ikartan} rubrik={!avLeden && stalle.dagar.length === 0 && !batHit} />}
    </div>
  )

  return (
    <Dialog etikett={`${avLeden ? 'Leden' : 'Turen'} i ${platt ? '2D' : '3D'}`} fokusPaDialogen onStang={onStang} className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden rounded-none bg-background">
      <div className="relative h-dvh overflow-hidden select-none">
        {/* Kartan i 3D lägger sina egna element i rutan, så den i 2D har en egen. */}
        <div key={platt ? '2d' : '3d'} ref={ruta} className="absolute inset-0" onPointerDown={() => setHjalp(false)}>
          {platt && <Etappkartvy hel={hel} linjer={turen.linjer} vald={vald} onVald={() => {}} namn={till} start={turen.linjer[0]?.dag.etapp?.fran ?? null} avLeden={avLeden !== null} className="h-full" />}
        </div>
        <div ref={rubrik} className="pointer-events-none absolute top-[max(0.75rem,env(safe-area-inset-top))] left-4 max-w-[calc(100%-6rem)] rounded-ruta bg-background/85 px-3 py-2 lg:left-6">
          <h2 className="text-lg leading-tight text-balance sm:text-xl lg:text-3xl">{avLeden ? (dagar[0]?.etapp?.led ?? 'Leden') : turrubrik(dagar)}</h2>
          {klar && hjalp && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {foljer === 'aker' ? (
                <>
                  <span className="pointer-fine:hidden">{platt ? 'Dra för att flytta' : 'Dra för att se dig om'} och nyp för att zooma. Tryck för att pausa.</span>
                  <span className="hidden pointer-fine:inline">{platt ? 'Dra för att flytta' : 'Dra för att se dig om'} och rulla för att zooma. Klicka för att pausa.</span>
                </>
              ) : (
                <>
                  <span className="pointer-fine:hidden">Dra för att flytta. Tryck på en stuga.</span>
                  <span className="hidden pointer-fine:inline">Dra för att flytta{platt ? ' och rulla för att zooma' : ', rulla för att zooma och dra med höger musknapp för att vrida'}. Tryck på en stuga eller på leden.</span>
                </>
              )}
            </p>
          )}
        </div>
        <div ref={verktyg} className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-3 flex flex-col items-center rounded-knapp bg-background shadow-soft lg:right-4">
          <IkonKnapp etikett={platt ? 'Stäng 2D' : 'Stäng 3D'} onClick={onStang}>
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
              {omrade && (
                <IkonKnapp etikett={platt ? 'Byt till 3D' : 'Byt till 2D'} className="font-bold" onClick={bytVy}>
                  <span aria-hidden>{platt ? '3D' : '2D'}</span>
                </IkonKnapp>
              )}
              {!platt && (
                <>
                  <IkonKnapp etikett="Vrid kartan" onClick={() => karta.current?.vrid()}>
                    <RotateCw className="size-5" aria-hidden />
                  </IkonKnapp>
                  <IkonKnapp etikett="Norr uppåt" onClick={() => karta.current?.norr()}>
                    <Compass className="size-5" aria-hidden />
                  </IkonKnapp>
                </>
              )}
              {platt && (
                <IkonKnapp etikett={detaljerad ? 'Visa terrängkartan' : 'Visa den detaljerade kartan'} title={detaljerad ? 'Terrängkartan' : 'Detaljerad karta'} onClick={() => setDetaljerad(!detaljerad)}>
                  <Layers className="size-5" aria-hidden />
                </IkonKnapp>
              )}
              {!platt && <IkonKnapp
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
              </IkonKnapp>}
            </>
          )}
        </div>

        {!klar && !platt && (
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
          aria-label={stalle && !bred ? stalle.namn : stalle ? 'Dagarna' : vald === null ? ord.hela : `${ord.dag} ${vald}`}
          className={cn('absolute inset-x-2 bottom-[max(calc(1.75rem+env(safe-area-inset-bottom)),calc(var(--tangentbord,0px)+0.5rem))] max-h-[min(56dvh,max(15rem,100dvh-20rem))] overflow-y-auto rounded-yta bg-background px-4 pt-1.5 pb-3 shadow-lyft sm:max-h-[calc(100dvh-10rem)] sm:right-auto sm:left-4 sm:w-128 lg:left-6 [@media(min-width:40rem)_and_(max-height:30rem)]:max-h-[calc(100dvh-6.5rem)] [@media(min-width:40rem)_and_(max-height:30rem)]:w-96', !klar && 'invisible')}
        >
          {/* En led som går på en dag har inget att välja mellan. */}
          {(!avLeden || linjer.length > 1) && <div ref={dagrad} role="group" aria-label="Välj dag" className="relative -mx-4 flex gap-0.5 overflow-x-auto pr-8 pl-4 pt-1.5 pb-1 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] [scrollbar-width:none] [@media(min-width:40rem)_and_(min-height:30rem)]:flex-wrap [@media(min-width:40rem)_and_(min-height:30rem)]:pr-4 [@media(min-width:40rem)_and_(min-height:30rem)]:[mask-image:none]">
            {val.map((d) => (
              <button
                key={d ?? 'hela'}
                type="button"
                aria-pressed={!stalle && d === vald}
                aria-label={d === null ? undefined : `${ord.dag} ${d}`}
                onClick={() => valj(d)}
                className={cn(
                  'min-h-11 min-w-11 shrink-0 rounded-knapp px-3 font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                  !stalle && d === vald ? 'bg-primary-soft text-primary' : 'text-muted-foreground hover:bg-muted',
                  // Ligger kvar när man bläddrar bland dagarna.
                  d === null && 'sticky left-0 z-10',
                  d === null && (stalle || vald !== null) && 'bg-background',
                )}
              >
                {d ?? ord.hela}
              </button>
            ))}
          </div>}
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
          {!stalle && sok !== null && (
            <div onKeyDown={sokTangent}>
              <div className="flex items-center gap-1">
                <SokFalt etikett="Sök stuga eller topp" doldEtikett placeholder="Sök stuga eller topp" varde={sok} onAndra={(t) => {
                  setSok(t)
                  setMarkerad(null)
                }} traffar={{ lista: traffId, markerad: markerad === null ? undefined : `${traffId}-${markerad}` }} autofokus className="min-w-0 flex-1" />
                <IkonKnapp etikett="Stäng sökningen" onClick={() => setSok(null)}>
                  <X className="size-5" aria-hidden />
                </IkonKnapp>
              </div>
              <div aria-live="polite">
                {!sok.trim() && traffar.length > 0 && <p className="mt-2 text-sm text-muted-foreground">Närmast leden</p>}
                {antalTraffar === 0 && <p className="mt-3 text-pretty">Vi hittar ingen stuga eller topp som heter så här. Prova med bara början av namnet.</p>}
                <ul id={traffId} className="mt-1">
                  {traffar.map((s, i) => (
                    <li key={s.punkt.join()} className="border-t border-border first:border-t-0">
                      <button
                        type="button"
                        id={`${traffId}-${i}`}
                        onClick={() => visaStallet(s)}
                        className={cn(TRAFF, markerad === i && 'bg-primary-soft')}
                      >
                        <span className="min-w-0 font-semibold break-words">{s.namn}</span>
                        <span className="shrink-0 text-sm text-muted-foreground">{lagetext(s)}</span>
                      </button>
                    </li>
                  ))}
                  {topptraffar.map((t, i) => (
                    <li key={t.punkt.join()} className="border-t border-border first:border-t-0">
                      <button
                        type="button"
                        id={`${traffId}-${traffar.length + i}`}
                        onClick={() => visaToppen(t)}
                        className={cn(TRAFF, markerad === traffar.length + i && 'bg-primary-soft')}
                      >
                        <span className="min-w-0 font-semibold break-words">{t.namn}</span>
                        <span className="shrink-0 text-sm text-muted-foreground">Topp{t.hojd > 0 && `, ${t.hojd.toLocaleString('sv-SE')} m`}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
          {!stalle && sok === null && (
            <>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              {vald !== null && enda === null && <p className="text-sm text-muted-foreground">{ord.dag} {vald} av {dagar.filter((d) => !d.efterTuren).length}</p>}
              <h3 className="text-xl leading-tight break-words">{vald === null || enda !== null ? (turstracka(dagar) ?? ord.hela) : (etapprubrik(dag?.etapp ?? null) ?? 'Utan plats')}</h3>
            </div>
            <IkonKnapp etikett={hopfalld ? 'Visa mer' : 'Visa mindre'} aria-expanded={!hopfalld} className="-mr-2 sm:hidden" onClick={() => setHopfalld(!hopfalld)}>
              {hopfalld ? <ChevronUp className="size-5" aria-hidden /> : <ChevronDown className="size-5" aria-hidden />}
            </IkonKnapp>
          </div>
          <div className={cn(hopfalld && 'max-sm:hidden')}>
          {linje?.vila ? (
            <p className="mt-1 text-muted-foreground">Ni stannar här hela dagen</p>
          ) : (
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 sm:gap-x-4">
              {km !== null && km > 0 && <p className={cn(TAL, 'text-2xl sm:text-3xl')}>{kmText(km)}</p>}
              {profil && <Hojdmeter profil={profil} mindre />}
            </div>
          )}
          {avLeden && (vald === null || enda !== null) && (om?.text || om?.lasMer || dagar.length > 1) && (
            <div className="mt-1.5 text-muted-foreground">
              {om?.text && <p className="text-pretty max-sm:hidden">{om.text}</p>}
              <p className="flex flex-wrap items-center gap-x-4">
                {dagar.length > 1 && <span>{avLeden === 'etapper' ? `${dagar.length} etapper` : `Vårt förslag är ${dagar.length} dagar`}</span>}
                {om?.lasMer && (
                  <a href={om.lasMer.adress} target="_blank" rel="noopener noreferrer" className={textlankStil}>
                    Läs mer hos {om.lasMer.namn}
                    <ExternalLink className="size-4 shrink-0" aria-hidden />
                    <span className="sr-only">(öppnas i ny flik)</span>
                  </a>
                )}
              </p>
            </div>
          )}
          {stangda.length > 0 && (
            <p className="mt-1.5 font-semibold text-accent-strong">{vald === null ? `Stugan är stängd: ${stangda.length === 1 ? 'dag' : 'dagarna'} ${uppraknade(stangda.map(String))}` : 'Stugan är stängd den natten'}</p>
          )}
          <Langs3D
            key={`langs-${vald}`}
            langs={langs}
            onVisa={(andel) => {
              kurva.current?.visa(andel)
              const dag = vald ?? enda
              if (dag !== null) karta.current?.peka(dag, andel, true)
            }}
          />
          {profil && !linje?.vila && (
            <Kurva3D key={`kurva-${vald}`} ref={kurva} profil={profil} dagar={vald === null ? hela?.dagar : undefined} dagord={ord.dag} aker={foljer !== 'nej'} onPeka={(d, andel, flyg) => karta.current?.peka(d ?? vald ?? enda ?? 0, andel, flyg)} />
          )}
          <Hundvarning stopp={hundstoppNu} kort={vald !== null} className="mt-2" />
          </div>
          <div className="sticky -bottom-3 -mx-4 -mb-3 flex gap-2 bg-background px-4 py-3 *:grow">
            {!linje?.vila && (
              <Button
                className={cn('px-3 whitespace-nowrap', onPlanera && 'max-sm:px-2')}
                onClick={() => {
                  if (foljer === 'aker') return karta.current?.pausa()
                  setHjalp(foljer === 'nej')
                  if (foljer === 'pausad') return karta.current?.fortsatt()
                  borja()
                }}
              >
                {foljer === 'aker' ? <Pause className="size-4 max-[360px]:hidden" aria-hidden /> : <Play className="size-4 max-[360px]:hidden" aria-hidden />}
                {{ nej: 'Följ leden', aker: 'Pausa', pausad: 'Fortsätt' }[foljer]}
              </Button>
            )}
            {foljer === 'pausad' && (
              <Button variant="outline" className="px-2 whitespace-nowrap" onClick={borja}>
                <RotateCcw className="size-4 max-sm:hidden" aria-hidden />
                Börja om
              </Button>
            )}
            {onPlanera && foljer !== 'pausad' && (
              <Button variant="outline" className="px-2 whitespace-nowrap" onClick={onPlanera}>
                Planera turen
              </Button>
            )}
            <Button
              variant="outline"
              className={cn('px-3', onPlanera && foljer !== 'pausad' && 'max-sm:px-2')}
              onClick={() => {
                karta.current?.stanna()
                setHjalp(false)
                setMarkerad(null)
                setSok('')
              }}
            >
              <Search className={cn('size-4', onPlanera && 'max-sm:hidden')} aria-hidden />
              Sök
            </Button>
          </div>
            </>
          )}
        </section>
        {stalle && bred && (
          <section key={stalle.punkt.join()} ref={bubbla} aria-label={stalle.namn} className="karta3d-bubbla w-104 overflow-y-auto rounded-yta bg-background px-4 pt-3 pb-3 shadow-lyft">
            {omStallet}
          </section>
        )}
        {!platt && <p className="absolute inset-x-0 bottom-0 truncate bg-background/85 px-4 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] text-sm text-muted-foreground lg:px-6">
          Copernicus, <span className="hidden sm:inline">ESA WorldCover, </span>©{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">
            OpenStreetMap
          </a>
          .{' '}
          <span className="sm:hidden">Höjderna gånger 1,5.</span>
          <span className="hidden sm:inline">Bergen är 1,5 gånger så höga som på riktigt.</span>
        </p>}
      </div>
    </Dialog>
  )
}
