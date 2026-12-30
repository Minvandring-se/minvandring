import { Plus, Trash2 } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { Segmentval } from '@/components/ui/segmentval'
import { usePanelvakt } from '@/hooks/useUtkast'
import { lasMinne } from '@/lib/utkast'
import { skapaOmrostning } from '@/moduler/turer/hookar/useOmrostningar'
import {
  ALTERNATIV_MAX,
  FRAGA_MAX,
  KOMMENTAR_MAX,
  MAX_ALTERNATIV,
  MIN_ALTERNATIV,
  OMROSTNINGSTYPER,
  tolkaOmrostning,
  tomtAlternativ,
  type Alternativutkast,
  type Omrostningsfel,
  type Omrostningstyp,
} from '@/moduler/turer/logik/omrostning'
import { NarFalt } from '@/moduler/turer/komponenter/NarFalt'

interface Ifyllt {
  typ: Omrostningstyp
  fraga: string
  rader: Alternativutkast[]
}

const START: Ifyllt = { typ: 'datum', fraga: OMROSTNINGSTYPER[0].fraga, rader: [tomtAlternativ('1'), tomtAlternativ('2')] }

/** Ny omröstning: sorten, frågan och 2–8 alternativ. Datum fylls i som i Välj datum, de andra med namn och kommentar. */
export function NyOmrostningPanel({ turId, onSkapad, onStang }: { turId: string; onSkapad: () => void; onStang: () => void }) {
  const id = useId()
  const minnesnyckel = `ny-omrostning:${turId}`
  const [ifyllt, setIfyllt] = useState<Ifyllt>(() => lasMinne<Ifyllt>(minnesnyckel) ?? START)
  const [fel, setFel] = useState<Omrostningsfel | null>(null)
  const [sparar, setSparar] = useState(false)
  const { typ, fraga, rader } = ifyllt
  const andrat = OMROSTNINGSTYPER.every((t) => t.fraga !== fraga) || rader.some((r) => r.namn || r.kommentar || r.nar.avresa || r.nar.hemkomst || r.nar.dagar)
  const vakt = usePanelvakt(minnesnyckel, andrat, ifyllt)

  function andra(nytt: Partial<Ifyllt>) {
    setIfyllt((i) => ({ ...i, ...nytt }))
    setFel(null)
  }
  const andraRad = (nyckel: string, nytt: Partial<Alternativutkast>) => andra({ rader: rader.map((r) => (r.nyckel === nyckel ? { ...r, ...nytt } : r)) })

  function valjTyp(ny: Omrostningstyp) {
    // Frågan byts bara när man inte har skrivit en egen.
    const orord = !fraga.trim() || OMROSTNINGSTYPER.some((t) => t.fraga === fraga)
    andra({ typ: ny, ...(orord && { fraga: OMROSTNINGSTYPER.find((t) => t.varde === ny)!.fraga }) })
  }

  async function skapa(e: FormEvent) {
    e.preventDefault()
    const tolkad = tolkaOmrostning(typ, fraga, rader)
    if ('fel' in tolkad) return setFel(tolkad)
    setFel(null)
    setSparar(true)
    const ok = await skapaOmrostning(turId, tolkad.ny)
    setSparar(false)
    if (!ok) return setFel({ fel: 'Det gick inte att skapa omröstningen. Kontrollera uppkopplingen och försök igen.' })
    vakt.onSlang()
    onSkapad()
    onStang()
  }

  return (
    <Panel
      {...vakt}
      etikett="Ny omröstning"
      rubrik={<h2 className="text-2xl">Ny omröstning</h2>}
      onStang={onStang}
      fot={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="submit" form={`${id}-formular`} disabled={sparar} className="w-full sm:w-auto">
            {sparar ? 'Skapar …' : 'Skapa omröstning'}
          </Button>
          {fel && (
            <p role="alert" className="text-sm text-destructive">
              {fel.fel}
            </p>
          )}
        </div>
      }
    >
      <form id={`${id}-formular`} onSubmit={skapa} noValidate className="space-y-6">
        <div className="space-y-2">
          <p id={`${id}-sort`} className="text-sm font-medium">
            Vad ska ni rösta om?
          </p>
          <Segmentval aria-labelledby={`${id}-sort`} segment={OMROSTNINGSTYPER} vald={typ} onValj={valjTyp} />
        </div>
        <div className="space-y-1">
          <label htmlFor={`${id}-fraga`} className="block text-sm font-medium">
            Fråga
          </label>
          <Input
            id={`${id}-fraga`}
            value={fraga}
            maxLength={FRAGA_MAX}
            placeholder={typ === 'eget' ? 'Till exempel stuga eller tält?' : undefined}
            aria-invalid={fel?.nyckel === 'fraga' || undefined}
            onChange={(e) => andra({ fraga: e.target.value })}
          />
        </div>
        <ol className="space-y-4">
          {rader.map((r, i) => (
            <li key={r.nyckel}>
              <fieldset className="space-y-3 rounded-lg border border-border p-3">
                <legend className="sr-only">Alternativ {i + 1}</legend>
                <div className="flex min-h-11 items-center justify-between gap-2">
                  <span aria-hidden className="font-medium">
                    Alternativ {i + 1}
                  </span>
                  {rader.length > MIN_ALTERNATIV && (
                    <IkonKnapp etikett={`Ta bort alternativ ${i + 1}`} onClick={() => andra({ rader: rader.filter((x) => x.nyckel !== r.nyckel) })}>
                      <Trash2 className="size-4" aria-hidden />
                    </IkonKnapp>
                  )}
                </div>
                {typ === 'datum' ? (
                  <NarFalt nar={r.nar} fel={fel?.nyckel === r.nyckel ? (fel.nar ?? null) : null} hjalp="Fyll i avresa och hemkomst." onAndra={(nar) => andraRad(r.nyckel, { nar })} />
                ) : (
                  <>
                    <div className="space-y-1">
                      <label htmlFor={`${id}-namn-${r.nyckel}`} className="block text-sm font-medium">
                        {typ === 'plats' ? 'Led eller plats' : 'Namn'}
                      </label>
                      <Input
                        id={`${id}-namn-${r.nyckel}`}
                        value={r.namn}
                        maxLength={ALTERNATIV_MAX}
                        placeholder={typ === 'plats' ? 'Till exempel Padjelantaleden' : undefined}
                        aria-invalid={fel?.nyckel === r.nyckel || undefined}
                        aria-describedby={fel?.nyckel === r.nyckel ? `${id}-fel-${r.nyckel}` : undefined}
                        onChange={(e) => andraRad(r.nyckel, { namn: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor={`${id}-kommentar-${r.nyckel}`} className="block text-sm font-medium">
                        Kommentar (frivilligt)
                      </label>
                      <Input id={`${id}-kommentar-${r.nyckel}`} value={r.kommentar} maxLength={KOMMENTAR_MAX} onChange={(e) => andraRad(r.nyckel, { kommentar: e.target.value })} />
                    </div>
                    {fel?.nyckel === r.nyckel && (
                      <p id={`${id}-fel-${r.nyckel}`} className="text-sm text-destructive">
                        {fel.fel}
                      </p>
                    )}
                  </>
                )}
              </fieldset>
            </li>
          ))}
        </ol>
        {rader.length < MAX_ALTERNATIV && (
          <Button type="button" variant="outline" onClick={() => andra({ rader: [...rader, tomtAlternativ(String(Math.max(...rader.map((r) => Number(r.nyckel))) + 1))] })}>
            <Plus className="size-4" aria-hidden />
            Lägg till alternativ
          </Button>
        )}
        <p className="text-sm text-muted-foreground">Alla i turen ser svaren. Alternativen går inte att ändra när omröstningen är skapad.</p>
      </form>
    </Panel>
  )
}
