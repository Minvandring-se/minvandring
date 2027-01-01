import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ArrowUpDown, Building2, ChevronRight, Flag, House, Info, Minus, Plus, Ship, Tent, TentTree } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { Bricka } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Panel } from '@/components/ui/panel'
import { Segmentval } from '@/components/ui/segmentval'
import { Select } from '@/components/ui/select'
import { useDetaljParam, type Detaljlage } from '@/hooks/useDetaljParam'
import { datumText } from '@/lib/datum'
import { uppraknade } from '@/lib/texter'
import type { Etapp, Tur } from '@/lib/typer'
import { cn } from '@/lib/utils'
import { hamtaLedetapper } from '@/moduler/turer/hookar/hamtaKartlager'
import { useDagvarning } from '@/moduler/turer/hookar/useDagarIPlanen'
import { hamtaEtapper, sparaEtapper, sparaTurdagar } from '@/moduler/turer/hookar/useEtapper'
import { useLedplan } from '@/moduler/turer/hookar/useLedplan'
import { kmText } from '@/moduler/turer/logik/etapper'
import { dagarForHela, natterUrEtapper, utanSovplats, vanligSovval, type Ledetapper } from '@/moduler/turer/logik/ledetapper'
import type { Omrade } from '@/moduler/turer/logik/ledfakta'
import {
  bytNatt,
  bytsUt,
  DELAS_INTE,
  etapprader,
  foreslaNatter,
  forvaldaDagar,
  helaLeden,
  MAX_DAGAR,
  nyaTurdagar,
  plandagar,
  slutstallen,
  startstallen,
  strackKm,
  valForNatt,
  varvetFran,
  type Hinder,
  type Ledplan,
  type Ledstalle,
  type Plandag,
  type Sovval,
  type Stracka,
} from '@/moduler/turer/logik/ledplan'

const LANG_DAG = 25
const TALTREGLER = 'https://www.naturvardsverket.se/amnesomraden/allemansratten/sa-gor-vi-allemansratt/skyddade-omraden/'
const OSM = 'https://www.openstreetmap.org/copyright'
const listram = 'divide-y divide-border overflow-hidden rounded-lg border border-border'
const lankStil = 'font-medium underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

interface Props {
  tur: Tur
  etapper: readonly Etapp[]
  onSparad: (tur: Tur | null) => Promise<void>
  /** Hämtar etapperna igen när någon annan har ändrat dem medan förslaget var öppet. */
  onAndrad: () => Promise<void>
}

/**
 * Planera efter leden (?led=): välj var man börjar och slutar, hur man sover och hur många dagar, och få ett förslag dag
 * för dag. Ett tryck på en dag (?natt=) byter sovplats. Förslaget räknas ur kartlagret, och bara namn, km och boende
 * sparas i turen.
 */
export function Ledplanering({ led, onStang, onKarta, ...props }: Props & { led: string; onStang: () => void; onKarta: () => void }) {
  const { lage, forsokIgen } = useLedplan(led)
  const egna = useLedetapper(led)
  if (lage?.lage === 'klar' && egna !== undefined) return <Planen key={led} plan={lage.plan} ledens={egna} onStang={onStang} {...props} />
  return (
    <Panel etikett={`Planera efter ${led}`} onStang={onStang} rubrik={<h2 className="text-2xl break-words">{led}</h2>}>
      {(lage?.lage === 'laddar' || lage?.lage === 'klar') && (
        <Laddar text="Räknar ut leden" className="space-y-4">
          <Skelett className="h-24 rounded-lg" />
          <Skelett className="h-72 rounded-lg" />
        </Laddar>
      )}
      {lage?.lage === 'fel' && <Laddfel vad="leden" onForsokIgen={forsokIgen} />}
      {lage?.lage === 'saknas' && <TomtLage kompakt text="Leden finns inte på kartan. Sök fram en led under kartan i stället." />}
      {lage?.lage === 'delas-inte' && <TomtLage kompakt text={DELAS_INTE} knapp={<Button variant="outline" onClick={onKarta}>Visa leden på kartan</Button>} />}
    </Panel>
  )
}

/** Ledens egna etapper, null när den inte har några och undefined medan de hämtas. */
function useLedetapper(led: string): Ledetapper | null | undefined {
  const [svar, setSvar] = useState<{ led: string; etapper: Ledetapper | null } | null>(null)
  useEffect(() => {
    let aktuell = true
    hamtaLedetapper().then(
      (fil) => aktuell && setSvar({ led, etapper: Object.hasOwn(fil.leder, led) ? fil.leder[led] : null }),
      () => aktuell && setSvar({ led, etapper: null }),
    )
    return () => {
      aktuell = false
    }
  }, [led])
  return svar?.led === led ? svar.etapper : undefined
}

/** Förslaget räknas bara om när något av valen ändras: på en lång led är det många ställen att välja mellan. */
function useForslag(plan: Ledplan, start: Ledstalle, slut: Ledstalle, antal: number, sovval: Sovval) {
  return useMemo(() => foreslaNatter(plan, { start, slut }, antal, sovval), [plan, start, slut, antal, sovval])
}

function Planen({ plan, ledens, tur, etapper, onSparad, onAndrad, onStang }: Props & { plan: Ledplan; ledens: Ledetapper | null; onStang: () => void }) {
  const stallen = useMemo(() => startstallen(plan), [plan])
  const [{ start, slut }, setStracka] = useState(() => helaLeden(plan, tur.startpunkt))
  // En runda går man ett varv, åt det håll slutet ligger.
  const riktning = slut.pos >= start.pos ? 1 : -1
  const slutval = useMemo(() => slutstallen(plan, start, riktning), [plan, start, riktning])
  const runt = !!plan.varv && slut.ort === start.ort
  const [sovval, setSovval] = useState<Sovval>(() => vanligSovval(plan))
  // Ledens egna etapper gäller tills man väljer något annat, om turen har lika många dagar eller inga.
  const [egetVal, setEgetVal] = useState(false)
  const ledensNatter = useMemo(() => natterUrEtapper(plan, { start, slut }, ledens), [plan, start, slut, ledens])
  const efterLeden = !egetVal && !!ledensNatter && (tur.dagar === null || tur.dagar === ledensNatter.length + 1)
  const [egetAntal, setEgetAntal] = useState<number | null>(null)
  // Nätterna man har bytt själv. Tomt tills dess, och igen när något av valen ovanför ändras.
  const [egna, setEgna] = useState<Ledstalle[] | null>(null)
  const [fragar, setFragar] = useState(false)
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState(false)
  const natt = useDetaljParam('natt')
  const location = useLocation()
  const navigate = useNavigate()

  const stracka: Stracka = { start, slut }
  const km = strackKm(stracka)
  const antal = egetAntal ?? (efterLeden ? ledensNatter.length + 1 : tur.dagar === null && km >= plan.gangKm(plan.varv ?? plan.slut) - 0.1 ? dagarForHela(plan.led, km) : forvaldaDagar(km, tur.dagar))
  const forslag = useForslag(plan, start, slut, antal, sovval)
  const natter = egna ?? (efterLeden ? ledensNatter : forslag)
  const dagar = plandagar(plan, stracka, natter)
  const gar = km >= 1
  const matvarning = useDagvarning(tur, tur.dagar !== null && dagar.length < tur.dagar, { dagar: dagar.length, reservdagar: tur.reservdagar })

  function andra(gor: () => void) {
    gor()
    setEgna(null)
    setFragar(false)
    setFel(false)
  }

  function andraAntalet(dagar: number | null) {
    andra(() => {
      setEgetAntal(dagar)
      setEgetVal(true)
    })
  }

  const nattIndex = Number(natt.id) - 1
  if (natt.id !== null && Number.isInteger(nattIndex) && natter[nattIndex]) {
    // Öppnades natten härifrån går Klar ett steg tillbaka, annars tas bara natten bort ur adressen.
    const tillbaka = () => (((location.state as Partial<Detaljlage> | null)?.djup ?? 0) > 1 ? navigate(-1) : natt.stang())
    return (
      <Natten
        plan={plan}
        dag={dagar[nattIndex]}
        val={valForNatt(plan, stracka, natter, nattIndex)}
        onValj={(s) => {
          setEgna(bytNatt(plan, stracka, natter, nattIndex, s, sovval))
          setFragar(false)
        }}
        onKlar={tillbaka}
        onStang={onStang}
      />
    )
  }

  const byts = bytsUt(dagar.length, etapper)

  async function spara(andraDagar: boolean) {
    setSparar(true)
    setFel(false)
    // Någon annan kan ha bokat eller planerat en dag medan förslaget var öppet. Bokningen ska följa med, och dagar som
    // inte stod i frågan ska man få veta om innan de byts ut.
    const nu = await hamtaEtapper(tur.id)
    if (!nu) {
      setSparar(false)
      return setFel(true)
    }
    if (bytsUt(dagar.length, nu).some((d) => !byts.includes(d))) {
      await onAndrad()
      setSparar(false)
      return setFragar(true)
    }
    let ny: Tur | null = null
    if (andraDagar) {
      ny = await sparaTurdagar(tur.id, nyaTurdagar(tur, dagar.length))
      if (!ny) {
        setSparar(false)
        return setFel(true)
      }
    }
    const ok = await sparaEtapper(tur.id, etapprader(plan, dagar, nu))
    setSparar(false)
    if (!ok) return setFel(true)
    await onSparad(ny)
    onStang()
  }

  const andraAntal = tur.dagar !== null && dagar.length !== tur.dagar
  // Turen blir så lång som förslaget. Vi frågar bara när något redan är planerat eller hemkomsten flyttas.
  const fragaForst = byts.length > 0 || (andraAntal && (etapper.length > 0 || matvarning !== null || nyaTurdagar(tur, dagar.length).hemkomst !== undefined))
  return (
    <Panel
      etikett={`Planera efter ${plan.led}`}
      onStang={onStang}
      rubrik={
        <div>
          <h2 className="text-2xl break-words">{plan.led}</h2>
          <p className="text-sm text-muted-foreground">
            {runt ? `Runt från ${start.ort}` : `${start.ort} till ${slut.ort}`}, {kmText(Math.round(km))}
          </p>
        </div>
      }
      fot={
        gar ? (
          <div className="space-y-3">
            {fragar ? (
              <Fragan
                tur={tur}
                dagar={dagar.length}
                byts={byts}
                sparar={sparar}
                onAndra={() => spara(true)}
                onBehall={() => {
                  // Färre dagar än turen: resten av turens dagar lämnas som de är. Fler: leden delas på turens dagar.
                  if (!andraAntal || dagar.length < (tur.dagar ?? 0)) return spara(tur.dagar === null)
                  andraAntalet(tur.dagar)
                }}
                onAvbryt={() => setFragar(false)}
              />
            ) : (
              <Button className="w-full" disabled={sparar} onClick={() => (fragaForst ? setFragar(true) : spara(dagar.length !== tur.dagar))}>
                {sparar ? 'Sparar …' : 'Använd förslaget'}
              </Button>
            )}
            {fel && (
              <p role="alert" className="text-sm text-destructive">
                Det gick inte att spara. Kontrollera uppkopplingen och försök igen.
              </p>
            )}
          </div>
        ) : undefined
      }
    >
      <div className="space-y-5">
        <div className="flex items-end gap-2">
          <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
            <Stallval etikett="Börja i" stallen={stallen} vald={stallen.find((s) => s.id === start.id) ?? stallen.find((s) => s.namn === start.namn && s.sort === start.sort) ?? start} onValj={(s) => andra(() => setStracka(plan.varv ? varvetFran(plan, s, riktning) : { start: s, slut }))} />
            <Stallval etikett="Sluta i" stallen={slutval} runt={plan.varv ? slutval.at(-1) : undefined} vald={slut} onValj={(s) => andra(() => setStracka({ start, slut: s }))} />
          </div>
          <IkonKnapp
            etikett="Byt håll"
            className="self-center sm:self-end"
            onClick={() =>
              andra(() => setStracka({ start: slut, slut: start }))
            }
          >
            <ArrowUpDown className="size-5" aria-hidden />
          </IkonKnapp>
        </div>
        {!gar ? (
          <p className="text-muted-foreground">Välj två olika ställen att börja och sluta på.</p>
        ) : (
          <>
            <div className="space-y-1">
              <p className="text-sm font-medium" id="led-sovval">
                Vi sover helst i
              </p>
              <Segmentval
                aria-labelledby="led-sovval"
                segment={[
                  { varde: 'stuga', namn: 'Stuga' },
                  { varde: 'talt', namn: 'Tält' },
                  { varde: 'blandat', namn: 'Blandat' },
                ]}
                vald={sovval}
                onValj={(v) => andra(() => {
                    setSovval(v)
                    setEgetVal(true)
                  })}
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Vandringsdagar</p>
                <p className="text-sm text-muted-foreground">I snitt {kmText(Math.round(km / dagar.length))} om dagen</p>
              </div>
              <div role="group" aria-label="Vandringsdagar" className="flex items-center gap-1">
                <Button variant="outline" size="ikon" aria-label="En dag färre" disabled={antal <= 1} onClick={() => andraAntalet(antal - 1)}>
                  <Minus className="size-4" aria-hidden />
                </Button>
                <span aria-live="polite" className="min-w-9 text-center font-semibold tabular-nums">
                  {dagar.length}
                </span>
                <Button variant="outline" size="ikon" aria-label="En dag till" disabled={antal >= MAX_DAGAR || natter.length < antal - 1} onClick={() => andraAntalet(antal + 1)}>
                  <Plus className="size-4" aria-hidden />
                </Button>
              </div>
            </div>
            <section className="space-y-2">
              <h3 className="text-lg">Dag för dag</h3>
              <p className="text-sm text-muted-foreground">{efterLeden && !egna ? 'Dagarna följer ledens egna etapper. ' : ''}Tryck på en dag för att byta sovplats.</p>
              {natter.some(utanSovplats) && <p className="text-sm text-muted-foreground">Där det bara står en ort hittar vi ingen sovplats på kartan.</p>}
              <ol className={listram}>
                {dagar.map((d, i) => (
                  <li key={d.dag}>
                    <Dagrad dag={d} sista={i === dagar.length - 1} onOppna={() => natt.oppna(String(d.dag))} />
                  </li>
                ))}
              </ol>
            </section>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>
                {plan.avstandstext}{' '}
                Kolla själva om stugorna är öppna, vad som behöver bokas och när båtarna går.
              </p>
              <p>
                Raststugor och rastskydd föreslås inte, eftersom de är till för pauser och nödfall.{' '}
                <Utlank href={TALTREGLER}>Regler för tältning i skyddade områden</Utlank>
              </p>
              <p>
                Leden och platserna kommer från <Utlank href={OSM}>OpenStreetMap</Utlank>.
              </p>
            </div>
          </>
        )}
      </div>
    </Panel>
  )
}

function Utlank({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={lankStil}>
      {children}
    </a>
  )
}

function Stallval({ etikett, stallen, vald, runt, onValj }: { etikett: string; stallen: readonly Ledstalle[]; runt?: Ledstalle; vald: Ledstalle; onValj: (s: Ledstalle) => void }) {
  return (
    <label className="block min-w-0 space-y-1">
      <span className="block text-sm font-medium">{etikett}</span>
      <Select value={vald.id} onChange={(e) => onValj(stallen.find((s) => s.id === e.target.value) ?? vald)}>
        {stallen.map((s) => (
          <option key={s.id} value={s.id}>
            {s === runt ? `${s.ort} (hela rundan)` : s.ort}
          </option>
        ))}
      </Select>
    </label>
  )
}

/** Frågan innan turen ändras: när antalet dagar skiljer sig, eller när det redan finns etapper. */
function Fragan({
  tur,
  dagar,
  byts,
  sparar,
  onAndra,
  onBehall,
  onAvbryt,
}: {
  tur: Tur
  dagar: number
  byts: readonly number[]
  sparar: boolean
  onAndra: () => void
  onBehall: () => void
  onAvbryt: () => void
}) {
  const nu = tur.dagar ?? dagar
  const andra = dagar !== nu
  const varning = useDagvarning(tur, andra && dagar < nu, { dagar, reservdagar: tur.reservdagar })
  const { hemkomst } = nyaTurdagar(tur, dagar)
  const dagtext = (n: number) => (n === 1 ? '1 dag' : `${n} dagar`)
  return (
    <div className="space-y-3" role="group" aria-label="Innan förslaget används">
      <div className="space-y-1 text-sm" role="status">
        {andra && (
          <p className="text-base font-semibold">
            Turen har {dagtext(nu)} och förslaget {dagar}.
          </p>
        )}
        {andra && hemkomst && <p>Ändrar ni turen flyttas hemkomsten till {datumText(hemkomst)}.</p>}
        {varning && <p>Ändrar ni turen: {varning}</p>}
        {byts.length > 0 && (
          <p>
            {byts.length === 1 ? 'Dag' : 'Dagarna'} {uppraknade(byts.map(String))} har redan {byts.length === 1 ? 'en etapp' : 'etapper'} och byts ut. Egna anteckningar är kvar.
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        {andra ? (
          <>
            <Button disabled={sparar} onClick={onAndra}>
              {sparar ? 'Sparar …' : `Ändra turen till ${dagtext(dagar)}`}
            </Button>
            <Button variant="outline" disabled={sparar} onClick={onBehall}>
              {dagar > nu ? `Dela leden på ${dagtext(nu)}` : `Behåll ${dagtext(nu)}`}
            </Button>
          </>
        ) : (
          <>
            <Button disabled={sparar} onClick={onBehall}>
              {sparar ? 'Sparar …' : 'Byt ut etapperna'}
            </Button>
            <Button variant="outline" disabled={sparar} onClick={onAvbryt}>
              Avbryt
            </Button>
          </>
        )}
      </div>
    </div>
  )
}

const IKON = { ande: Flag, stuga: House, annat: Building2, talt: Tent, vindskydd: TentTree, fri: Tent } as const

function Dagrad({ dag, sista, onOppna }: { dag: Plandag; sista: boolean; onOppna: () => void }) {
  const Natt = IKON[sista ? 'ande' : dag.till.sort]
  const innehall = (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary" aria-hidden>
        {dag.dag}
      </span>
      <span className="min-w-0 flex-1 space-y-0.5">
        <span className="block font-medium break-words">
          <span className="sr-only">Dag {dag.dag}: </span>
          {dag.fran.ort} till {dag.till.ort}
        </span>
        <span className="flex items-start gap-1.5 text-sm text-muted-foreground">
          <Natt className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span className="min-w-0 break-words">{sista ? 'Framme' : dag.till.namn}</span>
        </span>
        {dag.hinder.map((h) => (
          <span key={h.text} className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <Ship className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="min-w-0">{h.text}</span>
          </span>
        ))}
        {(dag.km > LANG_DAG || dag.omraden.length > 0) && (
          <span className="flex flex-wrap gap-1.5 pt-1">
            {dag.km > LANG_DAG && <Bricka ton="rost">Lång dag</Bricka>}
            {dag.omraden.map((o) => (
              <Bricka key={o.namn}>{o.namn}</Bricka>
            ))}
          </span>
        )}
      </span>
      <span className="shrink-0 text-sm font-semibold tabular-nums">{dag.km > 0 ? kmText(Math.round(dag.km)) : 'Ingen vandring'}</span>
    </>
  )
  const stil = 'flex min-h-16 w-full items-center gap-3 px-3 py-2.5 text-left'
  if (sista)
    return (
      <div className={stil}>
        {innehall}
        <span className="size-5 shrink-0" aria-hidden />
      </div>
    )
  return (
    <button type="button" onClick={onOppna} className={cn(stil, 'transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring')}>
      {innehall}
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  )
}

const GRUPPER = [
  { rubrik: 'Stugor och annat boende', sorter: ['stuga', 'annat'] },
  { rubrik: 'Tältplatser', sorter: ['talt'] },
  { rubrik: 'Vindskydd', sorter: ['vindskydd'] },
  { rubrik: 'Eget tältställe', sorter: ['fri'] },
] as const satisfies readonly { rubrik: string; sorter: readonly Ledstalle['sort'][] }[]

/** Var man sover en natt: ställena inom räckhåll, med hur långt dagen blir. */
function Natten({
  plan,
  dag,
  val,
  onValj,
  onKlar,
  onStang,
}: {
  plan: Ledplan
  dag: Plandag
  val: readonly { stalle: Ledstalle; km: number }[]
  onValj: (s: Ledstalle) => void
  onKlar: () => void
  onStang: () => void
}) {
  const anvisat = plan.omraden.some((o) => o.omrade.baraAnvisat && dag.omraden.includes(o.omrade))
  return (
    <Panel
      etikett={`Var sover ni dag ${dag.dag}?`}
      onStang={onStang}
      rubrik={
        <div>
          <p className="text-sm text-muted-foreground">
            Dag {dag.dag}, från {dag.fran.ort}
          </p>
          <h2 className="text-2xl">Var sover ni?</h2>
        </div>
      }
      fot={
        <Button className="w-full" onClick={onKlar}>
          Klar
        </Button>
      }
    >
      <div className="space-y-5">
        {dag.hinder.map((h) => (
          <Hinderrad key={h.text} hinder={h} />
        ))}
        {dag.omraden.map((o) => (
          <Omradesruta key={o.namn} omrade={o} />
        ))}
        {GRUPPER.map(({ rubrik, sorter }) => {
          const lista = val.filter((v) => (sorter as readonly string[]).includes(v.stalle.sort))
          if (lista.length === 0) return null
          return (
            <section key={rubrik} className="space-y-2">
              <h3 className="text-lg">{rubrik}</h3>
              <ul className={listram}>
                {lista.map(({ stalle, km }) => (
                  <li key={stalle.id}>
                    <Nattval stalle={stalle} km={km} vald={stalle.id === dag.till.id} onValj={() => onValj(stalle)} />
                  </li>
                ))}
              </ul>
              {rubrik === 'Eget tältställe' && (
                <p className="text-sm text-muted-foreground">Avståndet är för en jämn dag. Välj själva ett bra ställe när ni är där{anvisat ? ', utanför området med anvisade tältplatser' : ''}.</p>
              )}
              {rubrik === 'Tältplatser' && <p className="text-sm text-muted-foreground">Bara de tältplatser som är utmärkta på kartan.</p>}
            </section>
          )
        })}
      </div>
    </Panel>
  )
}

function Nattval({ stalle, km, vald, onValj }: { stalle: Ledstalle; km: number; vald: boolean; onValj: () => void }) {
  const Ikon = IKON[stalle.sort]
  return (
    <button
      type="button"
      aria-pressed={vald}
      onClick={onValj}
      className={cn(
        'flex min-h-16 w-full items-center gap-3 px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
        vald ? 'bg-primary-soft' : 'hover:bg-muted',
      )}
    >
      <Ikon className="size-5 shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-medium break-words">{stalle.namn}</span>
        <span className="block text-sm text-muted-foreground">
          Efter {kmText(Math.round(km))}
          {km > LANG_DAG && '. Lång dag'}
        </span>
      </span>
      <span className={cn('shrink-0 text-sm font-medium text-primary', !vald && 'underline underline-offset-4')} aria-hidden>
        {vald ? 'Vald' : 'Välj'}
      </span>
    </button>
  )
}

function Hinderrad({ hinder }: { hinder: Hinder }) {
  return (
    <p className="flex gap-2 rounded-md bg-muted p-3 text-sm">
      <Ship className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span className="min-w-0">
        {hinder.text} {hinder.lank && <Utlank href={hinder.lank}>Tider och bokning</Utlank>}
      </span>
    </p>
  )
}

function Omradesruta({ omrade }: { omrade: Omrade }) {
  return (
    <p className="flex gap-2 rounded-md bg-hjortron-soft p-3 text-sm text-hjortron-strong">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span className="min-w-0">
        <span className="font-semibold">Dagen går genom {omrade.namn}.</span> {omrade.text} <Utlank href={omrade.lank}>Läs reglerna</Utlank>
      </span>
    </p>
  )
}
