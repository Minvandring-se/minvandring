import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { tolkaVikt, visaTolkning } from '@/moduler/packning'
import { sparaVikter } from '@/moduler/utrustning/hookar/sparaVikter'
import { listnamn, radvariant } from '@/moduler/utrustning/logik/forradsrad'
import { attVaga, skrivnaVikter, vaghjalp } from '@/moduler/utrustning/logik/fyllIVikter'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

/**
 * Alla saker utan säker vikt i en panel, med ett viktfält på varje rad och en enda Spara: först de som saknar vikt och
 * sedan de uppskattade. Fälten är tomma tills man skriver. Går en vikt inte att spara står den kvar, och resten är sparade.
 */
export function FyllIVikter({ saker, onSparat, onStang }: { saker: readonly Forradssak[]; /** Sakerna som de var innan vikten sparades. */ onSparat: (fore: Forradssak[]) => void; onStang: () => void }) {
  const id = useId()
  // Listan hålls fast medan panelen är öppen, så att inga rader flyttar sig.
  const [start] = useState(() => attVaga(saker))
  const [sparade, setSparade] = useState<readonly Forradssak[]>([])
  const [texter, setTexter] = useState<Readonly<Record<string, string>>>({})
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState('')
  const kvar = (lista: readonly Forradssak[]) => lista.filter((s) => !sparade.includes(s))
  const saknas = kvar(start.saknas)
  const uppskattade = kvar(start.uppskattade)
  const { vikter, fel: falt } = skrivnaVikter([...saknas, ...uppskattade], texter)
  const stang = () => (sparade.length > 0 ? onSparat([...sparade]) : onStang())

  async function spara(e: FormEvent) {
    e.preventDefault()
    if (sparar || falt || vikter.length === 0) return
    setSparar(true)
    setFel('')
    const gick = await sparaVikter(vikter)
    setSparar(false)
    const klara = [...sparade, ...vikter.filter((v) => gick.has(v.sak.id)).map((v) => v.sak)]
    if (gick.size === vikter.length) return onSparat(klara)
    setSparade(klara)
    setFel(`${gick.size === 0 ? 'Det gick inte att spara.' : 'Alla vikter gick inte att spara. De som är kvar i listan är inte sparade.'} Kontrollera uppkopplingen och försök igen.`)
  }

  const rad = (sak: Forradssak) => {
    const text = texter[sak.id] ?? ''
    const svar = tolkaVikt(text)
    const variant = radvariant(sak)
    // Tolkningen visas bara för kilo. Gram är redan det som sparas.
    const under = svar.ok ? ((/k/i.test(text) && visaTolkning(text)) || vaghjalp(sak)) : svar.fel
    return (
      <li key={sak.id} className="flex items-center gap-4 py-2.5">
        <div className="min-w-0 flex-1">
          <label htmlFor={`${id}-${sak.id}`} className="block leading-snug font-medium break-words">
            {listnamn(sak)}
            {variant && <span className="text-sm font-normal text-muted-foreground"> {variant}</span>}
          </label>
          <p id={`${id}-${sak.id}-hjalp`} aria-live="polite" className={cn('text-sm', svar.ok ? 'text-muted-foreground' : 'text-destructive')}>
            {under}
          </p>
        </div>
        {/* Vanligt tangentbord, som i Ändra saken, så att det går att skriva kg. */}
        <Input
          id={`${id}-${sak.id}`}
          className={cn('w-28 shrink-0 text-right tabular-nums', !svar.ok && 'border-destructive')}
          autoComplete="off"
          enterKeyHint="done"
          placeholder="gram"
          maxLength={14}
          value={text}
          disabled={sparar}
          aria-invalid={!svar.ok}
          aria-describedby={`${id}-${sak.id}-hjalp`}
          onChange={(e) => setTexter((t) => ({ ...t, [sak.id]: e.target.value }))}
        />
      </li>
    )
  }

  return (
    <Panel
      etikett="Fyll i vikter"
      rubrik={<h2 className="text-2xl">Fyll i vikter</h2>}
      andrat={vikter.length > 0 || falt}
      onStang={stang}
      fot={
        <div className="space-y-3">
          {fel && (
            <p role="alert" className="text-sm text-destructive">
              {fel}
            </p>
          )}
          <Button type="submit" form={`${id}-formular`} className="w-full" disabled={sparar || falt || vikter.length === 0}>
            {sparar ? 'Sparar …' : falt ? 'Rätta vikten först' : vikter.length === 0 ? 'Skriv en vikt' : vikter.length === 1 ? 'Spara 1 vikt' : `Spara ${vikter.length} vikter`}
          </Button>
        </div>
      }
    >
      <form id={`${id}-formular`} onSubmit={(e) => void spara(e)} noValidate className="space-y-7">
        <p className="text-muted-foreground">Ta fram vågen och fyll i det du har hemma. Det du hoppar över ligger kvar till nästa gång.</p>
        {saknas.length > 0 && (
          <section aria-labelledby={`${id}-saknas`}>
            <h3 id={`${id}-saknas`} className="text-lg">
              Saknar vikt <span className="text-sm font-normal text-muted-foreground">({saknas.length})</span>
            </h3>
            <ul className="mt-1 divide-y divide-border">{saknas.map(rad)}</ul>
          </section>
        )}
        {uppskattade.length > 0 && (
          <section aria-labelledby={`${id}-uppskattade`}>
            <h3 id={`${id}-uppskattade`} className="text-lg">
              Uppskattad vikt <span className="text-sm font-normal text-muted-foreground">({uppskattade.length})</span>
            </h3>
            <p className="text-sm text-muted-foreground">Vikten är inte kontrollerad mot tillverkaren. Väg saken om du vill vara säker.</p>
            <ul className="mt-1 divide-y divide-border">{uppskattade.map(rad)}</ul>
          </section>
        )}
      </form>
    </Panel>
  )
}
