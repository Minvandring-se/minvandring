import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Framsteg } from '@/components/ui/framsteg'
import { Input } from '@/components/ui/input'
import type { Personvikt } from '@/moduler/packning/komponenter/ViktPanel'
import { granstext, gransText, overGrans, tolkaGrans } from '@/moduler/packning/logik/viktgrans'
import { cn } from '@/lib/utils'

/**
 * Personens egen gräns för startvikten, som alla i turen ser. Man sätter sin egen, och för en hund eller någon utan
 * konto gör de som får ändra i turen det. ofullstandig betyder att startvikten är det minsta den kan vara.
 */
export function Viktgrans({ person, ofullstandig, onSatt }: { person: Personvikt; ofullstandig: boolean; onSatt?: (id: string, kg: number | null) => Promise<boolean> }) {
  const id = useId()
  const [text, setText] = useState<string | null>(null)
  const [fel, setFel] = useState<string | null>(null)
  const [sparar, setSparar] = useState(false)
  const grans = person.grans ?? null
  const kanSatta = person.kanSattaGrans === true && onSatt !== undefined

  async function satt(kg: number | null) {
    setSparar(true)
    setFel(null)
    const ok = await onSatt!(person.id, kg)
    setSparar(false)
    if (ok) setText(null)
    else setFel('Det gick inte att spara maxvikten. Kontrollera uppkopplingen och försök igen.')
  }

  function spara(e: FormEvent) {
    e.preventDefault()
    const svar = tolkaGrans(text ?? '')
    if (!svar.ok) return setFel(svar.fel)
    void satt(svar.kg)
  }

  if (text !== null && kanSatta)
    return (
      <form onSubmit={spara} className="space-y-2 py-2">
        <label htmlFor={id} className="block font-medium">
          {person.jag ? 'Hur mycket vill du bära som mest?' : `Hur mycket ska ${person.namn} bära som mest?`}
        </label>
        <div className="flex items-center gap-2">
          <Input id={id} autoFocus inputMode="decimal" value={text} maxLength={8} onChange={(e) => setText(e.target.value)} aria-describedby={`${id}-hjalp`} aria-invalid={fel !== null} className="w-24" />
          <span>kg</span>
        </div>
        <p id={`${id}-hjalp`} className="text-sm text-muted-foreground">
          Jämförs med startvikten, alltså utan vatten. Alla i turen ser maxvikten.
        </p>
        {fel && (
          <p role="alert" className="text-sm text-destructive">
            {fel}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={sparar}>
            {sparar ? 'Sparar …' : 'Spara'}
          </Button>
          {grans !== null && (
            <Button variant="outline" disabled={sparar} onClick={() => void satt(null)}>
              Ta bort maxvikten
            </Button>
          )}
          <Button
            variant="ghost"
            disabled={sparar}
            onClick={() => {
              setText(null)
              setFel(null)
            }}
          >
            Avbryt
          </Button>
        </div>
      </form>
    )

  if (grans === null)
    return kanSatta ? (
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1">
        <p className="min-w-0 flex-1 basis-44">
          <span className="block font-medium">{person.jag ? 'Hur mycket vill du bära?' : 'Maxvikt'}</span>
          <span className="block text-sm text-muted-foreground">Appen säger till när ryggsäcken blir för tung.</span>
        </p>
        <Button variant="outline" className="shrink-0" onClick={() => setText('')}>
          Sätt maxvikt
        </Button>
      </div>
    ) : null

  const start = person.vikt.start
  const over = overGrans(start, grans) > 0
  return (
    <div className="space-y-1 pb-1">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p className="min-w-0 font-medium">Maxvikt {gransText(grans)} kg</p>
        {kanSatta && (
          <Button variant="ghost" className="-mr-2 shrink-0 text-primary" onClick={() => setText(gransText(grans))}>
            Ändra
          </Button>
        )}
      </div>
      <Framsteg varde={start / (grans * 1000)} etikett={`Startvikten av maxvikten${person.jag ? '' : ` för ${person.namn}`}`} fargKlass={over ? 'bg-accent' : undefined} />
      <p className={cn('text-sm first-letter:uppercase', over ? 'font-medium text-accent-strong' : 'text-muted-foreground')}>{granstext(start, grans, person.jag ? 'din' : 'sin', ofullstandig)}</p>
    </div>
  )
}
