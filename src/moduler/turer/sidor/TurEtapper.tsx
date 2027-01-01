import { ArrowLeft, Pencil, Plus } from 'lucide-react'
import { Ikon } from '@/components/ikoner/Ikon'
import { lazy, Suspense, useCallback, useMemo, useRef, useState, type ComponentProps } from 'react'
import { useAngra } from '@/hooks/useAngra'
import { useFokusTillbaka } from '@/hooks/useFokusTillbaka'
import { Angrarad } from '@/components/app/Angrarad'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { useTur } from '@/moduler/turer/komponenter/turKontext'
import { VaderIEtapper } from '@/moduler/turer/komponenter/VaderIEtapper'
import { Button } from '@/components/ui/button'
import { textknappStil } from '@/components/ui/knappStil'
import { Nyckeltal } from '@/components/ui/nyckeltal'
import { Sektion } from '@/components/ui/sektion'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { useTurlinjer } from '@/moduler/turer/hookar/useTurrutt'
import { EtappFormular } from '@/moduler/turer/komponenter/EtappFormular'
import { Etappvy, type Ritmal } from '@/moduler/turer/komponenter/Etappvy'
import { KortaTuren, LaggTillDag, SammaVagTillbaka, StannaKvar, TaBortDag, type SparaTurandring } from '@/moduler/turer/komponenter/Vistelse'
import { Ledplanering } from '@/moduler/turer/komponenter/Ledplanering'
import { ValjLed, type Planval } from '@/moduler/turer/komponenter/ValjLed'
import { hamtaLeder } from '@/moduler/turer/hookar/hamtaKartlager'
import type { Plats } from '@/moduler/turer/hookar/sokPlats'
import { ledadress, tolkaLedadress } from '@/moduler/turer/logik/strackor'
import type { Ledpost } from '@/moduler/turer/logik/kartlager'
import type { Dagslinje } from '@/moduler/turer/logik/karta'
import { hamtaEtapper, sparaEtapp, sparaEtapper, sparaLinje, sparaTurdagar, sparaTurplatser, taBortDagar, taBortEtapp, useEtapper } from '@/moduler/turer/hookar/useEtapper'
import { dagensDatum } from '@/lib/datum'
import {
  antalDagar,
  dagarMedNyDag,
  bokningslage,
  BOKNINGSTEXT,
  etappandring,
  etappdagar,
  etapprubrik,
  etappsumma,
  kmFran,
  kmText,
  nattText,
  type Etappdag,
  type Etappsumma,
  type Etappvarden,
} from '@/moduler/turer/logik/etapper'
import { raderNu, ritaderader, tomRad, vandaPlatser, type Bytesrad } from '@/moduler/turer/logik/bytstuga'
import { dagrader, utanDag, type Turandring, type Vagval } from '@/moduler/turer/logik/dagval'
import { nyaTurdagar } from '@/moduler/turer/logik/ledplan'
import { kanAndra as rollKanAndra } from '@/moduler/turer/logik/roller'
import type { Tur } from '@/lib/typer'
import { cn } from '@/lib/utils'
import { uppraknade } from '@/lib/texter'

// Leaflet är stort, så kartan laddas först när etappsidan visas.
const EtappKarta = lazy(() => import('@/moduler/turer/komponenter/EtappKarta').then((m) => ({ default: m.EtappKarta })))

const EJ_SPARAT = 'Det gick inte att spara. Kontrollera uppkopplingen och försök igen.'

/** Dagsetapperna: summeringen och dag för dag var ni går, hur långt och var ni sover. Ägare och redigerare ändrar. */
export function TurEtapper() {
  const { tur, deltagare, minRoll, setTur } = useTur()
  const { lage, laddaOm } = useEtapper(tur.id)
  const kanAndra = rollKanAndra(minRoll)
  const [oppen, setOppen] = useState<number | null>(null)
  const ledparam = useDetaljParam('led')
  const dagparam = useDetaljParam('dag')
  // Hur man valde att börja på en tur utan etapper. null visar frågan Var ska ni gå?
  const [borjar, setBorjar] = useState<{ satt: Planval; led?: Ledpost; plats?: Plats } | null>(null)
  // Ökar när ett förslag har använts, så att kartan börjar om och visar de nya dagarna.
  const [forslagNr, setForslagNr] = useState(0)
  const etapper = lage.lage === 'klar' ? lage.etapper : null
  const dagar = useMemo(() => (etapper ? etappdagar(antalDagar(tur.dagar, etapper), etapper) : []), [tur.dagar, etapper])
  const { linjer, ledlinjer, laddar: ledernaLaddar } = useTurlinjer(dagar)
  // Etappvyn visas när någon dag har en linje. Ändra rutten öppnar kartan där man söker leder, ritar och läser in GPX.
  const [andrarRutten, setAndrarRutten] = useState(false)
  // Dagen man ritar från etappvyn. När den är sparad går man tillbaka dit.
  const [ritaDag, setRitaDag] = useState<number | null>(null)
  const [ritmal, setRitmal] = useState<Ritmal | null>(null)
  const taBort = useCallback(
    async (id: string) => {
      const ok = await taBortEtapp(id)
      if (ok) await laddaOm()
      return ok
    },
    [laddaOm],
  )

  const angra = useAngra()
  /** Sparar flera dagar på en gång: ett byte av stuga, en vänd tur eller dagar som flyttas. Det går att ångra. */
  const sparaRader = async (rader: Bytesrad[], text: string, vander = false, { dagar: antal, taBort: bort = [] }: Partial<Turandring> = {}): Promise<string | null> => {
    const fore = raderNu(dagar, rader)
    // Någon annan kan ha ändrat dagarna medan bytet var öppet, och det ska inte skrivas över.
    const senaste = await hamtaEtapper(tur.id)
    if (!senaste) return EJ_SPARAT
    const borta = raderNu(dagar, bort.map(tomRad))
    const nu = etappdagar(antalDagar(tur.dagar, senaste), senaste)
    if (JSON.stringify([raderNu(nu, rader), raderNu(nu, bort.map(tomRad))]) !== JSON.stringify([fore, borta])) {
      await laddaOm()
      return 'Någon annan har ändrat etapperna. Titta på dem och försök igen.'
    }
    const forut = { dagar: tur.dagar, ...(tur.hemkomst && { hemkomst: tur.hemkomst }) }
    const nya = antal ?? antalDagar(tur.dagar, [...senaste, ...rader])
    const andrat = nya !== tur.dagar ? nyaTurdagar(tur, nya) : null
    if (!(await sparaEtapper(tur.id, rader)) || !(await taBortDagar(tur.id, bort))) {
      await laddaOm()
      return EJ_SPARAT
    }
    if (andrat) {
      const ny = await sparaTurdagar(tur.id, andrat)
      if (!ny) {
        await tillbaka(rader, [...fore, ...borta])
        return EJ_SPARAT
      }
      setTur(ny)
    }
    const platser = vander ? vandaPlatser(tur, rader) : {}
    if (Object.keys(platser).length > 0) {
      const ny = await sparaTurplatser(tur.id, platser)
      if (ny) setTur(ny)
    }
    await laddaOm()
    angra.visa(text, async () => {
      if (andrat) {
        const ny = await sparaTurdagar(tur.id, forut)
        if (ny) setTur(ny)
      }
      await tillbaka(rader, [...fore, ...borta])
      if (Object.keys(platser).length > 0) {
        const ny = await sparaTurplatser(tur.id, { startpunkt: tur.startpunkt, destination: tur.destination })
        if (ny) setTur(ny)
      }
      await laddaOm()
    })
    return null
  }

  /** Lägger tillbaka dagarna som de var. Dagar som inte fanns förut tas bort igen. */
  const tillbaka = async (rader: readonly Bytesrad[], fore: readonly Bytesrad[]) => {
    const fanns = new Set(dagar.flatMap((d) => (d.etapp ? [d.dag] : [])))
    await sparaEtapper(tur.id, fore.filter((r) => fanns.has(r.dag)))
    await taBortDagar(tur.id, rader.map((r) => r.dag).filter((d) => !fanns.has(d)))
    await laddaOm()
  }

  const sparaAndring = ({ rader, ...resten }: Turandring, text: string) => sparaRader(rader, text, false, resten)

  /** Sparar hur man sover. Ett tryck går att trycka tillbaka, så Ångra visas bara när text säger något. */
  const sparaNatt = async (rader: Bytesrad[], text: string | null): Promise<string | null> => {
    if (text !== null || rader.length > 1) return sparaRader(rader, text ?? 'Nätterna är ändrade.')
    const [r] = rader
    if (!r) return null
    const { natt, boende, bokad } = r
    if (!(await sparaEtapp(tur.id, r.dag, { ...(natt !== (dagar.find((d) => d.dag === r.dag)?.etapp?.natt ?? null) && { natt }), boende, bokad }))) return EJ_SPARAT
    await laddaOm()
    return null
  }

  /** Turen blir så lång som etapperna, när antalet dagar inte är bestämt eller när man har planerat en dag till. */
  const foljEtapperna = async (dag: number): Promise<boolean> => {
    const antal = dagarMedNyDag(tur.dagar, etapper ?? [], dag)
    if (antal === tur.dagar) return true
    const ny = await sparaTurdagar(tur.id, nyaTurdagar(tur, antal))
    if (ny) setTur(ny)
    return ny !== null
  }

  const nyDagrad = kanAndra && <LaggTillDag dagar={dagar} efter={dagar.find((d) => !d.efterTuren && String(d.dag) === dagparam.id)?.dag ?? null} tur={tur} onSpara={sparaAndring} />

  /** Sparar dagen, och dagarna efter som hänger ihop med den. */
  const spara = async (dag: number, varden: Etappvarden, val: Vagval | null): Promise<string | null> => {
    const rader = dagrader(dagar, dag, varden, val)
    if (rader.length > 1) return sparaRader(rader, `Dag ${dag} är ändrad, och ${rader.length === 2 ? 'nästa dag' : 'dagarna efter'} följer med.`)
    const etapp = dagar.find((d) => d.dag === dag)?.etapp ?? null
    const [{ led, notering }] = rader
    const ok = await sparaEtapp(tur.id, dag, { ...etappandring({ ...varden, notering }, etapp), ...(led !== (etapp?.led ?? null) && { led }) })
    if (!ok || !(await foljEtapperna(dag))) return EJ_SPARAT
    await laddaOm()
    return null
  }

  // Medan lederna hämtas vet vi inte om det finns något att visa på kartan.
  if (lage.lage === 'laddar' || (lage.lage === 'klar' && ledernaLaddar && linjer.length === 0)) {
    return (
      <Laddar text="Hämtar etapperna" className="space-y-4">
        <Skelett className="h-110 rounded-yta lg:h-160" />
      </Laddar>
    )
  }
  if (lage.lage === 'fel') return <Laddfel vad="etapperna" onForsokIgen={laddaOm} />

  const summa = etappsumma(dagar)
  const vader = <VaderIEtapper avresa={tur.avresa} dagar={dagar} linjer={linjer} />

  if (linjer.length > 0 && !andrarRutten && !ledparam.id) {
    return (
      <div className="space-y-5">
        <Etappvy
          tur={tur}
          dagar={dagar}
          linjer={linjer}
          summa={summa}
          kanAndra={kanAndra}
          harHund={deltagare.some((d) => d.typ === 'hund')}
          onAndraRutten={() => {
            setOppen(null)
            setRitaDag(null)
            setAndrarRutten(true)
            window.scrollTo({ top: 0, behavior: 'instant' })
          }}
          onRitaDag={(dag, mal) => {
            setOppen(null)
            setRitaDag(dag)
            setRitmal(mal ?? null)
            setAndrarRutten(true)
            window.scrollTo({ top: 0, behavior: 'instant' })
          }}
          onSpara={spara}
          onTaBort={taBort}
          onSparaRader={sparaRader}
          onSparaAndring={sparaAndring}
          onSparaNatt={sparaNatt}
          angra={angra.text ? { text: angra.text, sekunder: angra.sekunder, onAngra: angra.angra } : null}
          nyDag={nyDagrad}
        />
        {vader}
        {angra.text && <Angrarad text={angra.text} sekunder={angra.sekunder} onAngra={angra.angra} />}
      </div>
    )
  }

  const ledplanering = ledparam.id && kanAndra && (
    <Ledplanering
      key={ledparam.id}
      {...tolkaLedadress(ledparam.id)}
      tur={tur}
      etapper={lage.etapper}
      onSparad={async (ny) => {
        if (ny) setTur(ny)
        await laddaOm()
        setForslagNr((n) => n + 1)
        setAndrarRutten(false)
      }}
      onAndrad={laddaOm}
      onKarta={async () => {
        const led = (await hamtaLeder().catch(() => [])).find((l) => l.namn === tolkaLedadress(ledparam.id ?? '').led)
        setBorjar({ satt: 'karta', led })
        setForslagNr((n) => n + 1)
        ledparam.stang()
      }}
      onStang={ledparam.stang}
    />
  )
  const tom = linjer.length === 0 && summa.planerade === 0
  if (tom && kanAndra && !borjar) {
    return (
      <>
        <ValjLed destination={tur.destination} onLed={(l, s) => ledparam.oppna(ledadress(l.namn, s?.fran, s?.till))} onPlats={(plats) => setBorjar({ satt: 'karta', plats })} onVal={(satt) => setBorjar({ satt })} />
        {ledplanering}
      </>
    )
  }

  if (tom && !kanAndra) return <TomtLage rubrik="Inga etapper än" text="Du är läsare. Ägare och redigerare planerar etapperna." />

  return (
    <div className="space-y-5">
      {tom && borjar && (
        <button type="button" className={textknappStil} onClick={() => setBorjar(null)}>
          <ArrowLeft className="size-4" aria-hidden />
          Välj ett annat sätt
        </button>
      )}
      {linjer.length > 0 && (
        <button type="button" className={textknappStil} onClick={() => {
          setRitaDag(null)
          setAndrarRutten(false)
        }}>
          <ArrowLeft className="size-4" aria-hidden />
          Visa etapperna på kartan
        </button>
      )}
      {!kanAndra && <p className="text-muted-foreground">Du är läsare. Ägare och redigerare planerar etapperna.</p>}
      {!tom && ritaDag === null && <Summering summa={summa} dagar={dagar.filter((d) => !d.efterTuren).length} />}
      {!(tom && borjar?.satt === 'sjalv') && <Suspense fallback={<Skelett className="h-80 rounded-yta sm:h-[26rem]" />}>
        <EtappKarta
          key={forslagNr}
          ritaDag={ritaDag}
          ritaMal={
            ritaDag !== null && ritmal
              ? {
                  fran: ritmal.rader[0]?.fran ?? null,
                  ort: ritmal.ort,
                  fokus: ritmal.fokus,
                  onSpara: async (linje) => {
                    const rader = ritaderader(ritmal.rader, linje)
                    // Har någon ändrat dagarna medan man ritade gäller inte raderna längre.
                    if (JSON.stringify(raderNu(dagar, rader)) !== JSON.stringify(raderNu(ritmal.dagar, rader))) return false
                    return (await sparaRader(rader, `Dag ${ritaDag} slutar nu i ${ritmal.ort}.`)) === null
                  },
                }
              : null
          }
          onRitad={() => {
            setRitaDag(null)
            setAndrarRutten(false)
            window.scrollTo({ top: 0, behavior: 'instant' })
          }}
          borja={tom && borjar ? { led: borjar.led, plats: borjar.plats, ...(borjar.satt === 'rita' && { rita: true }), ...(borjar.satt === 'gpx' && { gpx: true }) } : null}
          dagar={dagar}
          ledlinjer={ledlinjer}
          onPlanera={(led) => ledparam.oppna(led)}
          kanAndra={kanAndra}
          dagarnaFoljer={tur.dagar === null}
          startpunkt={tur.startpunkt}
          destination={tur.destination}
          onSparaLinje={async (dag, linje, varden) => {
            const ok = (await sparaLinje(tur.id, dag, linje, varden)) && (await foljEtapperna(dag))
            if (ok) {
              // Man ritar ofta flera dagar i rad, så kartan ligger kvar tills man själv går tillbaka.
              setAndrarRutten(true)
              await laddaOm()
            }
            return ok
          }}
        />
      </Suspense>}
      {ritaDag === null && vader}
      {ledplanering}
      {ritaDag === null && !(tom && borjar && borjar.satt !== 'sjalv') && <Sektion rubrik="Dag för dag" atgard={kanAndra && <div className="flex flex-wrap gap-2"><KortaTuren dagar={dagar} tur={tur} onSpara={sparaAndring} /><SammaVagTillbaka dagar={dagar} tur={tur} onSpara={sparaAndring} /></div>}>
        <ol>
          {dagar.map((d, i) => (
            <Dag
              key={d.dag}
              dag={d}
              dagar={dagar}
              linjer={linjer}
              tur={tur}
              onSparaAndring={sparaAndring}
              start={d.dag === 1 ? tur.startpunkt : null}
              sista={i === dagar.length - 1}
              datum={d.efterTuren ? null : dagensDatum(tur.avresa, d.dag)}
              kanAndra={kanAndra}
              oppen={oppen === d.dag}
              onOppna={() => setOppen(d.dag)}
              onStang={() => setOppen(null)}
              onSpara={async (varden, val) => {
                const fel = await spara(d.dag, varden, val)
                if (fel === null) {
                  // Man planerar ofta flera dagar i rad, så listan ligger kvar även när dagen syns på kartan.
                  setAndrarRutten(true)
                  setOppen(null)
                }
                return fel
              }}
              onTaBort={async (id) => {
                const ok = await taBort(id)
                if (ok) setOppen(null)
                return ok
              }}
            />
          ))}
        </ol>
        {nyDagrad}
      </Sektion>}
      {angra.text && <Angrarad text={angra.text} sekunder={angra.sekunder} onAngra={angra.angra} />}
    </div>
  )
}

function Summering({ summa, dagar }: { summa: Etappsumma; dagar: number }) {
  return (
    <div className="space-y-2">
      <Nyckeltal
        varden={[
          { etikett: 'Sträcka', varde: summa.km > 0 ? kmText(summa.km) : 'Ingen än' },
          { etikett: 'Längsta dagen', varde: summa.langsta ? `${kmText(summa.langsta.km)}, dag ${summa.langsta.dag}` : 'Ingen än' },
          { etikett: 'Planerat', varde: `${summa.planerade} av ${dagar} dagar` },
        ]}
      />
      {summa.km > 0 && summa.utanKm > 0 && (
        <p className="text-sm text-muted-foreground">
          {summa.utanKm === 1 ? 'En dag saknar sträcka' : `${summa.utanKm} dagar saknar sträcka`} och räknas inte in.
        </p>
      )}
      {summa.obokade.length > 0 && (
        <p className="text-sm font-semibold text-accent-strong">
          Inte bokat: {summa.obokade.length === 1 ? 'dag' : 'dagarna'} {lista(summa.obokade)}
        </p>
      )}
    </div>
  )
}

/** "2", "2 och 4", "1, 2 och 4". */
function lista(tal: readonly number[]): string {
  return uppraknade(tal.map(String))
}

function Dag({
  dag,
  dagar,
  linjer,
  tur,
  onSparaAndring,
  start,
  sista,
  datum,
  kanAndra,
  oppen,
  onOppna,
  onStang,
  onSpara,
  onTaBort,
}: {
  dag: Etappdag
  dagar: readonly Etappdag[]
  linjer: readonly Dagslinje[]
  tur: Tur
  onSparaAndring: SparaTurandring
  /** Turens startpunkt, på dag 1. */
  start: string | null
  sista: boolean
  datum: string | null
  kanAndra: boolean
  oppen: boolean
  onOppna: () => void
  onStang: () => void
  onSpara: ComponentProps<typeof EtappFormular>['onSpara']
  onTaBort: (id: string) => Promise<boolean>
}) {
  const { etapp } = dag
  const knapp = useRef<HTMLButtonElement>(null)
  useFokusTillbaka(oppen, () => knapp.current)
  const rubrik = etapprubrik(etapp)
  const km = kmFran(etapp?.km)
  const natt = nattText(etapp)
  const bokning = bokningslage(etapp)
  const forsta = dag.dag === 1

  return (
    <li className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-3 py-2.5">
      <div className="flex flex-col items-center">
        <span
          className={cn(
            'flex size-8 items-center justify-center rounded-full text-sm font-semibold',
            forsta ? 'bg-primary text-primary-foreground' : 'bg-primary-soft text-primary',
          )}
        >
          {dag.dag}
        </span>
        {!sista && <span className="mt-1.5 min-h-7 w-0.5 flex-1 bg-border" />}
      </div>
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">
              Dag {dag.dag}
              {datum && `, ${datum}`}
              {dag.efterTuren && ', efter turens sista vandringsdag'}
            </p>
            <h3 className="font-sans text-base font-semibold break-words">{rubrik ?? (etapp ? 'Utan plats' : 'Inte planerad')}</h3>
          </div>
          {km !== null && (
            <span className="flex shrink-0 items-center gap-1.5 text-base font-semibold tabular-nums">
              <Ikon namn="distans" className="text-primary" />
              {kmText(km)}
            </span>
          )}
        </div>
        {(natt || etapp?.notering) && (
          <p className="flex gap-2 text-sm break-words text-muted-foreground">
            {natt && <Ikon namn="overnattning" className="-mt-0.5 text-primary" />}
            <span className="min-w-0">
              {natt}
              {bokning && <span className={cn(bokning === 'inte-bokad' && 'font-semibold text-accent-strong')}>. {BOKNINGSTEXT[bokning]}</span>}
              {natt && etapp?.notering && <br />}
              {etapp?.notering}
            </span>
          </p>
        )}
        {oppen ? (
          <EtappFormular dag={dag} dagar={dagar} linjer={linjer} start={start} onSpara={onSpara} onTaBort={onTaBort} onAvbryt={onStang} />
        ) : (
          kanAndra && (
            <div className="flex flex-wrap gap-2">
              <Button ref={knapp} variant="outline" onClick={onOppna} aria-label={etapp ? `Ändra dag ${dag.dag}` : `Planera dag ${dag.dag}`}>
                {etapp ? <Pencil className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
                {etapp ? 'Ändra' : 'Planera dagen'}
              </Button>
              {utanDag(dagar, dag.dag) ? <TaBortDag dagar={dagar} dag={dag} tur={tur} onSpara={onSparaAndring} /> : <StannaKvar dagar={dagar} dag={dag} tur={tur} onSpara={onSparaAndring} />}
            </div>
          )
        )}
      </div>
    </li>
  )
}
