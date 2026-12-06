import { Pencil, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { VemAterOchBar, type Person } from '@/moduler/mat/komponenter/VemAterOchBar'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { Segmentval } from '@/components/ui/segmentval'
import { MANGDVAL } from '@/moduler/mat/logik/helaTuren'

export type { Person }

/**
 * Vem som äter en rätt i en måltid och vem som bär den. Gäller alla rader i gruppen, till exempel alla sex
 * puddingar. Alla ikryssade betyder att alla äter, och då sparas inga ätare. Med delas (Hela turen) väljs också om
 * mängden gäller per person eller för hela gruppen.
 */
export function RadPanel({
  rubrik,
  undertext,
  personer,
  farger,
  barsAv,
  atare,
  delas,
  onSpara,
  onStang,
  onAndra,
  onTaBort,
  aterfokus,
}: {
  rubrik: string
  /** Till exempel "Lunch dag 1, 6 st". */
  undertext: string
  personer: readonly Person[]
  farger: ReadonlyMap<string, string>
  barsAv: string | null
  /** De som äter i dag. Tom: alla. */
  atare: readonly string[]
  /** Bara för Hela turen: mängden gäller hela gruppen. Utan den visas inget val. */
  delas?: boolean
  onSpara: (barsAv: string | null, atare: string[], delas: boolean) => Promise<boolean>
  onStang: () => void
  /** Bara för Hela turen, som inte har någon dagvy: Ändra saken och Ta bort. */
  onAndra?: () => void
  onTaBort?: () => Promise<boolean>
  /** Det som ska få fokus när panelen stängs, när den öppnades utan att man tryckte på något. */
  aterfokus?: () => HTMLElement | null
}) {
  const [barare, setBarare] = useState<string | null>(barsAv)
  const [ater, setAter] = useState<Set<string>>(() => new Set(atare.length > 0 ? atare : personer.map((p) => p.id)))
  const [grupp, setGrupp] = useState(!!delas)
  const mangdId = useId()
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState<string | null>(null)

  async function spara() {
    if (ater.size === 0) {
      setFel('Välj minst en som äter.')
      return
    }
    setSparar(true)
    setFel(null)
    const alla = personer.every((p) => ater.has(p.id))
    const ok = await onSpara(barare, alla ? [] : personer.filter((p) => ater.has(p.id)).map((p) => p.id), grupp)
    setSparar(false)
    if (ok) onStang()
    else setFel('Det gick inte att spara. Kontrollera uppkopplingen och försök igen.')
  }

  return (
    <Panel
      aterfokus={aterfokus}
      mitten
      etikett={`Vem bär och äter ${rubrik}`}
      onStang={onStang}
      rubrik={
        <div className="space-y-1">
          <h2 className="text-2xl break-words">{rubrik}</h2>
          <p className="text-sm text-muted-foreground">{undertext}</p>
        </div>
      }
      fot={
        <div className="space-y-2">
          {fel && (
            <p role="alert" className="text-sm text-destructive">
              {fel}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button disabled={sparar} onClick={spara}>
              {sparar ? 'Sparar …' : 'Spara'}
            </Button>
            <Button variant="outline" onClick={onStang}>
              Avbryt
            </Button>
            {(onAndra || onTaBort) && (
              <span className="ml-auto flex flex-wrap gap-2">
                {onAndra && (
                  <Button variant="ghost" onClick={onAndra}>
                    <Pencil className="size-4" aria-hidden />
                    Ändra
                  </Button>
                )}
                {onTaBort && (
                  <Button
                    variant="ghost"
                    disabled={sparar}
                    onClick={async () => {
                      if (!(await onTaBort())) setFel('Det gick inte att ta bort. Kontrollera uppkopplingen och försök igen.')
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden />
                    Ta bort
                  </Button>
                )}
              </span>
            )}
          </div>
        </div>
      }
    >
      {delas !== undefined && (
        <div className="mb-5 space-y-2">
          <h3 id={mangdId} className="font-sans text-base font-semibold">
            Mängden gäller
          </h3>
          <Segmentval aria-labelledby={mangdId} segment={MANGDVAL} vald={grupp ? 'grupp' : 'person'} onValj={(v) => setGrupp(v === 'grupp')} />
        </div>
      )}
      <VemAterOchBar
        personer={personer}
        farger={farger}
        atare={ater}
        onAtare={setAter}
        barare={barare}
        onBarare={setBarare}
        aterHjalp="Mängderna i inköpslistan räknas efter dem som äter."
      />
    </Panel>
  )
}
