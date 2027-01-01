import { useEffect, useEffectEvent, useId, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Route, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Input } from '@/components/ui/input'
import { Sektion } from '@/components/ui/sektion'
import { Segmentval } from '@/components/ui/segmentval'
import { Select } from '@/components/ui/select'
import { GpxPanel, type GpxLage } from '@/moduler/turer/komponenter/GpxPanel'
import { Kartlagerval } from '@/moduler/turer/komponenter/Kartlagerval'
import { Kartvy } from '@/moduler/turer/komponenter/Kartvy'
import { dagenEfter, etappfalt, etapprubrik, kmFran, kmText, MAX_TEXT, nyDag, type Etappdag } from '@/moduler/turer/logik/etapper'
import { dagsslut, flyttbart, forenkla, gpxDagar, lasGpx, MAX_GPX_BYTE, narmasteIndex, slaIhop } from '@/moduler/turer/logik/gpx'
import { sokPlats, type Plats } from '@/moduler/turer/hookar/sokPlats'
import { UtanforLed } from '@/moduler/turer/komponenter/UtanforLed'
import { kmLangsLeden } from '@/moduler/turer/hookar/useDelaDag'
import { OrtSok } from '@/moduler/turer/komponenter/OrtSok'
import { allaDagslinjer, dagslinjer, foljandeLinjer, kmForLinje, kmMedLinje, platsfraga, ritfokus, startutkast, forvaldKalla, kartkallor, linjeKm, MAX_PUNKTER, MIN_PUNKTER, type Dagslinje, type Kartkalla, type Punkt } from '@/moduler/turer/logik/karta'
import { DELAS_INTE, forvaldaDagar, MAX_DAGAR } from '@/moduler/turer/logik/ledplan'
import { useLedplan } from '@/moduler/turer/hookar/useLedplan'
import { hamtaLeder, hamtaPlatser } from '@/moduler/turer/hookar/hamtaKartlager'
import { landText, lasLagerval, sparaLagerval, type Lagertyp, type Ledpost } from '@/moduler/turer/logik/kartlager'
import { platsVidPunkt } from '@/moduler/turer/logik/platsnamn'
import { cn } from '@/lib/utils'

const KARTOR = [
  { varde: 'terrang', namn: 'Terräng' },
  { varde: 'detaljerad', namn: 'Detaljerad' },
] as const

function platstext(p: Plats): string {
  return `Kartan visar ${[p.namn, p.lan].filter(Boolean).join(', ') || 'platsen'} (platssök från OpenStreetMap).`
}

function ledram({ ram: [vast, syd, ost, nord] }: Ledpost): Punkt[] {
  return [[vast, syd], [ost, nord]]
}

/**
 * Etapperna på kartan: varje dags linje och övernattningen som en punkt. Ägare och redigerare ritar en dag i taget
 * genom att trycka ut punkter längs leden, eller läser in en GPX-fil som fördelas på dagarna. Filen läses i
 * webbläsaren och laddas aldrig upp. Laddas bara när etappsidan visas (Leaflet är stort).
 */
export function EtappKarta({
  dagar,
  ledlinjer,
  kanAndra,
  dagarnaFoljer,
  onPlanera,
  startpunkt = null,
  destination = null,
  onSparaLinje,
  borja = null,
  ritaDag = null,
  ritaMal = null,
  onRitad,
}: {
  dagar: readonly Etappdag[]
  /** Linjerna för dagarna som är planerade efter en led. De visas bara, och får aldrig bli punkter i en ritad linje. */
  ledlinjer: readonly Dagslinje[]
  /** Öppnar Planera efter leden för leden som är markerad. */
  onPlanera: (led: string) => void
  /** Turens startpunkt och destination, för att zooma till orten när man börjar rita utan linjer. */
  startpunkt?: string | null
  destination?: string | null
  kanAndra: boolean
  /** Turens antal dagar är inte bestämt, så det blir så många som i GPX-filen. */
  dagarnaFoljer: boolean
  /** Sparar dagens linje (null tar bort den). km sätts bara när dagen saknar sträcka. */
  onSparaLinje: (dag: number, linje: Punkt[] | null, varden?: { km?: number; fran?: string; till?: string }) => Promise<boolean>
  /** Vad kartan öppnas med på en ny tur: leden eller platsen man sökte fram, eller att man ritar första dagen. */
  borja?: { led?: Ledpost; plats?: Plats; rita?: true; gpx?: true } | null
  /** Dagen man kom hit för att rita. onRitad anropas när den är sparad eller man avbryter. */
  ritaDag?: number | null
  /** Stugan man ritar vägen till, när det är en annan än dagens. */
  ritaMal?: { fran: string | null; ort: string; fokus: Punkt[]; onSpara: (linje: Punkt[]) => Promise<boolean> } | null
  onRitad?: () => void
}) {
  const kallor = useMemo(() => kartkallor(import.meta.env.VITE_THUNDERFOREST_KEY), [])
  const linjer = useMemo(() => dagslinjer(dagar), [dagar])
  const visade = useMemo(() => allaDagslinjer(linjer, ledlinjer), [linjer, ledlinjer])
  const [kalla, setKalla] = useState<Kartkalla>(() => forvaldKalla(kallor, linjer.map((l) => l.linje)))
  const [detaljerad, setDetaljerad] = useState(false)
  const [lager, setLager] = useState<ReadonlySet<Lagertyp>>(() => lasLagerval(() => window.localStorage))
  // Leden som är markerad på kartan, från sökningen eller när man trycker på den.
  const [led, setLed] = useState<Ledpost | null>(borja?.led ?? null)
  const ledplan = useLedplan(kanAndra ? (led?.namn ?? null) : null).lage
  const [ritar, setRitar] = useState<number | null>(borja?.rita ? 1 : ritaDag)
  const [utkast, setUtkast] = useState<Punkt[]>([])
  // Utkastet före varje ändring, för Ångra. Börjar om för varje dag man ritar.
  const [historik, setHistorik] = useState<Punkt[][]>([])
  const andra = (ny: Punkt[]) => {
    setHistorik((h) => [...h, utkast])
    setUtkast(ny)
  }
  const borjaMed = (punkter: Punkt[]) => {
    setHistorik([])
    setUtkast(punkter)
  }
  const [valdDag, setValdDag] = useState<number>(dagar[0]?.dag ?? 1)
  const [sparar, setSparar] = useState(false)
  // Vad kartan visar. Varje gång n ökar flyttar kartan sig: till fokus, eller till alla linjer när fokus är tomt.
  const [vy, setVy] = useState<{ n: number; fokus: Punkt[] | null; text: string | null }>(() => ({
    n: 0,
    fokus: borja?.led ? ledram(borja.led) : borja?.plats ? [borja.plats.punkt] : ritaMal ? ritaMal.fokus : ritaDag !== null ? ritfokus(visade, ritaDag) : null,
    text: borja?.plats ? platstext(borja.plats) : null,
  }))
  // Orten man senast valde i sökningen. Kartan börjar där när man ritar en dag som inte har något att visa.
  const [valdPlats, setValdPlats] = useState<Plats | null>(borja?.plats ?? null)
  const visa = (fokus: Punkt[] | null, text: string | null = null) => setVy((v) => ({ n: v.n + 1, fokus, text }))
  // Platserna för dagen man ritar.
  const [namn, setNamn] = useState({ fran: borja?.rita ? (startpunkt ?? '').trim().slice(0, MAX_TEXT) : '', till: '' })
  const [sparfel, setSparfel] = useState(false)
  const [gpx, setGpx] = useState<GpxLage | null>(null)
  const [gpxSparar, setGpxSparar] = useState<string | null>(null)
  const [gpxFel, setGpxFel] = useState<string | null>(null)
  const filfalt = useRef<HTMLInputElement>(null)
  // Dagen efter den sista går också att rita, och då blir turen en dag längre.
  const ritbara = useMemo((): readonly Etappdag[] => {
    const ny = nyDag(dagar)
    return ny ? [...dagar, ny] : dagar
  }, [dagar])
  const gpxAntal = gpx?.antal ?? null
  const vandringsdagar = useMemo(
    () => (gpxAntal === null ? dagar.filter((d) => !d.efterTuren) : Array.from({ length: gpxAntal }, (_, i): Etappdag => dagar.find((d) => d.dag === i + 1) ?? { dag: i + 1, etapp: null, efterTuren: false })),
    [dagar, gpxAntal],
  )
  const forslag = useMemo(
    () =>
      gpx
        ? gpxDagar(
            gpx.led,
            gpx.slut,
            vandringsdagar.map((d) => d.dag),
          )
        : [],
    [gpx, vandringsdagar],
  )
  const forslagslinjer = useMemo(
    () => forslag.flatMap((f) => {
      const dag = vandringsdagar.find((d) => d.dag === f.dag)
      return dag ? [{ dag, linje: f.linje }] : []
    }),
    [forslag, vandringsdagar],
  )

  async function lasFil(e: ChangeEvent<HTMLInputElement>) {
    const fil = e.target.files?.[0]
    e.target.value = ''
    if (!fil) return
    setGpxFel(null)
    if (fil.size > MAX_GPX_BYTE) {
      setGpxFel('Filen är för stor. Den får vara högst 20 MB.')
      return
    }
    let text: string
    try {
      text = await fil.text()
    } catch {
      setGpxFel('Det gick inte att läsa filen.')
      return
    }
    const r = lasGpx(text)
    if (!r.ok) {
      setGpxFel(r.fel)
      return
    }
    const led = slaIhop(r.delar)
    // Är antalet dagar inte bestämt blir det en dag per del i filen, eller lagom långa dagar.
    const antal = !dagarnaFoljer ? null : r.delar.length > 1 && r.delar.length <= MAX_DAGAR ? r.delar.length : forvaldaDagar(linjeKm(led), null)
    const dagantal = antal ?? vandringsdagar.length
    setGpx((g) => ({
      filnamn: fil.name,
      nummer: (g?.nummer ?? 0) + 1,
      led,
      antal,
      slut: dagsslut(r.delar, dagantal),
      enPerDag: r.delar.length === dagantal,
      flyttar: null,
      ersattKm: false,
    }))
  }

  function flyttaDagsslut(p: Punkt) {
    setGpx((g) => {
      if (!g || g.flyttar === null) return g
      const [fran, till] = flyttbart(g.slut, g.flyttar, g.led.length)
      const slut = [...g.slut]
      slut[g.flyttar] = narmasteIndex(g.led, p, fran, till)
      return { ...g, slut, flyttar: null }
    })
  }

  async function sparaGpx() {
    if (!gpx) return
    setGpxFel(null)
    const platser = await hamtaPlatser().catch(() => [])
    for (const [i, f] of forslag.entries()) {
      setGpxSparar(`Sparar dag ${i + 1} av ${forslag.length} …`)
      const etapp = vandringsdagar.find((d) => d.dag === f.dag)?.etapp
      const km = f.km !== null && (gpx.ersattKm || kmFran(etapp?.km) === null) ? f.km : undefined
      // Ligger en stuga eller en ort där dagen börjar eller slutar får dagen de namnen, om inget redan står där.
      const [fran, till] = [f.linje[0], f.linje[f.linje.length - 1]].map((p) => platsVidPunkt(platser, p)?.ort)
      const ok = await onSparaLinje(f.dag, forenkla(f.linje), { ...(km !== undefined && { km }), ...(fran && !etapp?.fran && { fran }), ...(till && !etapp?.till && { till }) })
      if (!ok) {
        setGpxSparar(null)
        setGpxFel(
          i === 0
            ? 'Det gick inte att spara. Kontrollera uppkopplingen och försök igen.'
            : `Dag ${forslag[i].dag} och dagarna efter sparades inte. Kontrollera uppkopplingen och försök igen.`,
        )
        return
      }
    }
    setGpxSparar(null)
    setGpx(null)
    visa(null)
  }

  async function borjaRita(dag: number) {
    // Ligger en dag som följer en led emellan börjar dagen inte där den senast ritade slutade.
    const forraRitad = linjer.findLast((l) => l.dag.dag < dag)
    const ledEmellan = ledlinjer.some((l) => l.dag.dag < dag && l.dag.dag > (forraRitad?.dag.dag ?? 0))
    borjaMed(ledEmellan && !linjer.some((l) => l.dag.dag === dag) ? [] : startutkast(linjer, dag))
    const i = ritbara.findIndex((d) => d.dag === dag)
    const { fran, till } = etappfalt(ritbara[i]?.etapp ?? null, ritbara[i - 1]?.etapp ?? null, dag === 1 ? startpunkt : null)
    setNamn({ fran, till })
    setRitar(dag)
    setSparfel(false)
    const fokus = ritfokus(visade, dag)
    // Kom man hit för att rita dagen visar kartan den redan.
    if (fokus || ritaMal) return dag === ritaDag ? undefined : visa(fokus)
    // Har dagen inget att visa: orten man sökte fram, annars dagens Från, startpunkten eller destinationen.
    if (valdPlats) return visa([valdPlats.punkt], platstext(valdPlats))
    const fraga = platsfraga(dagar.find((d) => d.dag === dag)?.etapp?.fran, startpunkt, destination)
    if (!fraga) return
    const plats = await sokPlats(fraga)
    if (plats) visa([plats.punkt], platstext(plats))
  }

  // Ritar man den sista dagen går det att fortsätta med en ny.
  const nastaAttRita = ritar === null ? null : dagenEfter(dagar, ritar)

  async function spara(linje: Punkt[] | null, vidare = false) {
    if (ritar === null) return
    if (ritaMal && linje) {
      setSparar(true)
      setSparfel(false)
      const ok = await ritaMal.onSpara(linje)
      setSparar(false)
      if (!ok) return setSparfel(true)
      return onRitad?.()
    }
    const dag = dagar.find((d) => d.dag === ritar)
    setSparar(true)
    setSparfel(false)
    const gammal = linjer.find((l) => l.dag.dag === ritar)
    const nu = kmFran(dag?.etapp?.km)
    let km: number | undefined
    // Följde dagen en led gällde sträckan leden, så den nya vägen får sin egen. Och tvärtom när linjen tas bort.
    if (linje) km = kmMedLinje(linje, ledlinjer.some((l) => l.dag.dag === ritar) ? null : nu, gammal?.linje ?? null)
    else if (gammal && dag?.etapp?.led && nu === kmForLinje(gammal.linje)) km = (await kmLangsLeden(dagar, gammal)) ?? undefined
    const [fran, till] = [namn.fran.trim(), namn.till.trim()]
    // Dagarna intill som satt ihop med punkten man flyttade följer med. De sparas först, så att ett nytt försök efter ett
    // fel fortfarande vet vad som återstår.
    let ok = true
    for (const g of linje ? foljandeLinjer(linjer, ritar, linje) : []) {
      const granne = linjer.find((l) => l.dag.dag === g.dag)!
      const grannkm = kmMedLinje(g.linje, kmFran(granne.dag.etapp?.km), granne.linje)
      ok = ok && (await onSparaLinje(g.dag, g.linje, grannkm === undefined ? {} : { km: grannkm }))
    }
    ok = ok && (await onSparaLinje(ritar, linje, linje ? { ...(km !== undefined && { km }), ...(fran && fran !== dag?.etapp?.fran && { fran }), ...(till && till !== dag?.etapp?.till && { till }) } : km !== undefined ? { km } : {}))
    setSparar(false)
    if (!ok) {
      setSparfel(true)
      return
    }
    const nasta = nastaAttRita
    if (nasta) setValdDag(nasta.dag)
    if (linje && vidare && nasta) {
      // Nästa dag börjar där den här slutar.
      const slut = linje[linje.length - 1]
      const { fran, till: dit } = etappfalt(nasta.etapp, null)
      setRitar(nasta.dag)
      const nastaLinje = foljandeLinjer(linjer, ritar, linje).find((g) => g.dag === nasta.dag)?.linje ?? linjer.find((l) => l.dag.dag === nasta.dag)?.linje.slice()
      borjaMed(nastaLinje ?? [slut])
      setNamn({ fran: fran || till, till: dit })
      return visa([slut])
    }
    setRitar(null)
    borjaMed([])
    if (ritaDag !== null) return onRitad?.()
    visa(null)
  }

  const valId = useId()
  const oppna = useEffectEvent(() => {
    if (ritaDag !== null) return void Promise.resolve(ritaDag).then(borjaRita)
    const fraga = borja?.rita && platsfraga(null, startpunkt, destination)
    if (fraga) void sokPlats(fraga).then((plats) => plats && visa([plats.punkt], platstext(plats)))
  })
  useEffect(() => oppna(), [])
  const ritdag = dagar.find((d) => d.dag === ritar)
  const hadeLinje = ritar !== null && linjer.some((l) => l.dag.dag === ritar)

  return (
    <Sektion
      rubrik="Karta"
      atgard={
        <div className="flex flex-wrap items-center gap-2">
          {detaljerad && kallor.length > 1 && <div className="flex gap-1" role="group" aria-label="Karta över">
            {kallor.map((k) => (
              <Button key={k.nyckel} variant={k.nyckel === kalla.nyckel ? 'outline' : 'ghost'} aria-pressed={k.nyckel === kalla.nyckel} onClick={() => setKalla(k)}>
                {k.namn}
              </Button>
            ))}
          </div>}
          <Segmentval aria-label="Karta" segment={KARTOR} vald={detaljerad ? 'detaljerad' : 'terrang'} onValj={(v) => setDetaljerad(v === 'detaljerad')} className="w-56" />
        </div>
      }
    >
      <div className="space-y-3">
        <Kartvy
          linjer={gpx ? forslagslinjer : visade}
          kalla={detaljerad ? kalla : null}
          ritar={gpx ? null : ritar}
          utkast={utkast}
          onKlick={
            ritar !== null
              ? (p) => utkast.length < MAX_PUNKTER && andra([...utkast, p])
              : gpx?.flyttar !== null && gpx?.flyttar !== undefined
                ? flyttaDagsslut
                : undefined
          }
          onTaBortPunkt={ritar !== null ? (i) => andra(utkast.filter((_, j) => j !== i)) : undefined}
          onFlyttaPunkt={ritar !== null ? (i, p) => andra(utkast.map((q, j) => (j === i ? p : q))) : undefined}
          omradeNyckel={gpx ? `gpx-${gpx.nummer}` : `${vy.n}-${ledlinjer.length > 0 && vy.fokus === null}`}
          fokus={gpx ? null : vy.fokus}
          lager={lager}
          led={led}
          onLed={async (namn) => {
            const alla = await hamtaLeder().catch(() => [])
            const traff = alla.find((l) => l.namn === namn)
            if (traff) setLed(traff)
          }}
          className={ritar !== null || gpx ? 'h-[70vh] max-h-[40rem] min-h-80' : 'h-80 sm:h-[26rem]'}
        />
        {led && (
          <div className="flex items-center justify-between gap-3 rounded-ruta bg-primary-soft py-1 pr-1 pl-4">
            <p className="min-w-0 text-sm" role="status">
              <span className="font-semibold break-words">{led.namn}</span>
              <span className="text-muted-foreground"> är markerad ({landText(led.land)})</span>
            </p>
            <IkonKnapp etikett={`Ta bort markeringen av ${led.namn}`} onClick={() => setLed(null)}>
              <X className="size-4" aria-hidden />
            </IkonKnapp>
          </div>
        )}
        {led && ritar === null && !gpx && ledplan?.lage === 'klar' && (
          <Button className="w-full sm:w-auto" onClick={() => onPlanera(led.namn)}>
            <Route className="size-4" aria-hidden />
            Planera efter leden
          </Button>
        )}
        {led && ledplan?.lage === 'delas-inte' && <p className="text-sm text-muted-foreground">{DELAS_INTE}</p>}
        {!borja?.gpx && (
          <Kartlagerval
            val={lager}
            onAndra={(v) => {
              setLager(v)
              sparaLagerval(() => window.localStorage, v)
            }}
          />
        )}
        {vy.text && <p className="text-sm text-muted-foreground">{vy.text}</p>}
        {!gpx && !borja?.gpx && ritaDag === null && (
          <OrtSok
            onValjLed={(l) => {
              setLed(l)
              visa(ledram(l))
            }}
            onValj={(p) => {
              setValdPlats(p)
              visa([p.punkt], platstext(p))
            }}
          />
        )}
        {detaljerad && kallor.length === 1 && <p className="text-sm text-muted-foreground">Kartbilden visar bara Norge i detalj. Linjerna går att rita överallt.</p>}
        {visade.length === 0 && ritar === null && !gpx && !borja?.gpx && (
          <p className="text-sm text-muted-foreground">
            {kanAndra ? 'Sök fram en led för att få ett förslag dag för dag, eller välj en dag och tryck ut den på kartan.' : 'Ingen dag är ritad på kartan än.'}
          </p>
        )}
        {kanAndra && gpx && (
          <GpxPanel
            lage={gpx}
            dagar={vandringsdagar}
            forslag={forslag}
            sparar={gpxSparar}
            fel={gpxFel}
            onAndra={setGpx}
            onSpara={sparaGpx}
            onAvbryt={() => {
              setGpx(null)
              setGpxFel(null)
            }}
          />
        )}
        {kanAndra && ritar === null && !gpx && !borja?.gpx && (
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1 space-y-1">
              <label htmlFor={valId} className="text-sm font-medium">
                Rita en dag
              </label>
              <Select id={valId} value={valdDag} onChange={(e) => setValdDag(Number(e.target.value))}>
                {ritbara.map((d) => (
                  <option key={d.dag} value={d.dag}>
                    {`Dag ${d.dag}${etapprubrik(d.etapp) ? `: ${etapprubrik(d.etapp)}` : dagar.some((x) => x.dag === d.dag) ? '' : ' (ny dag)'}${linjer.some((l) => l.dag.dag === d.dag) ? ' (ritad)' : ''}`}
                  </option>
                ))}
              </Select>
            </div>
            <Button variant="outline" onClick={() => borjaRita(valdDag)}>
              {linjer.some((l) => l.dag.dag === valdDag) ? 'Ändra linjen' : 'Rita'}
            </Button>
          </div>
        )}
        {kanAndra && ritar === null && !gpx && (
          <div className="space-y-1">
            {/* Filfältet är dolt och öppnas av knappen. Filen läses här och laddas aldrig upp. */}
            <input ref={filfalt} type="file" accept=".gpx,application/gpx+xml" className="sr-only" tabIndex={-1} aria-hidden onChange={lasFil} />
            <Button variant="outline" onClick={() => filfalt.current?.click()}>
              Importera GPX
            </Button>
            <p className="text-sm text-muted-foreground">Har ni leden som GPX-fil, till exempel från en kartapp eller en klocka, fördelas den på dagarna.</p>
            {gpxFel && <p className="text-sm font-semibold text-accent-strong">{gpxFel}</p>}
          </div>
        )}
        {kanAndra && ritar !== null && (
          <div className="space-y-3 rounded-ruta border border-border p-3">
            <div>
              <p className="font-semibold">
                Dag {ritar}
                {ritaMal ? `: ${ritaMal.fran ? `${ritaMal.fran} till ` : ''}${ritaMal.ort}` : ritdag && etapprubrik(ritdag.etapp) ? `: ${etapprubrik(ritdag.etapp)}` : ''}
              </p>
              <p className="text-sm text-muted-foreground">Tryck på kartan längs leden, i ordning. Sista punkten är där ni sover. Blev det fel, dra punkten dit den ska. Högerklicka på den, eller håll fingret stilla på den, för att ta bort den.{!detaljerad && ' Välj Detaljerad ovanför kartan för att se vägar och stigar.'}</p>
            </div>
            {!ritaMal && <div className="grid grid-cols-1 gap-3 min-[28rem]:grid-cols-2">
              {(['fran', 'till'] as const).map((k) => (
                <div key={k} className="space-y-1">
                  <label htmlFor={`${valId}-${k}`} className="block text-sm font-medium">
                    {k === 'fran' ? 'Från' : 'Till'}
                  </label>
                  <Input id={`${valId}-${k}`} maxLength={MAX_TEXT} value={namn[k]} onChange={(e) => setNamn((n) => ({ ...n, [k]: e.target.value }))} placeholder={k === 'fran' ? 'T.ex. parkeringen' : 'T.ex. stugan'} />
                </div>
              ))}
            </div>}
            <p className={cn('text-sm', utkast.length < MIN_PUNKTER && 'text-muted-foreground')} aria-live="polite">
              {utkast.length === 0
                ? 'Inga punkter än.'
                : `${utkast.length} ${utkast.length === 1 ? 'punkt' : 'punkter'}${utkast.length >= MIN_PUNKTER ? `, ${kmText(Math.round(linjeKm(utkast) * 10) / 10)} längs linjen` : ''}`}
              {utkast.length >= MAX_PUNKTER && ` Högst ${MAX_PUNKTER} punkter.`}
            </p>
            {utkast.length >= MIN_PUNKTER && <UtanforLed linje={utkast} />}
            {sparfel && <p className="text-sm font-semibold text-accent-strong">Det gick inte att spara. Kontrollera uppkopplingen och försök igen.</p>}
            <div className="flex flex-wrap gap-2">
              <Button disabled={sparar || utkast.length < MIN_PUNKTER} onClick={() => spara(utkast)}>
                Spara linjen
              </Button>
              {nastaAttRita && ritaDag === null && (
                <Button variant="outline" disabled={sparar || utkast.length < MIN_PUNKTER} onClick={() => spara(utkast, true)}>
                  Spara och rita dag {ritar + 1}
                </Button>
              )}
              <Button
                variant="outline"
                disabled={sparar || (utkast.length === 0 && historik.length === 0)}
                onClick={() => {
                  // Utan något att ångra, som i en sparad linje, tas den sista punkten bort.
                  if (historik.length === 0) return andra(utkast.slice(0, -1))
                  setUtkast(historik[historik.length - 1])
                  setHistorik((h) => h.slice(0, -1))
                }}
              >
                {historik.length === 0 && utkast.length > 0 ? 'Ta bort sista punkten' : 'Ångra'}
              </Button>
              {hadeLinje && (
                <Button variant="outline" disabled={sparar} onClick={() => spara(null)}>
                  Ta bort linjen
                </Button>
              )}
              <Button
                variant="ghost"
                disabled={sparar}
                onClick={() => {
                  setRitar(null)
                  borjaMed([])
                  setSparfel(false)
                  if (ritaDag !== null) onRitad?.()
                }}
              >
                Avbryt
              </Button>
            </div>
          </div>
        )}
      </div>
    </Sektion>
  )
}
