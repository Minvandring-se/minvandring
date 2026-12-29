import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { avbrytMedEscape } from '@/hooks/useFokusTillbaka'
import { useFoljMed } from '@/hooks/useFoljMed'
import type { sparaEtapp } from '@/moduler/turer/hookar/useEtapper'
import { BOENDEN, etappandring, etappfalt, kanBokas, MAX_NOTERING, MAX_TEXT, tolkaEtapp, type Etappdag, type Etappfalt } from '@/moduler/turer/logik/etapper'
import { utanBokning } from '@/moduler/turer/logik/ledfakta'
import type { Boende, Etapp } from '@/lib/typer'

const FELTEXT = 'Det gick inte att spara. Kontrollera uppkopplingen och försök igen.'
const TOMFEL = 'Det gick inte att tömma dagen. Kontrollera uppkopplingen och försök igen.'

/** Formuläret för en dag: från, till, sträcka, var ni sover och anteckningen. */
export function EtappFormular({
  dag,
  igar,
  start,
  onSpara,
  onTaBort,
  onAvbryt,
}: {
  dag: Etappdag
  igar: Etapp | null
  /** Turens startpunkt, på dag 1. */
  start: string | null
  onSpara: (varden: Parameters<typeof sparaEtapp>[2]) => Promise<boolean>
  onTaBort: (id: string) => Promise<boolean>
  onAvbryt: () => void
}) {
  const id = useId()
  // Ändrar någon annan samma dag medan formuläret är öppet står det man har skrivit kvar, och resten följer med.
  const [falt, setFalt] = useFoljMed<Etappfalt>(etappfalt(dag.etapp, igar, start))
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState('')
  const [tomFraga, setTomFraga] = useState(false)
  const andra = <K extends keyof Etappfalt>(k: K, v: Etappfalt[K]) => setFalt((f) => ({ ...f, [k]: v }))

  async function spara(e: FormEvent) {
    e.preventDefault()
    const tolkat = tolkaEtapp(falt)
    if (!tolkat.ok) {
      setFel(tolkat.fel)
      return
    }
    setSparar(true)
    setFel('')
    const ok = await onSpara(etappandring(tolkat.varden, dag.etapp))
    setSparar(false)
    if (!ok) setFel(FELTEXT)
  }

  async function tom() {
    if (!dag.etapp) return
    setSparar(true)
    setFel('')
    const ok = await onTaBort(dag.etapp.id)
    setSparar(false)
    if (!ok) setFel(TOMFEL)
  }

  return (
    <form onSubmit={spara} onKeyDown={avbrytMedEscape(onAvbryt)} aria-label={`Dag ${dag.dag}`} className="space-y-4 rounded-lg border border-border bg-card p-4">
      <div className="grid grid-cols-1 gap-3 min-[28rem]:grid-cols-2">
        <Falt id={`${id}-fran`} etikett="Från">
          <Input id={`${id}-fran`} autoFocus maxLength={MAX_TEXT} value={falt.fran} onChange={(e) => andra('fran', e.target.value)} placeholder="T.ex. Abisko" />
        </Falt>
        <Falt id={`${id}-till`} etikett="Till">
          <Input id={`${id}-till`} maxLength={MAX_TEXT} value={falt.till} onChange={(e) => andra('till', e.target.value)} placeholder="T.ex. Abiskojaure" />
        </Falt>
      </div>
      <Falt id={`${id}-km`} etikett="Sträcka i km">
        <Input id={`${id}-km`} inputMode="decimal" className="max-w-32" value={falt.km} onChange={(e) => andra('km', e.target.value)} placeholder="15" />
      </Falt>
      <div className="grid grid-cols-1 gap-3 min-[28rem]:grid-cols-2">
        {/* Med Ingen övernattning finns ingen plats att sova på. */}
        {falt.boende !== 'ingen' && (
          <Falt id={`${id}-natt`} etikett="Var ni sover">
            <Input id={`${id}-natt`} maxLength={MAX_TEXT} value={falt.natt} onChange={(e) => andra('natt', e.target.value)} placeholder="T.ex. Abiskojaure fjällstuga" />
          </Falt>
        )}
        <Falt id={`${id}-boende`} etikett="Boende">
          <Select id={`${id}-boende`} value={falt.boende} onChange={(e) => andra('boende', e.target.value as Boende | '')}>
            <option value="">Inget valt</option>
            {BOENDEN.map((b) => (
              <option key={b.nyckel} value={b.nyckel}>
                {b.etikett}
              </option>
            ))}
          </Select>
        </Falt>
      </div>
      {kanBokas(falt.boende || null) && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" checked={falt.bokad} onChange={(e) => andra('bokad', e.target.checked)} className="size-5 shrink-0 accent-primary" />
          Bokad
        </label>
      )}
      {falt.boende === 'stuga' && utanBokning(falt.natt || falt.till) && <p className="text-sm text-muted-foreground">Den här stugan går inte att boka i förväg.</p>}
      <Falt id={`${id}-notering`} etikett="Anteckning">
        <Input id={`${id}-notering`} maxLength={MAX_NOTERING} value={falt.notering} onChange={(e) => andra('notering', e.target.value)} placeholder="T.ex. vadställe efter 8 km" />
      </Falt>
      {fel && (
        <p role="alert" className="text-sm text-destructive">
          {fel}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={sparar}>
          {sparar ? 'Sparar …' : 'Spara'}
        </Button>
        <Button type="button" variant="outline" onClick={onAvbryt}>
          Avbryt
        </Button>
        {dag.etapp &&
          (tomFraga ? (
            <Button type="button" variant="ghost" className="text-destructive" disabled={sparar} onClick={tom}>
              Ja, töm dagen
            </Button>
          ) : (
            <Button type="button" variant="ghost" className="text-destructive" onClick={() => setTomFraga(true)}>
              Töm dagen
            </Button>
          ))}
      </div>
    </form>
  )
}

function Falt({ id, etikett, children }: { id: string; etikett: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {etikett}
      </label>
      {children}
    </div>
  )
}
