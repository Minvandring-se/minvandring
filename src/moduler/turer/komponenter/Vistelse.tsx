import { useId, useState } from 'react'
import { CalendarMinus, CalendarPlus, Minus, Plus, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Segmentval, type Segment } from '@/components/ui/segmentval'
import { Select } from '@/components/ui/select'
import { useDagvarning } from '@/moduler/turer/hookar/useDagarIPlanen'
import { flestDagar, laggInDag, platsenFore, sammaVagTillbaka, stannaKvar, utanDag, type Dagsort, type Turandring } from '@/moduler/turer/logik/dagval'
import { arPlanerad, arVila, etappfalt, MAX_TEXT, nyDag, tolkaEtapp, type Etappdag } from '@/moduler/turer/logik/etapper'
import { nyaTurdagar } from '@/moduler/turer/logik/ledplan'
import { dagensDatum, datumText } from '@/lib/datum'
import { uppraknade } from '@/lib/texter'
import type { Tur } from '@/lib/typer'

/** Sparar ändringen, som sedan går att ångra. Svarar med ett fel att visa, eller null när det gick. */
export type SparaTurandring = (andring: Turandring, text: string) => Promise<string | null>

const dagtext = (n: number) => (n === 1 ? '1 dag' : `${n} dagar`)

const antalNu = (dagar: readonly Etappdag[]) => dagar.filter((d) => !d.efterTuren).length

function useSpara(onSpara: SparaTurandring, klar: () => void) {
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState<string | null>(null)
  async function spara(andring: Turandring, text: string) {
    setSparar(true)
    setFel(null)
    const svar = await onSpara(andring, text)
    setSparar(false)
    setFel(svar)
    if (svar === null) klar()
  }
  return { sparar, fel, spara, nollstall: () => setFel(null) }
}

function Fel({ text }: { text: string | null }) {
  return text ? (
    <p role="alert" className="w-full font-semibold text-accent-strong">
      {text}
    </p>
  ) : null
}

/** Vad som händer med resten av turen: hemkomsten, bokningarna och maten. */
export function Foljder({ tur, dagar, nya, bokningar, flyttas }: { tur: Tur; dagar: number; nya: number | undefined; bokningar: readonly number[]; flyttas: boolean }) {
  const { hemkomst } = nyaTurdagar(tur, nya ?? dagar)
  return (
    <>
      {nya !== undefined && nya !== dagar && (
        <p>
          Turen blir {dagtext(nya)} i stället för {dagar}
          {hemkomst && ` och ni kommer hem ${datumText(hemkomst)}`}.
        </p>
      )}
      {bokningar.length > 0 && (
        <p className="font-semibold text-accent-strong">
          Ni har bokat {bokningar.length === 1 ? 'natten efter dag' : 'nätterna efter dagarna'} {uppraknade(bokningar.map(String))}. {bokningar.length === 1 ? 'Den får' : 'De får'} ett annat datum, så ni måste boka om själva.
        </p>
      )}
      {flyttas && <p className="text-muted-foreground">Mat som redan är planerad ligger kvar på samma dagnummer.</p>}
    </>
  )
}

/** Stanna kvar där dagen slutar, till exempel i en stuga några dagar. Dagarna efter flyttas fram. */
export function StannaKvar({ dagar, dag, tur, onSpara }: { dagar: readonly Etappdag[]; dag: Etappdag; tur: Tur; onSpara: SparaTurandring }) {
  const [oppen, setOppen] = useState(false)
  const [antal, setAntal] = useState(1)
  const { sparar, fel, spara, nollstall } = useSpara(onSpara, () => setOppen(false))
  const flest = flestDagar(dagar)
  const plats = dag.etapp?.till
  if (!plats || dag.efterTuren || flest < 1) return null
  const andring = stannaKvar(dagar, dag.dag, antal)
  const flyttas = dagar.some((d) => !d.efterTuren && d.dag > dag.dag && arPlanerad(d.etapp))
  const vidare = dagensDatum(tur.avresa, dag.dag + antal + 1)
  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setAntal(1)
          nollstall()
          setOppen(true)
        }}
      >
        <CalendarPlus className="size-4" aria-hidden />
        Stanna här
      </Button>
      {oppen && andring && (
        <Dialog etikett={`Stanna i ${plats}`} onStang={() => setOppen(false)} className="w-[min(100%-2rem,28rem)]">
          <div className="space-y-4 rounded-yta bg-card p-5">
            <h2 className="text-xl break-words">Stanna i {plats}</h2>
            <div className="flex items-center justify-between gap-3">
              <p>Hela dagar där</p>
              <div role="group" aria-label="Hela dagar där" className="flex items-center gap-1">
                <Button variant="outline" size="ikon" aria-label="En dag färre" disabled={antal <= 1} onClick={() => setAntal(antal - 1)}>
                  <Minus className="size-4" aria-hidden />
                </Button>
                <span aria-live="polite" className="min-w-9 text-center font-semibold tabular-nums">
                  {antal}
                </span>
                <Button variant="outline" size="ikon" aria-label="En dag till" disabled={antal >= flest} onClick={() => setAntal(antal + 1)}>
                  <Plus className="size-4" aria-hidden />
                </Button>
              </div>
            </div>
            <div className="space-y-2 text-pretty">
              {flyttas && (
                <p>
                  Ni går vidare dag {dag.dag + antal + 1}
                  {vidare && `, ${vidare}`}.
                </p>
              )}
              <Foljder tur={tur} dagar={antalNu(dagar)} nya={andring.dagar} bokningar={andring.bokningar} flyttas={flyttas} />
            </div>
            <Fel text={fel} />
            <div className="flex flex-wrap gap-2">
              <Button disabled={sparar} onClick={() => spara(andring, `Ni stannar ${dagtext(antal)} i ${plats}.`)}>
                {sparar ? 'Sparar …' : `Stanna ${dagtext(antal)}`}
              </Button>
              <Button variant="outline" disabled={sparar} onClick={() => setOppen(false)}>
                Avbryt
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  )
}

/** Tar bort en vilodag, en dagstur eller en dag utan något planerat. Dagarna efter flyttas en dag tidigare. */
export function TaBortDag({ dagar, dag, tur, onSpara }: { dagar: readonly Etappdag[]; dag: Etappdag; tur: Tur; onSpara: SparaTurandring }) {
  const [oppen, setOppen] = useState(false)
  const { sparar, fel, spara, nollstall } = useSpara(onSpara, () => setOppen(false))
  const andring = utanDag(dagar, dag.dag)
  const nya = andring?.dagar
  const varning = useDagvarning(tur, oppen && nya !== undefined, { dagar: nya ?? tur.dagar ?? 0, reservdagar: tur.reservdagar }, true)
  if (!andring) return null
  const vila = arVila(dag.etapp)
  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          nollstall()
          setOppen(true)
        }}
      >
        <CalendarMinus className="size-4" aria-hidden />
        Ta bort dagen
      </Button>
      {oppen && (
        <Dialog etikett={`Ta bort dag ${dag.dag}`} onStang={() => setOppen(false)} className="w-[min(100%-2rem,28rem)]">
          <div className="space-y-4 rounded-yta bg-card p-5">
            <h2 className="text-xl break-words">{vila ? `Stanna en dag mindre i ${dag.etapp?.till}?` : `Ta bort dag ${dag.dag}?`}</h2>
            <div className="space-y-2 text-pretty">
              <Foljder tur={tur} dagar={antalNu(dagar)} nya={nya} bokningar={andring.bokningar} flyttas={dagar.some((d) => !d.efterTuren && d.dag > dag.dag && arPlanerad(d.etapp))} />
              {varning && <p>{varning}</p>}
            </div>
            <Fel text={fel} />
            <div className="flex flex-wrap gap-2">
              <Button disabled={sparar} onClick={() => spara(andring, vila ? `Ni stannar en dag mindre i ${dag.etapp?.till}.` : `Dag ${dag.dag} är borttagen.`)}>
                {sparar ? 'Sparar …' : 'Ta bort dagen'}
              </Button>
              <Button variant="outline" disabled={sparar} onClick={() => setOppen(false)}>
                Avbryt
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  )
}

const SORTER: readonly Segment<Dagsort>[] = [
  { varde: 'vidare', namn: 'Går vidare' },
  { varde: 'vila', namn: 'Vilar' },
  { varde: 'dagstur', namn: 'Dagstur' },
]

/** Lägger in en dag var som helst i turen: en dag att planera, en vilodag eller en dagstur från samma plats. */
export function LaggTillDag({ dagar, efter, tur, onSpara }: { dagar: readonly Etappdag[]; /** Dagen som är öppen, som den nya hamnar efter från början. */ efter: number | null; tur: Tur; onSpara: SparaTurandring }) {
  const id = useId()
  const [oppen, setOppen] = useState(false)
  const antal = antalNu(dagar)
  const [plats, setPlats] = useState(antal + 1)
  const [valt, setValt] = useState<Dagsort>('vidare')
  const [km, setKm] = useState('')
  const [mal, setMal] = useState('')
  const [kmFel, setKmFel] = useState<string | null>(null)
  const { sparar, fel, spara, nollstall } = useSpara(onSpara, () => setOppen(false))
  if (!nyDag(dagar)) return null
  const har = platsenFore(dagar, plats, tur.startpunkt)
  const sort = har ? valt : 'vidare'
  const flyttar = laggInDag(dagar, plats, { sort: 'vidare' }, null)
  const datum = dagensDatum(tur.avresa, plats)

  function laggIn() {
    let langd: number | null = null
    if (sort === 'dagstur') {
      const svar = tolkaEtapp({ ...etappfalt(null, null), km })
      if (!svar.ok || svar.varden.km === null) return setKmFel(svar.ok ? 'Skriv ungefär hur långt ni går.' : svar.fel)
      langd = svar.varden.km
    }
    setKmFel(null)
    const andring = laggInDag(dagar, plats, { sort, km: langd, mal }, tur.startpunkt)
    if (andring) void spara(andring, sort === 'vila' ? `Dag ${plats} är en vilodag i ${har}.` : sort === 'dagstur' ? `Dag ${plats} är en dagstur från ${har}.` : `Dag ${plats} är tillagd.`)
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setPlats(efter !== null && efter <= antal ? efter + 1 : antal + 1)
          setValt('vidare')
          setKm('')
          setMal('')
          setKmFel(null)
          nollstall()
          setOppen(true)
        }}
      >
        <Plus className="size-4" aria-hidden />
        Lägg till en dag
      </Button>
      {oppen && (
        <Dialog etikett="Lägg till en dag" onStang={() => setOppen(false)} className="w-[min(100%-2rem,28rem)]">
          <form
            noValidate
            className="space-y-4 rounded-yta bg-card p-5"
            onSubmit={(e) => {
              e.preventDefault()
              laggIn()
            }}
          >
            <h2 className="text-xl">Lägg till en dag</h2>
            <div className="space-y-1">
              <label htmlFor={`${id}-plats`} className="block font-medium">
                Var i turen?
              </label>
              <Select id={`${id}-plats`} value={plats} onChange={(e) => setPlats(Number(e.target.value))}>
                <option value={1}>Först i turen</option>
                {Array.from({ length: antal }, (_, i) => {
                  const till = dagar[i]?.etapp?.till
                  return (
                    <option key={i} value={i + 2}>
                      {i + 1 === antal ? 'Sist, efter' : 'Efter'} dag {i + 1}
                      {till && `, ${till}`}
                    </option>
                  )
                })}
              </Select>
            </div>
            {har && (
              <div className="space-y-2">
                <p id={`${id}-sort`} className="font-medium">
                  Vad gör ni den dagen?
                </p>
                <Segmentval aria-labelledby={`${id}-sort`} segment={SORTER} vald={sort} onValj={setValt} />
              </div>
            )}
            {sort === 'dagstur' && (
              <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
                <div className="space-y-1">
                  <label htmlFor={`${id}-mal`} className="block text-sm font-medium">
                    Vart? (frivilligt)
                  </label>
                  <Input id={`${id}-mal`} maxLength={MAX_TEXT} value={mal} onChange={(e) => setMal(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label htmlFor={`${id}-km`} className="block text-sm font-medium">
                    Sträcka, km
                  </label>
                  <Input
                    id={`${id}-km`}
                    inputMode="decimal"
                    value={km}
                    aria-invalid={!!kmFel}
                    aria-describedby={kmFel ? `${id}-kmfel` : undefined}
                    onChange={(e) => {
                      setKm(e.target.value)
                      setKmFel(null)
                    }}
                  />
                </div>
                {kmFel && (
                  <p id={`${id}-kmfel`} role="alert" className="col-span-2 font-semibold text-accent-strong">
                    {kmFel}
                  </p>
                )}
              </div>
            )}
            <div className="space-y-2 text-pretty">
              <p>
                Det blir dag {plats}
                {datum && `, ${datum}`}.{' '}
                {sort === 'vidare' ? 'Ni planerar den sen.' : sort === 'vila' ? `Ni stannar i ${har} hela dagen.` : `Ni går ut från ${har} och sover där igen.`}
              </p>
              <Foljder tur={tur} dagar={antal} nya={antal + 1} bokningar={flyttar?.bokningar ?? []} flyttas={plats <= antal} />
            </div>
            <Fel text={fel} />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={sparar}>
                {sparar ? 'Sparar …' : 'Lägg till dagen'}
              </Button>
              <Button variant="outline" disabled={sparar} onClick={() => setOppen(false)}>
                Avbryt
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  )
}

/** Lägger till dagarna hem igen, samma väg som ni gick dit. Visas bara när turen slutar någon annanstans än den börjar. */
export function SammaVagTillbaka({ dagar, tur, onSpara }: { dagar: readonly Etappdag[]; tur: Tur; onSpara: SparaTurandring }) {
  const [oppen, setOppen] = useState(false)
  const { sparar, fel, spara, nollstall } = useSpara(onSpara, () => setOppen(false))
  const andring = sammaVagTillbaka(dagar)
  if (!andring) return null
  const hem = andring.rader.at(-1)?.till
  const antal = andring.rader.length - 1
  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          nollstall()
          setOppen(true)
        }}
      >
        <Undo2 className="size-4" aria-hidden />
        Gå samma väg tillbaka
      </Button>
      {oppen && (
        <Dialog etikett="Gå samma väg tillbaka" onStang={() => setOppen(false)} className="w-[min(100%-2rem,28rem)]">
          <div className="space-y-4 rounded-yta bg-card p-5">
            <h2 className="text-xl">Gå samma väg tillbaka?</h2>
            <div className="space-y-2 text-pretty">
              <p>
                Vi lägger till {dagtext(antal)} hem till {hem}, efter den sista planerade dagen. Nätterna på vägen hem är inte bokade.
              </p>
              <Foljder tur={tur} dagar={antalNu(dagar)} nya={andring.dagar} bokningar={[]} flyttas={false} />
            </div>
            <Fel text={fel} />
            <div className="flex flex-wrap gap-2">
              <Button disabled={sparar} onClick={() => spara(andring, `Ni går samma väg tillbaka till ${hem}.`)}>
                {sparar ? 'Sparar …' : 'Lägg till vägen hem'}
              </Button>
              <Button variant="outline" disabled={sparar} onClick={() => setOppen(false)}>
                Avbryt
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  )
}
