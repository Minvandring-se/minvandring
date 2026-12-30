import { useState } from 'react'
import { CalendarMinus, CalendarPlus, Minus, Plus, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { useDagvarning } from '@/moduler/turer/hookar/useDagarIPlanen'
import { flestDagar, sammaVagTillbaka, stannaKvar, utanVilodag, type Turandring } from '@/moduler/turer/logik/dagval'
import { arPlanerad, type Etappdag } from '@/moduler/turer/logik/etapper'
import { nyaTurdagar } from '@/moduler/turer/logik/ledplan'
import { dagensDatum, datumText } from '@/lib/datum'
import { uppraknade } from '@/lib/texter'
import type { Tur } from '@/lib/typer'

/** Sparar ändringen, som sedan går att ångra. Svarar med ett fel att visa, eller null när det gick. */
export type SparaTurandring = (andring: Turandring, text: string) => Promise<string | null>

const dagtext = (n: number) => (n === 1 ? '1 dag' : `${n} dagar`)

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
function Foljder({ tur, dagar, nya, bokningar, flyttas }: { tur: Tur; dagar: number; nya: number | undefined; bokningar: readonly number[]; flyttas: boolean }) {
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
              <Foljder tur={tur} dagar={tur.dagar ?? 0} nya={andring.dagar} bokningar={andring.bokningar} flyttas={flyttas} />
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

/** Tar bort en dag man stannar kvar. Dagarna efter flyttas en dag tidigare. */
export function TaBortVilodag({ dagar, dag, tur, onSpara }: { dagar: readonly Etappdag[]; dag: Etappdag; tur: Tur; onSpara: SparaTurandring }) {
  const [oppen, setOppen] = useState(false)
  const { sparar, fel, spara, nollstall } = useSpara(onSpara, () => setOppen(false))
  const andring = utanVilodag(dagar, dag.dag)
  const nya = andring?.dagar
  const varning = useDagvarning(tur, oppen && nya !== undefined, { dagar: nya ?? tur.dagar ?? 0, reservdagar: tur.reservdagar })
  if (!andring) return null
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
            <h2 className="text-xl break-words">Stanna en dag mindre i {dag.etapp?.till}?</h2>
            <div className="space-y-2 text-pretty">
              <Foljder tur={tur} dagar={tur.dagar ?? 0} nya={nya} bokningar={andring.bokningar} flyttas={dagar.some((d) => !d.efterTuren && d.dag > dag.dag && arPlanerad(d.etapp))} />
              {varning && <p>{varning}</p>}
            </div>
            <Fel text={fel} />
            <div className="flex flex-wrap gap-2">
              <Button disabled={sparar} onClick={() => spara(andring, `Ni stannar en dag mindre i ${dag.etapp?.till}.`)}>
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
              <Foljder tur={tur} dagar={tur.dagar ?? 0} nya={andring.dagar} bokningar={[]} flyttas={false} />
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
