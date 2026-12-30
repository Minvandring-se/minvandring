import { useCallback, useId, useState, type FormEvent } from 'react'
import { Laddfel } from '@/components/app/Laddfel'
import { Skelett } from '@/components/app/Laddar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { useHamtad } from '@/hooks/useHamtad'
import { hamtaTurerMedDeltagare, raderaKontot } from '@/moduler/konto/hookar/raderaKonto'
import { arBekraftad, BEKRAFTELSE, turerVidRadering, type TurMedDeltagare } from '@/moduler/konto/logik/raderaKonto'

/** Sist i Inställningar: knappen som öppnar rutan där man raderar sitt konto. onRaderat loggar ut och lämnar sidan. */
export function RaderaKonto({ anvandarId, epost, onRaderat }: { anvandarId: string; epost: string; onRaderat: () => void }) {
  const [oppen, setOppen] = useState(false)
  return (
    <div className="space-y-2">
      <h2 className="font-sans text-base font-semibold">Radera kontot</h2>
      <p className="text-sm text-muted-foreground">Tar bort kontot och allt som bara är ditt. Turer du delar med andra som har konto finns kvar för dem.</p>
      <Button variant="outline" className="text-destructive" onClick={() => setOppen(true)}>
        Radera kontot
      </Button>
      {oppen && <RaderaPanel anvandarId={anvandarId} epost={epost} onRaderat={onRaderat} onStang={() => setOppen(false)} />}
    </div>
  )
}

/** Säger vad som försvinner, med turerna vid namn, och raderar först när man har skrivit ordet. */
function RaderaPanel({ anvandarId, epost, onRaderat, onStang }: { anvandarId: string; epost: string; onRaderat: () => void; onStang: () => void }) {
  const id = useId()
  const { lage, laddaOm } = useHamtad(useCallback(() => hamtaTurerMedDeltagare(), []))
  const [text, setText] = useState('')
  const [status, setStatus] = useState<'redo' | 'raderar' | 'raderat'>('redo')
  const [fel, setFel] = useState('')

  async function radera(e: FormEvent) {
    e.preventDefault()
    if (lage.lage !== 'klar' || status !== 'redo') return
    if (!arBekraftad(text)) return setFel(`Skriv ”${BEKRAFTELSE}” i fältet för att bekräfta.`)
    setFel('')
    setStatus('raderar')
    const gick = await raderaKontot()
    setStatus(gick ? 'raderat' : 'redo')
    if (!gick) setFel('Det gick inte att radera kontot. Kontrollera uppkopplingen och försök igen.')
  }

  if (status === 'raderat')
    return (
      <Panel etikett="Kontot är raderat" rubrik={<h2 className="text-2xl">Kontot är raderat</h2>} mitten liten onStang={onRaderat} fot={<Button onClick={onRaderat}>Till startsidan</Button>}>
        <p role="status">Ditt konto och allt som bara var ditt är borttaget. Tack för att du provade MinVandring.</p>
      </Panel>
    )

  const turer = lage.lage === 'klar' ? turerVidRadering(lage.data, anvandarId) : null
  return (
    <Panel
      etikett="Radera kontot"
      rubrik={<h2 className="text-2xl">Radera kontot</h2>}
      mitten
      liten
      // Medan kontot raderas stängs inte rutan, så att man ser hur det gick.
      onStang={() => status === 'redo' && onStang()}
      fot={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="submit" form={`${id}-formular`} variant="outline" className="w-full text-destructive sm:w-auto" disabled={!turer || status === 'raderar'}>
            {status === 'raderar' ? 'Raderar …' : 'Radera kontot'}
          </Button>
          <Button variant="ghost" className="w-full sm:w-auto" onClick={onStang} disabled={status === 'raderar'}>
            Avbryt
          </Button>
          {fel && (
            <p id={`${id}-fel`} role="alert" className="text-sm text-destructive">
              {fel}
            </p>
          )}
        </div>
      }
    >
      <form id={`${id}-formular`} onSubmit={(e) => void radera(e)} noValidate className="space-y-4">
        <p>
          Kontot <span className="font-medium break-all">{epost}</span> raderas direkt och går inte att få tillbaka. Mitt förråd, dina recept, packlistor, lärdomar, vänner och kostbehov försvinner.
        </p>
        {lage.lage === 'laddar' && (
          <div aria-busy>
            <span className="sr-only">Hämtar dina turer</span>
            <Skelett className="h-16 w-full" />
          </div>
        )}
        {lage.lage === 'fel' && <Laddfel vad="dina turer" onForsokIgen={() => void laddaOm()} />}
        {turer && <Turlista rubrik="De här turerna raderas" text="Ingen annan i dem har ett konto." turer={turer.raderas} />}
        {turer && <Turlista rubrik="De här turerna får en ny ägare" text="De finns kvar för de andra, och en av dem blir ägare." turer={turer.nyAgare} />}
        <label className="block space-y-1">
          <span className="block text-sm font-medium">Skriv ”{BEKRAFTELSE}” för att bekräfta</span>
          <Input
            value={text}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={!!fel && !arBekraftad(text)}
            aria-describedby={fel ? `${id}-fel` : undefined}
            onChange={(e) => {
              setText(e.target.value)
              setFel('')
            }}
          />
        </label>
      </form>
    </Panel>
  )
}

function Turlista({ rubrik, text, turer }: { rubrik: string; text: string; turer: TurMedDeltagare[] }) {
  if (turer.length === 0) return null
  return (
    <div className="space-y-1">
      <h3 className="font-sans text-base font-semibold">{rubrik}</h3>
      <p className="text-sm text-muted-foreground">{text}</p>
      <ul className="list-disc space-y-1 pl-5">
        {turer.map((t) => (
          <li key={t.id} className="break-words">
            {t.namn}
          </li>
        ))}
      </ul>
    </div>
  )
}
