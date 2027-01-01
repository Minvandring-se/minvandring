import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { datumIntervall } from '@/moduler/turer'
import { uppdateraTurer } from '@/moduler/packning/hookar/kopplingar'
import { samlaTurer, uppdateradText, type Turfraga } from '@/moduler/packning/logik/sakensTurer'

const turtext = (antal: number) => (antal === 1 ? '1 tur' : `${antal} turer`)

/**
 * Frågan efter att en eller flera saker i förrådet har ändrats: vilka kommande turer som ska få ändringen. Alla är valda
 * från början. Har flera saker ändrats är det ändå en enda fråga, med sakens namn före varje ändring.
 */
export function UppdateraTurer({ fraga, onKlar, onStang }: { fraga: Turfraga; onKlar: (text: string) => void; onStang: () => void }) {
  const turer = samlaTurer(fraga)
  const [valda, setValda] = useState<ReadonlySet<string>>(() => new Set(turer.map((t) => t.tur.id)))
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState(false)
  // Sakerna som redan har uppdaterats när en annan inte gick, så att ett nytt försök bara tar resten.
  const [klara, setKlara] = useState<ReadonlySet<string>>(new Set())

  async function uppdatera() {
    setSparar(true)
    setFel(false)
    const attGora = fraga.filter((f) => !klara.has(f.sak.id) && f.turer.some((t) => valda.has(t.tur.id)))
    const svar = await Promise.all(attGora.map((f) => uppdateraTurer(f.sak.id, f.turer.map((t) => t.tur.id).filter((t) => valda.has(t)))))
    setSparar(false)
    if (svar.every(Boolean)) return onKlar(uppdateradText(fraga, valda))
    setKlara(new Set([...klara, ...attGora.filter((_, i) => svar[i]).map((f) => f.sak.id)]))
    setFel(true)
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
              Det gick inte att uppdatera{klara.size > 0 && ' allt'}. Kontrollera uppkopplingen och försök igen.
            </p>
          )}
          <Button className="w-full" disabled={sparar || valda.size === 0} onClick={() => void uppdatera()}>
            {sparar ? 'Uppdaterar …' : valda.size === 0 ? 'Välj en tur' : `Uppdatera ${turtext(valda.size)}`}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {fraga.length === 1
            ? `${fraga[0].sak.namn} är sparad i ditt förråd och ligger också i de här turerna. Ändringen syns för alla i turen.`
            : 'Sakerna är sparade i ditt förråd. De ligger också i de här turerna. Ändringarna syns för alla i turen.'}
        </p>
        <ul className="divide-y divide-border">
          {turer.map(({ tur, andringar }) => (
            <li key={tur.id}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-primary"
                  // Efter ett halvt försök går turerna inte att välja om, eftersom en del redan är uppdaterat.
                  disabled={sparar || klara.size > 0}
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
                      {a}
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
