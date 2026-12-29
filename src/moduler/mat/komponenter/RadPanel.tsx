import { Pencil, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { VemAterOchBar, type Person } from '@/moduler/mat/komponenter/VemAterOchBar'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Panel } from '@/components/ui/panel'
import { Segmentval } from '@/components/ui/segmentval'
import { Kostvarningar } from '@/moduler/mat/komponenter/Kostvarningar'
import type { Varning } from '@/moduler/mat/logik/kost'
import { MANGDVAL } from '@/moduler/mat/logik/helaTuren'
import { ALLA_DELAR, type Turlage } from '@/moduler/mat/logik/mat'

export type { Person }

/**
 * Vem som äter en rätt i en måltid och vem som bär den. Gäller alla rader i gruppen, till exempel alla sex
 * puddingar. Alla ikryssade betyder att alla äter, och då sparas inga ätare. Med lage (Hela turen) väljs också om
 * mängden gäller per person och dag, per person för hela turen eller för hela gruppen. Alla delar (barsAv är ALLA_DELAR) finns bara för det som är i
 * portioner: det som är för hela gruppen har alltid en bärare.
 */
export function RadPanel({
  rubrik,
  undertext,
  personer,
  farger,
  barsAv,
  atare,
  lage,
  varningar = [],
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
  /** En deltagare, ALLA_DELAR eller null när ingen bär. */
  barsAv: string | null
  /** De som äter i dag. Tom: alla. */
  atare: readonly string[]
  /** Bara för Hela turen: vad mängden gäller. Utan den visas inget val. */
  lage?: Turlage
  /** Bara för Hela turen: kostvarningarna för dem som äter saken i dag. En rätt har sina i dagvyn. */
  varningar?: readonly Varning[]
  onSpara: (barsAv: string | null, atare: string[], lage: Turlage | undefined) => Promise<boolean>
  onStang: () => void
  /** Bara för Hela turen, som inte har någon dagvy: Ändra saken och Ta bort, som ikonknappar i huvudet. */
  onAndra?: () => void
  onTaBort?: () => Promise<boolean>
  /** Det som ska få fokus när panelen stängs, när den öppnades utan att man tryckte på något. */
  aterfokus?: () => HTMLElement | null
}) {
  const [barare, setBarare] = useState<string | null>(barsAv)
  const [ater, setAter] = useState<Set<string>>(() => new Set(atare.length > 0 ? atare : personer.map((p) => p.id)))
  const [valtLage, setLage] = useState<Turlage | undefined>(lage)
  const grupp = valtLage === 'grupp'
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
    const ok = await onSpara(barare, alla ? [] : personer.filter((p) => ater.has(p.id)).map((p) => p.id), valtLage)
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
        // Ändra och Ta bort (Hela turen) står i huvudet före Stäng, med Ta bort längst ut.
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-2xl break-words">{rubrik}</h2>
            <p className="text-sm text-muted-foreground">{undertext}</p>
          </div>
          {(onAndra || onTaBort) && (
            <div className="-mt-1 flex shrink-0">
              {onAndra && (
                <IkonKnapp etikett={`Ändra ${rubrik}`} title="Ändra" onClick={onAndra}>
                  <Pencil className="size-5" aria-hidden />
                </IkonKnapp>
              )}
              {onTaBort && (
                <IkonKnapp
                  etikett={`Ta bort ${rubrik}`}
                  title="Ta bort"
                  disabled={sparar}
                  onClick={async () => {
                    if (!(await onTaBort())) setFel('Det gick inte att ta bort. Kontrollera uppkopplingen och försök igen.')
                  }}
                >
                  <Trash2 className="size-5" aria-hidden />
                </IkonKnapp>
              )}
            </div>
          )}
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
          </div>
        </div>
      }
    >
      <Kostvarningar varningar={varningar} className="mb-5" />
      {valtLage !== undefined && (
        <div className="mb-5 space-y-2">
          <h3 id={mangdId} className="font-sans text-base font-semibold">
            Mängden gäller
          </h3>
          <Segmentval
            aria-labelledby={mangdId}
            segment={MANGDVAL}
            vald={valtLage}
            onValj={(v) => {
              setLage(v)
              // Det som är för hela gruppen delas inte upp, så Alla delar blir Ingen än.
              if (v === 'grupp' && barare === ALLA_DELAR) setBarare(null)
            }}
          />
          <p role="status" className="text-sm text-muted-foreground">
            {grupp && 'Det som är för hela gruppen delas inte upp, så en person bär det.'}
          </p>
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
        allaDelar={!grupp}
      />
    </Panel>
  )
}
