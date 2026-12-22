import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { datumIntervall } from '@/moduler/turer'
import { uppdateraTurer, type Turfraga } from '@/moduler/packning/hookar/kopplingar'

const turtext = (antal: number) => (antal === 1 ? '1 tur' : `${antal} turer`)

/** Frågan efter att en sak i förrådet har ändrats: vilka kommande turer som ska få ändringen. Alla är valda från början. */
export function UppdateraTurer({ fraga, onKlar, onStang }: { fraga: Turfraga; onKlar: (text: string) => void; onStang: () => void }) {
  const [valda, setValda] = useState<ReadonlySet<string>>(() => new Set(fraga.turer.map((t) => t.tur.id)))
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState(false)

  async function uppdatera() {
    setSparar(true)
    setFel(false)
    const ok = await uppdateraTurer(fraga.sak.id, [...valda])
    setSparar(false)
    if (ok) onKlar(`${fraga.sak.namn} är uppdaterad i ${turtext(valda.size)}.`)
    else setFel(true)
  }

  return (
    <Panel
      etikett="Uppdatera dina turer?"
      rubrik={<h2 className="text-2xl">Uppdatera dina turer?</h2>}
      mitten
      liten
      onStang={onStang}
      fot={
        <div className="space-y-3">
          {fel && (
            <p role="alert" className="text-sm text-destructive">
              Det gick inte att uppdatera. Kontrollera uppkopplingen och försök igen.
            </p>
          )}
          <Button className="w-full" disabled={sparar || valda.size === 0} onClick={() => void uppdatera()}>
            {sparar ? 'Uppdaterar …' : valda.size === 0 ? 'Välj en tur' : `Uppdatera ${turtext(valda.size)}`}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Saken är sparad i ditt förråd. Den ligger också i de här turerna. Ändringen syns för alla i turen.</p>
        <ul className="divide-y divide-border">
          {fraga.turer.map(({ tur, andringar }) => (
            <li key={tur.id}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-primary"
                  checked={valda.has(tur.id)}
                  onChange={(e) => {
                    const pa = e.target.checked
                    setValda((v) => (pa ? new Set([...v, tur.id]) : new Set([...v].filter((id) => id !== tur.id))))
                  }}
                />
                <span className="min-w-0">
                  <span className="block font-medium break-words">{tur.namn}</span>
                  {tur.avresa && <span className="block text-sm text-muted-foreground">{datumIntervall(tur.avresa, tur.hemkomst)}</span>}
                  {andringar.map((a) => (
                    <span key={a} className="block text-sm break-words">
                      {a.charAt(0).toUpperCase() + a.slice(1)}
                    </span>
                  ))}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  )
}
