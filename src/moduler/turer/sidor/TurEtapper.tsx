import { ArrowLeft, Pencil, Plus } from 'lucide-react'
import { Ikon } from '@/components/ikoner/Ikon'
import { lazy, Suspense, useCallback, useMemo, useRef, useState } from 'react'
import { useAngra } from '@/hooks/useAngra'
import { useFokusTillbaka } from '@/hooks/useFokusTillbaka'
import { Link } from 'react-router'
import { Angrarad } from '@/components/app/Angrarad'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { useTur } from '@/moduler/turer/komponenter/turKontext'
import { VaderIEtapper } from '@/moduler/turer/komponenter/VaderIEtapper'
import { Button } from '@/components/ui/button'
import { knappStil, textknappStil } from '@/components/ui/knappStil'
import { Nyckeltal } from '@/components/ui/nyckeltal'
import { Sektion } from '@/components/ui/sektion'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { useLedlinjerLage } from '@/moduler/turer/hookar/useLedplan'
import { EtappFormular } from '@/moduler/turer/komponenter/EtappFormular'
import { Etappvy } from '@/moduler/turer/komponenter/Etappvy'
import { Ledplanering } from '@/moduler/turer/komponenter/Ledplanering'
import { allaDagslinjer, dagslinjer } from '@/moduler/turer/logik/karta'
import { hamtaEtapper, sparaEtapp, sparaEtapper, sparaLinje, sparaTurplatser, taBortEtapp, useEtapper } from '@/moduler/turer/hookar/useEtapper'
import { dagensDatum } from '@/lib/datum'
import {
  bokningslage,
  BOKNINGSTEXT,
  etappdagar,
  etapprubrik,
  etappsumma,
  kmFran,
  kmText,
  nattText,
  type Etappdag,
  type Etappsumma,
} from '@/moduler/turer/logik/etapper'
import { raderNu, vandaPlatser, type Bytesrad } from '@/moduler/turer/logik/bytstuga'
import { kanAndra as rollKanAndra } from '@/moduler/turer/logik/roller'
import { turdelAdress } from '@/moduler/turer/logik/turdelar'
import type { Etapp } from '@/lib/typer'
import { cn } from '@/lib/utils'
import { uppraknade } from '@/lib/texter'

// Leaflet är stort, så kartan laddas först när etappsidan visas.
const EtappKarta = lazy(() => import('@/moduler/turer/komponenter/EtappKarta').then((m) => ({ default: m.EtappKarta })))

const EJ_SPARAT = 'Det gick inte att spara. Kontrollera uppkopplingen och försök igen.'

/** Dagsetapperna: summeringen och dag för dag var ni går, hur långt och var ni sover. Ägare och redigerare ändrar. */
export function TurEtapper() {
  const { tur, minRoll, setTur } = useTur()
  const { lage, laddaOm } = useEtapper(tur.id)
  const kanAndra = rollKanAndra(minRoll)
  const [oppen, setOppen] = useState<number | null>(null)
  const ledparam = useDetaljParam('led')
  // Ökar när ett förslag har använts, så att kartan börjar om och visar de nya dagarna.
  const [forslagNr, setForslagNr] = useState(0)
  const etapper = lage.lage === 'klar' ? lage.etapper : null
  const dagar = useMemo(() => (etapper ? etappdagar(tur.dagar, etapper) : []), [tur.dagar, etapper])
  const { linjer: ledlinjer, laddar: ledernaLaddar } = useLedlinjerLage(dagar)
  const linjer = useMemo(() => allaDagslinjer(dagslinjer(dagar), ledlinjer), [dagar, ledlinjer])
  // Etappvyn visas när någon dag har en linje. Ändra rutten öppnar kartan där man söker leder, ritar och läser in GPX.
  const [andrarRutten, setAndrarRutten] = useState(false)
  const spara = useCallback(
    async (dag: number, varden: Parameters<typeof sparaEtapp>[2]) => {
      const ok = await sparaEtapp(tur.id, dag, varden)
      if (ok) await laddaOm()
      return ok
    },
    [tur.id, laddaOm],
  )
  const taBort = useCallback(
    async (id: string) => {
      const ok = await taBortEtapp(id)
      if (ok) await laddaOm()
      return ok
    },
    [laddaOm],
  )

  const angra = useAngra()
  /** Sparar ett byte av stuga eller en vänd tur, som sedan går att ångra. */
  const sparaRader = async (rader: Bytesrad[], text: string, vander = false): Promise<string | null> => {
    const fore = raderNu(dagar, rader)
    // Någon annan kan ha ändrat dagarna medan bytet var öppet, och det ska inte skrivas över.
    const senaste = await hamtaEtapper(tur.id)
    if (!senaste) return EJ_SPARAT
    if (JSON.stringify(raderNu(etappdagar(tur.dagar, senaste), rader)) !== JSON.stringify(fore)) {
      await laddaOm()
      return 'Någon annan har ändrat etapperna. Titta på dem igen innan ni byter.'
    }
    if (!(await sparaEtapper(tur.id, rader))) return EJ_SPARAT
    const platser = vander ? vandaPlatser(tur, rader) : {}
    if (Object.keys(platser).length > 0) {
      const ny = await sparaTurplatser(tur.id, platser)
      if (ny) setTur(ny)
    }
    await laddaOm()
    angra.visa(text, async () => {
      await sparaEtapper(tur.id, fore)
      if (Object.keys(platser).length > 0) {
        const ny = await sparaTurplatser(tur.id, { startpunkt: tur.startpunkt, destination: tur.destination })
        if (ny) setTur(ny)
      }
      await laddaOm()
    })
    return null
  }

  if (!tur.dagar) {
    return (
      <TomtLage
        rubrik="Hur många dagar är turen?"
        text="Etapperna delas upp dag för dag. Ange antalet vandringsdagar i översikten först."
        knapp={
          <Link to={turdelAdress(tur.id, 'oversikt')} className={knappStil({ variant: 'outline' })}>
            Till översikten
          </Link>
        }
      />
    )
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
          onAndraRutten={() => {
            setOppen(null)
            setAndrarRutten(true)
            window.scrollTo({ top: 0, behavior: 'instant' })
          }}
          onSpara={spara}
          onTaBort={taBort}
          onSparaRader={sparaRader}
        />
        {vader}
        {angra.text && <Angrarad text={angra.text} sekunder={angra.sekunder} onAngra={angra.angra} />}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {linjer.length > 0 && (
        <button type="button" className={textknappStil} onClick={() => setAndrarRutten(false)}>
          <ArrowLeft className="size-4" aria-hidden />
          Visa etapperna på kartan
        </button>
      )}
      {!kanAndra && <p className="text-muted-foreground">Du är läsare. Ägare och redigerare planerar etapperna.</p>}
      <Summering summa={summa} dagar={tur.dagar} />
      <Suspense fallback={<Skelett className="h-80 rounded-yta sm:h-[26rem]" />}>
        <EtappKarta
          key={forslagNr}
          dagar={dagar}
          ledlinjer={ledlinjer}
          onPlanera={(led) => ledparam.oppna(led)}
          kanAndra={kanAndra}
          startpunkt={tur.startpunkt}
          destination={tur.destination}
          onSparaLinje={async (dag, linje, km) => {
            const ok = await sparaLinje(tur.id, dag, linje, km)
            if (ok) {
              // Man ritar ofta flera dagar i rad, så kartan ligger kvar tills man själv går tillbaka.
              setAndrarRutten(true)
              await laddaOm()
            }
            return ok
          }}
        />
      </Suspense>
      {vader}
      {ledparam.id && kanAndra && (
        <Ledplanering
          led={ledparam.id}
          tur={tur}
          etapper={lage.etapper}
          onSparad={async (ny) => {
            if (ny) setTur(ny)
            await laddaOm()
            setForslagNr((n) => n + 1)
            setAndrarRutten(false)
          }}
          onAndrad={laddaOm}
          onStang={ledparam.stang}
        />
      )}
      <Sektion rubrik="Dag för dag">
        <ol>
          {dagar.map((d, i) => (
            <Dag
              key={d.dag}
              dag={d}
              igar={i > 0 ? dagar[i - 1].etapp : null}
              start={d.dag === 1 ? tur.startpunkt : null}
              sista={i === dagar.length - 1}
              datum={d.efterTuren ? null : dagensDatum(tur.avresa, d.dag)}
              kanAndra={kanAndra}
              oppen={oppen === d.dag}
              onOppna={() => setOppen(d.dag)}
              onStang={() => setOppen(null)}
              onSpara={async (varden) => {
                const ok = await spara(d.dag, varden)
                if (ok) setOppen(null)
                return ok
              }}
              onTaBort={async (id) => {
                const ok = await taBort(id)
                if (ok) setOppen(null)
                return ok
              }}
            />
          ))}
        </ol>
      </Sektion>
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
  igar,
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
  igar: Etapp | null
  /** Turens startpunkt, på dag 1. */
  start: string | null
  sista: boolean
  datum: string | null
  kanAndra: boolean
  oppen: boolean
  onOppna: () => void
  onStang: () => void
  onSpara: (varden: Parameters<typeof sparaEtapp>[2]) => Promise<boolean>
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
          <EtappFormular dag={dag} igar={igar} start={start} onSpara={onSpara} onTaBort={onTaBort} onAvbryt={onStang} />
        ) : (
          kanAndra && (
            <Button ref={knapp} variant="outline" onClick={onOppna} aria-label={etapp ? `Ändra dag ${dag.dag}` : `Planera dag ${dag.dag}`}>
              {etapp ? <Pencil className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
              {etapp ? 'Ändra' : 'Planera dagen'}
            </Button>
          )
        )}
      </div>
    </li>
  )
}
