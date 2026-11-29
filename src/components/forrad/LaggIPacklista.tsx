import { useId, useState, type FormEvent } from 'react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { laggTillMallrader, skapaMall, usePackmallar } from '@/hooks/usePackmallar'
import { MALLNAMN_MAX, mallraderFranForrad, sakerText, tolkaMallnamn, type Mallvem } from '@/lib/packmallar'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

/** Packlistan sakerna lades i: namnet, id:t och hur många saker som lades till. */
export interface Tillagda {
  id: string
  namn: string
  antal: number
}

const NY = 'ny'

/** Hur sakerna packas, som när man lägger till utrustning i en packlista. */
const SATT: readonly { varde: Mallvem; text: string; forklaring: string }[] = [
  { varde: 'jag', text: 'Jag', forklaring: 'Dina egna saker, som du tar med' },
  { varde: 'gemensam', text: 'Gemensam', forklaring: 'Till exempel tält eller kök. En person bär den åt gruppen.' },
  { varde: 'alla', text: 'Alla har var sin', forklaring: 'Var och en väljer sin egen, till exempel sovsäck' },
]

/**
 * Lägger markerade saker ur förrådet i en av ens packlistor, eller i en ny. Man väljer hur de packas (jag, gemensam
 * eller alla har var sin), och namn, vikt och antal kopieras, som Från förrådet i en packlista. En ny packlista får
 * samma namnkontroll som på sidan Packlistor.
 */
export function LaggIPacklista({ saker, onKlar, onStang }: { saker: Forradssak[]; onKlar: (t: Tillagda) => void; onStang: () => void }) {
  const id = useId()
  const { lage, laddaOm } = usePackmallar()
  const [vald, setVald] = useState('')
  const [satt, setSatt] = useState<Mallvem>('jag')
  const [namn, setNamn] = useState('')
  const [fel, setFel] = useState<string | null>(null)
  const [sparar, setSparar] = useState(false)
  const mallar = lage.lage === 'klar' ? lage.mallar : []
  const valtNy = vald === NY || (lage.lage === 'klar' && mallar.length === 0)
  // Knappen säger vart sakerna hamnar, till exempel "Lägg till 2 saker i Vinterfjäll".
  const malnamn = valtNy ? (namn.trim() || 'en ny packlista') : (mallar.find((m) => m.id === vald)?.namn ?? 'packlistan')

  async function laggTill(e?: FormEvent) {
    e?.preventDefault()
    setFel(null)
    let mall: { id: string; namn: string; rader: { sortering: number }[] }
    if (valtNy) {
      const t = tolkaMallnamn(namn)
      if ('fel' in t) return setFel(t.fel)
      setSparar(true)
      const r = await skapaMall(t.namn)
      if ('fel' in r) {
        setSparar(false)
        return setFel(r.fel === 'namnet-finns' ? 'Du har redan en packlista med det namnet.' : 'Det gick inte att skapa packlistan. Kontrollera uppkopplingen och försök igen.')
      }
      mall = { id: r.id, namn: t.namn, rader: [] }
    } else {
      const m = mallar.find((x) => x.id === vald)
      if (!m) return setFel('Välj en packlista.')
      mall = { id: m.id, namn: m.namn, rader: m.packmallrader }
      setSparar(true)
    }
    const ok = await laggTillMallrader(mallraderFranForrad(mall.id, saker, mall.rader, satt))
    setSparar(false)
    if (!ok) {
      // En ny packlista finns kvar även om raderna inte sparades, så att man kan försöka igen i den.
      if (valtNy) {
        setVald(mall.id)
        void laddaOm()
      }
      return setFel('Det gick inte att lägga till sakerna. Kontrollera uppkopplingen och försök igen.')
    }
    onKlar({ id: mall.id, namn: mall.namn, antal: saker.length })
  }

  const radKlass = 'flex min-h-14 cursor-pointer items-center gap-3 rounded-ruta border border-border px-4 py-2 has-[:checked]:border-primary has-[:checked]:bg-primary-soft hover:bg-muted'

  return (
    <Panel
      etikett="Lägg till i packlista"
      onStang={onStang}
      rubrik={
        <div className="space-y-1">
          <h2 className="text-2xl">Lägg till i packlista</h2>
          <p className="text-sm text-muted-foreground">{sakerText(saker.length)} från ditt förråd.</p>
        </div>
      }
      fot={
        <Button className="w-full" type="submit" form={`${id}-form`} disabled={sparar || lage.lage !== 'klar' || (!valtNy && !vald)}>
          {sparar ? 'Lägger till …' : `Lägg till ${sakerText(saker.length)} i ${malnamn}`}
        </Button>
      }
    >
      {lage.lage === 'laddar' && (
        <Laddar text="Hämtar dina packlistor" className="space-y-2">
          <Skelett className="h-14 rounded-ruta" />
          <Skelett className="h-14 rounded-ruta" />
        </Laddar>
      )}
      {lage.lage === 'fel' && <Laddfel vad="dina packlistor" onForsokIgen={laddaOm} />}
      {lage.lage === 'klar' && (
        <form id={`${id}-form`} onSubmit={laggTill} noValidate className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">Välj packlista</legend>
            {mallar.map((m) => (
              <label key={m.id} className={radKlass}>
                <input type="radio" name={`${id}-mall`} value={m.id} checked={vald === m.id} onChange={() => setVald(m.id)} className="size-5 shrink-0 accent-primary" />
                <span className="min-w-0 flex-1 font-medium break-words">{m.namn}</span>
                <span className="shrink-0 text-sm text-muted-foreground">{sakerText(m.packmallrader.length)}</span>
              </label>
            ))}
            <label className={radKlass}>
              <input type="radio" name={`${id}-mall`} value={NY} checked={valtNy} onChange={() => setVald(NY)} className="size-5 shrink-0 accent-primary" />
              <span className="font-medium">Ny packlista</span>
            </label>
          </fieldset>
          {valtNy && (
            <div className="space-y-1">
              <label htmlFor={`${id}-namn`} className="block text-sm font-medium">
                Namn på packlistan
              </label>
              <Input
                id={`${id}-namn`}
                value={namn}
                maxLength={MALLNAMN_MAX}
                placeholder="Till exempel Vinterfjäll"
                onChange={(e) => setNamn(e.target.value)}
                aria-invalid={fel ? true : undefined}
                aria-describedby={fel ? `${id}-fel` : undefined}
              />
            </div>
          )}
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">Vem tar med dem?</legend>
            {SATT.map((v) => (
              <label key={v.varde} className={radKlass}>
                <input type="radio" name={`${id}-satt`} value={v.varde} checked={satt === v.varde} onChange={() => setSatt(v.varde)} className="size-5 shrink-0 accent-primary" />
                <span className="min-w-0">
                  <span className="block font-medium">{v.text}</span>
                  <span className="block text-sm text-muted-foreground">{v.forklaring}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {fel && (
            <p id={`${id}-fel`} role="alert" className={cn('text-sm text-destructive')}>
              {fel}
            </p>
          )}
        </form>
      )}
    </Panel>
  )
}
