import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { TomtLage } from '@/components/app/TomtLage'
import { dubblettSvar, dubblettText, type Dubblett, type Forslag } from '@/moduler/packning/logik/packlista'
import type { PackradRad } from '@/lib/typer'
import { listbredd } from '@/lib/utils'
import { hallIhop } from '@/lib/texter'

/**
 * Det gruppen behöver gemensamt: frågor om dubbletter, gemensamma saker som ingen tar med ännu och förslag på det
 * en grupp brukar behöva. Öppnas från bandet överst i packlistan (Saknasrad) och raden under den (Merrader), och står kvar medan man svarar.
 */
export function Gruppbehov({
  dubbletter,
  utanBarare,
  forslag,
  namn,
  kanAndra,
  kanTaMed,
  sparar,
  fel,
  onTaMed,
  onBehovs,
  onLaggTillForslag,
  onStang,
}: {
  dubbletter: readonly Dubblett[]
  utanBarare: readonly PackradRad[]
  forslag: readonly Forslag[]
  namn: ReadonlyMap<string, string>
  kanAndra: boolean
  /** Den inloggade är med i turen och kan ta på sig en gemensam sak. */
  kanTaMed: boolean
  sparar: boolean
  /** Felet från det man just tryckte på. Står i panelen, eftersom den ligger ovanpå sidan. */
  fel: string | null
  onTaMed: (rad: PackradRad) => void
  onBehovs: (d: Dubblett) => void
  onLaggTillForslag: (valda: Forslag[]) => void
  onStang: () => void
}) {
  const [valda, setValda] = useState<Set<string>>(new Set())
  const visaForslag = kanAndra && forslag.length > 0
  const tomt = dubbletter.length === 0 && utanBarare.length === 0 && !visaForslag

  return (
    <Panel
      etikett="Det gruppen behöver"
      mitten
      onStang={onStang}
      rubrik={<h2 className="text-2xl">Det gruppen behöver</h2>}
      fot={
        fel ? (
          <p role="alert" className="text-sm text-destructive">
            {fel}
          </p>
        ) : undefined
      }
    >
      <div className="space-y-5">
        {tomt && <TomtLage kompakt text="Inget saknas just nu." />}

        {utanBarare.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-base font-semibold">Ingen tar med ännu</h3>
            <ul className={`divide-y divide-border ${listbredd}`}>
              {utanBarare.map((r) => (
                <li key={r.id} className="flex min-h-11 items-center justify-between gap-3 py-2">
                  <span className="min-w-0 break-words">{hallIhop(r.namn)}</span>
                  {kanTaMed && (
                    <Button variant="ghost" className="shrink-0 px-3 whitespace-nowrap text-primary" disabled={sparar} onClick={() => onTaMed(r)}>
                      Jag tar med den
                      <span className="sr-only">: {r.namn}</span>
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {dubbletter.map((d) => (
          <div key={d.sort} className="space-y-3 rounded-lg border border-accent/25 bg-accent-soft p-3">
            <p className="font-medium text-accent-strong">{dubblettText(d, namn)}</p>
            {kanAndra && (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={sparar} onClick={() => onBehovs(d)}>
                  {dubblettSvar(d)}
                </Button>
              </div>
            )}
            <p className="text-sm text-muted-foreground">
              {kanAndra ? 'Behövs bara en? Ta bort den andra raden.' : 'Behövs bara en? Be en ägare eller redigerare ta bort den andra raden.'}
            </p>
          </div>
        ))}

        {visaForslag && (
          <fieldset className="space-y-2">
            <legend className="text-base font-semibold">Det här brukar en grupp behöva</legend>
            <ul className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
              {forslag.map((f) => (
                <li key={f.namn}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={valda.has(f.namn)}
                      onChange={(e) =>
                        setValda((v) => {
                          const ny = new Set(v)
                          if (e.target.checked) ny.add(f.namn)
                          else ny.delete(f.namn)
                          return ny
                        })
                      }
                      className="size-5 shrink-0 accent-primary"
                    />
                    <span>
                      {hallIhop(f.namn)}
                      {f.hjalp && <span className="block text-sm text-muted-foreground">{f.hjalp}</span>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <Button
              variant="ghost"
              className="text-primary"
              disabled={valda.size === 0 || sparar}
              onClick={() => {
                onLaggTillForslag(forslag.filter((f) => valda.has(f.namn)))
                setValda(new Set())
              }}
            >
              <Plus className="size-4" aria-hidden />
              Lägg till i listan
            </Button>
          </fieldset>
        )}
      </div>
    </Panel>
  )
}
