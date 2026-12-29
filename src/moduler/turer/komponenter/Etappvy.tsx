import { ArrowLeft, ArrowRight, ExternalLink, Pencil, Plus, Route } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Skelett } from '@/components/app/Laddar'
import { Button } from '@/components/ui/button'
import { textlankStil } from '@/components/ui/knappStil'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { useFokusTillbaka } from '@/hooks/useFokusTillbaka'
import { EtappFormular } from '@/moduler/turer/komponenter/EtappFormular'
import { Hojdkurva, Minikurva } from '@/moduler/turer/komponenter/Hojdkurva'
import type { sparaEtapp } from '@/moduler/turer/hookar/useEtapper'
import { useHojdprofiler } from '@/moduler/turer/hookar/useHojdprofiler'
import { arPlanerad, bokningslage, BOKNINGSTEXT, etapprubrik, kmFran, kmText, nattText, type Etappdag, type Etappsumma } from '@/moduler/turer/logik/etapper'
import { kurvskala, lasMerOm, punktPaDagen, turrubrik, turstracka, turtext } from '@/moduler/turer/logik/etappvy'
import type { Dagslinje, Punkt } from '@/moduler/turer/logik/karta'
import { helaProfilen, hojdText, type Hojdprofil } from '@/moduler/turer/logik/ledhojd'
import { dagensDatum } from '@/lib/datum'
import { uppraknade } from '@/lib/texter'
import type { Tur } from '@/lib/typer'
import { cn } from '@/lib/utils'

// Leaflet är stort, så kartan laddas för sig.
const Etappkartvy = lazy(() => import('@/moduler/turer/komponenter/Etappkartvy').then((m) => ({ default: m.Etappkartvy })))

/** Så länge glider den förra dagen ut innan nästa kommer in, i ms. */
const UT_MS = 130

const TAL = 'font-heading font-semibold tracking-tight whitespace-nowrap tabular-nums'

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
  onAndraRutten,
  onSpara,
  onTaBort,
}: {
  tur: Tur
  dagar: readonly Etappdag[]
  linjer: readonly Dagslinje[]
  summa: Etappsumma
  kanAndra: boolean
  onAndraRutten: () => void
  onSpara: (dag: number, varden: Parameters<typeof sparaEtapp>[2]) => Promise<boolean>
  onTaBort: (id: string) => Promise<boolean>
}) {
  const param = useDetaljParam('dag')
  const vald = dagar.find((d) => String(d.dag) === param.id)?.dag ?? null
  const profiler = useHojdprofiler(linjer)
  const [andel, setAndel] = useState<number | null>(null)
  // Dagen i formuläret. Byter man dag stängs det.
  const [andrar, setAndrar] = useState<number | null>(null)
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
    if (dag === null) param.stang()
    else if (vald === null) param.oppna(String(dag))
    else param.byt(String(dag))
  }

  const steg = (n: 1 | -1) => dagar[dagar.findIndex((d) => d.dag === vald) + n]
  const tangent = useEffectEvent((e: KeyboardEvent) => {
    const i = e.target instanceof HTMLElement ? e.target : null
    if (vald === null || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || i?.closest('input, textarea, select, dialog, [role=slider]')) return
    if (e.key === 'Escape') valj(null)
    else if (e.key === 'ArrowRight' && steg(1)) valj(steg(1).dag)
    else if (e.key === 'ArrowLeft' && steg(-1)) valj(steg(-1).dag)
  })
  useEffect(() => {
    const lyssna = (e: KeyboardEvent) => tangent(e)
    window.addEventListener('keydown', lyssna)
    return () => window.removeEventListener('keydown', lyssna)
  }, [])

  const namn = useCallback((dag: number) => dagar.find((d) => d.dag === dag)?.etapp?.till ?? null, [dagar])
  const medProfil = useMemo(() => linjer.filter((l) => profiler.has(l.dag.dag)), [linjer, profiler])
  // Saknar någon dag höjder skulle summan bli för låg, så då visas inga höjdmeter för hela turen.
  const planerade = dagar.filter((d) => !d.efterTuren && arPlanerad(d.etapp))
  const delar = planerade.flatMap((d) => profiler.get(d.dag) ?? [])
  const hela = delar.length > 1 && delar.length === planerade.length ? helaProfilen(delar) : null
  const skala = useMemo(() => {
    const alla = [...profiler.values()]
    return alla.length > 0 ? kurvskala({ lagst: Math.min(...alla.map((p) => p.lagst)), hogst: Math.max(...alla.map((p) => p.hogst)) }) : null
  }, [profiler])

  /** Punkten på kartan för en plats i höjdkurvan. */
  const prick = ((): Punkt | null => {
    if (andel === null) return null
    if (vald !== null) {
      const l = linjer.find((l) => l.dag.dag === vald)
      return l ? punktPaDagen(l, andel) : null
    }
    let kvar = andel * medProfil.reduce((s, l) => s + profiler.get(l.dag.dag)!.langd, 0)
    for (const l of medProfil) {
      const { langd } = profiler.get(l.dag.dag)!
      if (kvar <= langd || l === medProfil.at(-1)) return punktPaDagen(l, kvar / langd)
      kvar -= langd
    }
    return null
  })()

  const lasMer = lasMerOm(dagar)
  const lank = lasMer && (
    <a href={lasMer.adress} target="_blank" rel="noopener noreferrer" className={textlankStil}>
      Läs mer om leden hos {lasMer.namn}
      <ExternalLink className="size-4 shrink-0" aria-hidden />
      <span className="sr-only">(öppnas i ny flik)</span>
    </a>
  )
  const visadDag = dagar.find((d) => d.dag === visad.dag)
  const visadLinje = linjer.find((l) => l.dag.dag === visad.dag)

  return (
    <div ref={topp} className="scroll-mt-4 space-y-8 lg:space-y-10">
      <div className="lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-7">
        <Suspense fallback={<Skelett className="-mx-4 h-110 sm:mx-0 sm:rounded-yta lg:h-160" />}>
          <Etappkartvy
            linjer={linjer}
            vald={vald}
            onVald={valj}
            prick={prick}
            namn={namn}
            start={linjer[0]?.dag.etapp?.fran ?? null}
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
              igar={dagar[dagar.indexOf(visadDag) - 1]?.etapp ?? null}
              tur={tur}
              linje={visadLinje}
              profil={profiler.get(visadDag.dag) ?? null}
              lank={lank}
              kanAndra={kanAndra}
              andrar={andrar === visadDag.dag}
              onAndra={(a) => setAndrar(a ? visadDag.dag : null)}
              onSpara={async (varden) => {
                const ok = await onSpara(visadDag.dag, varden)
                if (ok) setAndrar(null)
                return ok
              }}
              onTaBort={async (id) => {
                const ok = await onTaBort(id)
                if (ok) setAndrar(null)
                return ok
              }}
              onAndel={setAndel}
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
                {hela && <Hojdmeter profil={hela} />}
              </div>
              {hela && (
                <div>
                  <Hojdkurva profil={hela} dagar={planerade.map((d, i) => ({ dag: d.dag, langd: delar[i].langd }))} onAndel={setAndel} />
                </div>
              )}
              <p className="mt-3 text-pretty">{turtext(linjer, profiler, summa.langsta)}</p>
              <Bokningar summa={summa} dagar={dagar} />
              {summa.utanKm > 0 && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {summa.utanKm === 1 ? 'En dag saknar sträcka' : `${summa.utanKm} dagar saknar sträcka`} och räknas inte in.
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
                {lank}
                {kanAndra && (
                  <Button variant="outline" onClick={onAndraRutten}>
                    <Route className="size-4" aria-hidden />
                    Ändra rutten
                  </Button>
                )}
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
              vald={d.dag === vald}
              profil={profiler.get(d.dag) ?? null}
              skala={skala}
              onVald={() => {
                valj(d.dag)
                const lugn = window.matchMedia('(prefers-reduced-motion: reduce)').matches
                topp.current?.scrollIntoView({ behavior: lugn ? 'instant' : 'smooth' })
              }}
            />
          ))}
        </ol>
        {medProfil.length > 0 && (
          <p className="mt-3 text-sm text-muted-foreground">
            Höjdmetrarna är ungefärliga och uträknade ur Copernicus höjdmodell.{medProfil.length < linjer.length && ' De finns för dagar som är planerade efter en led.'}
          </p>
        )}
      </section>
    </div>
  )
}

function Hojdmeter({ profil }: { profil: Hojdprofil }) {
  return (['upp', 'ner'] as const).map((k) => (
    <p key={k} className="whitespace-nowrap">
      <span className="sr-only">ungefär </span>
      <span className={cn(TAL, 'text-2xl')}>{hojdText(profil[k])}</span> <span className="text-muted-foreground">{k}</span>
    </p>
  ))
}

/** Vilka nätter som inte är bokade, och vilka som inte går att boka. Bara när det finns något att säga. */
function Bokningar({ summa, dagar }: { summa: Etappsumma; dagar: readonly Etappdag[] }) {
  const garInte = dagar.filter((d) => !d.efterTuren && bokningslage(d.etapp) === 'gar-inte').map((d) => d.dag)
  const lista = (tal: readonly number[]) => `${tal.length === 1 ? 'dag' : 'dagarna'} ${uppraknade(tal.map(String))}`
  if (summa.obokade.length === 0 && garInte.length === 0) return null
  return (
    <div className="mt-4 rounded-ruta bg-primary-soft px-4 py-3">
      {summa.obokade.length > 0 && <p className="font-semibold">Inte bokat: {lista(summa.obokade)}</p>}
      {garInte.length > 0 && <p className="text-pretty">Går inte att boka i förväg: {lista(garInte)}</p>}
    </div>
  )
}

function Dagpanel({
  dag,
  igar,
  tur,
  linje,
  profil,
  lank,
  pilar,
  kanAndra,
  andrar,
  onAndra,
  onSpara,
  onTaBort,
  onAndel,
}: {
  dag: Etappdag
  igar: Etappdag['etapp']
  tur: Tur
  linje: Dagslinje | undefined
  profil: Hojdprofil | null
  lank: ReactNode
  pilar: ReactNode
  kanAndra: boolean
  andrar: boolean
  onAndra: (andrar: boolean) => void
  onSpara: (varden: Parameters<typeof sparaEtapp>[2]) => Promise<boolean>
  onTaBort: (id: string) => Promise<boolean>
  onAndel: (andel: number | null) => void
}) {
  const { etapp } = dag
  const knapp = useRef<HTMLButtonElement>(null)
  useFokusTillbaka(andrar, () => knapp.current)
  const km = kmFran(etapp?.km)
  const datum = dag.efterTuren ? null : dagensDatum(tur.avresa, dag.dag)
  const texter = linje?.lage?.texter ?? []
  const planerad = arPlanerad(etapp)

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
          {etapp?.till && etapp.fran && <p className="mt-0.5 text-muted-foreground">från {etapp.fran}</p>}
        </div>
        {pilar}
      </div>
      {andrar ? (
        <div className="mt-4">
          <EtappFormular dag={dag} igar={igar} start={dag.dag === 1 ? tur.startpunkt : null} onSpara={onSpara} onTaBort={onTaBort} onAvbryt={() => onAndra(false)} />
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
          <Natt etapp={etapp} />
          {etapp?.notering && <p className="mt-3 border-l-2 border-border pl-3 break-words whitespace-pre-line text-muted-foreground">{etapp.notering}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
            {kanAndra && (
              <Button ref={knapp} variant="outline" onClick={() => onAndra(true)}>
                {etapp ? <Pencil className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
                {etapp ? 'Ändra dagen' : 'Planera dagen'}
              </Button>
            )}
            {lank}
          </div>
        </>
      )}
    </>
  )
}

function Natt({ etapp }: { etapp: Etappdag['etapp'] }) {
  if (!etapp || etapp.boende === 'ingen') return null
  const bokning = bokningslage(etapp)
  const rubrik = etapp.natt ? `Sov i ${etapp.natt}` : nattText(etapp)
  if (!rubrik) return null
  return (
    <div className="mt-4 rounded-ruta bg-primary-soft px-4 py-3">
      <p className="text-lg font-semibold break-words">{rubrik}</p>
      {bokning && <p className={cn(bokning === 'inte-bokad' && 'font-semibold text-accent-strong')}>{BOKNINGSTEXT[bokning]}</p>}
    </div>
  )
}

function Rad({ dag, vald, profil, skala, onVald }: { dag: Etappdag; vald: boolean; profil: Hojdprofil | null; skala: { lagst: number; hogst: number } | null; onVald: () => void }) {
  const km = kmFran(dag.etapp?.km)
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
        <span className="font-semibold break-words">{etapprubrik(dag.etapp) ?? (arPlanerad(dag.etapp) ? 'Utan plats' : 'Inte planerad')}</span>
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
