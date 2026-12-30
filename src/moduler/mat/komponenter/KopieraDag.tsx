import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { farText, fyllsI, kanFa } from '@/moduler/mat/logik/kopieraDag'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import type { Matdag } from '@/moduler/mat/logik/mat'
import { cn } from '@/lib/utils'

/**
 * Samma mat på fler dagar: väljer vilka dagar som får samma rätter som dagen. Bara tomma måltider fylls i, så inget
 * som redan är planerat ändras. Vandringsdagarna är valda från början, reservdagarna inte.
 */
export function KopieraDag({
  dag,
  dagar,
  data,
  datum,
  onSpara,
  onStang,
}: {
  dag: Matdag
  dagar: readonly Matdag[]
  data: Matsedelsdata
  /** "fre 12 feb", eller null. */
  datum: (dag: Matdag) => string | null
  onSpara: (till: number[]) => Promise<boolean>
  onStang: () => void
}) {
  const underlag = { maltider: data.maltider, atare: data.atare, ratter: data.uppslag.ratter }
  const kan = kanFa(dag.dag, dagar, underlag)
  const [valda, setValda] = useState<ReadonlySet<number>>(() => new Set(kan.filter((d) => !d.reserv).map((d) => d.dag)))
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState(false)
  const till = kan.map((d) => d.dag).filter((d) => valda.has(d))
  const namn = dag.namn.toLowerCase()

  async function spara() {
    setSparar(true)
    setFel(false)
    const ok = await onSpara(till)
    setSparar(false)
    if (!ok) setFel(true)
  }

  return (
    <Panel
      etikett={`Samma mat som ${namn}`}
      onStang={onStang}
      rubrik={
        <div className="space-y-1">
          <h2 className="text-2xl">Samma mat som {namn}</h2>
          <p className="text-sm text-muted-foreground">Bara tomma måltider fylls i. Det ni redan har planerat är kvar.</p>
        </div>
      }
      fot={
        <div className="space-y-2">
          {fel && (
            <p role="alert" className="text-sm text-destructive">
              Det gick inte att kopiera maten. Kontrollera uppkopplingen och försök igen.
            </p>
          )}
          <Button disabled={sparar || till.length === 0} onClick={() => void spara()}>
            {sparar ? 'Kopierar …' : till.length === 0 ? 'Välj minst en dag' : `Kopiera till ${till.length === 1 ? '1 dag' : `${till.length} dagar`}`}
          </Button>
        </div>
      }
    >
      <fieldset>
        <legend className="sr-only">Dagar som får samma mat</legend>
        <ul className="space-y-2">
          {kan.map((d) => {
            const vald = valda.has(d.dag)
            return (
              <li key={d.dag}>
                <label
                  className={cn(
                    'flex min-h-13 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
                    vald ? 'border-primary bg-primary-soft' : 'border-border bg-card hover:bg-muted',
                  )}
                >
                  <input
                    type="checkbox"
                    checked={vald}
                    onChange={() => {
                      const ny = new Set(valda)
                      if (vald) ny.delete(d.dag)
                      else ny.add(d.dag)
                      setValda(ny)
                    }}
                    className="size-5 shrink-0 accent-primary"
                  />
                  <span className="min-w-0">
                    <span className="block font-medium">{[d.namn, datum(d)].filter(Boolean).join(', ')}</span>
                    <span className="block text-sm text-muted-foreground">{farText(fyllsI(dag.dag, d.dag, underlag))}</span>
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
      </fieldset>
    </Panel>
  )
}
