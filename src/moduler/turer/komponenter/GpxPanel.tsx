import { Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { kmFran, kmText, type Etappdag } from '@/moduler/turer/logik/etapper'
import { jamnaDagsslut, type GpxDag } from '@/moduler/turer/logik/gpx'
import { MAX_DAGAR } from '@/moduler/turer/logik/nytur'
import { uppraknade } from '@/lib/texter'

export interface GpxLage {
  filnamn: string
  /** Ökar för varje fil, så att kartan visar den nya leden. */
  nummer: number
  led: [number, number][]
  /** Så många dagar som filen delas på när turens antal inte är bestämt, annars null. */
  antal: number | null
  slut: number[]
  /** Filen hade en del per dag, så dagarna följer filen. Annars är leden delad jämnt i km. */
  enPerDag: boolean
  /** Index i slut för dagen vars slut flyttas, eller null. */
  flyttar: number | null
  ersattKm: boolean
}

/**
 * Förhandsvisningen av en GPX-fil: dagarna med km, var dagarna slutar och knappen som sparar. Kartan ovanför visar
 * dagarna, och när ett dagsslut flyttas trycker man på leden där.
 */
export function GpxPanel({
  lage,
  dagar,
  forslag,
  sparar,
  fel,
  onAndra,
  onSpara,
  onAvbryt,
}: {
  lage: GpxLage
  dagar: readonly Etappdag[]
  forslag: readonly GpxDag[]
  sparar: string | null
  fel: string | null
  onAndra: (lage: GpxLage) => void
  onSpara: () => void
  onAvbryt: () => void
}) {
  const etapp = (dag: number) => dagar.find((d) => d.dag === dag)?.etapp ?? null
  const harLinje = forslag.filter((f) => etapp(f.dag)?.linje).map((f) => String(f.dag))
  const harKm = forslag.some((f) => kmFran(etapp(f.dag)?.km) !== null)
  const total = forslag.reduce((s, f) => s + (f.km ?? 0), 0)

  return (
    <div className="space-y-3 rounded-ruta border border-border p-3">
      <div>
        <p className="font-semibold break-words">{lage.filnamn}</p>
        <p className="text-sm text-muted-foreground">
          {kmText(Math.round(total * 10) / 10)} fördelat på {forslag.length === 1 ? 'en dag' : `${forslag.length} dagar`}.{' '}
          {forslag.length > 1 && (lage.enPerDag ? 'Dagarna följer filen.' : 'Leden är delad jämnt i km. Flytta var en dag slutar till rätt stuga.')}
        </p>
        {forslag.length < dagar.length && (
          <p className="text-sm text-muted-foreground">Leden räcker till {forslag.length === 1 ? 'en dag' : `${forslag.length} dagar`}. Resten av dagarna får ingen linje.</p>
        )}
      </div>

      {lage.antal !== null && (
        <div className="flex items-center justify-between gap-3">
          <p className="font-medium">Vandringsdagar</p>
          <div role="group" aria-label="Vandringsdagar" className="flex items-center gap-1">
            {([-1, 1] as const).map((steg) => (
              <Button
                key={steg}
                variant="outline"
                size="ikon"
                className={steg === 1 ? 'order-last' : undefined}
                aria-label={steg === 1 ? 'En dag till' : 'En dag färre'}
                disabled={sparar !== null || (steg === 1 ? lage.antal! >= MAX_DAGAR : lage.antal! <= 1)}
                onClick={() => onAndra({ ...lage, antal: lage.antal! + steg, slut: jamnaDagsslut(lage.led, lage.antal! + steg), enPerDag: false, flyttar: null })}
              >
                {steg === 1 ? <Plus className="size-4" aria-hidden /> : <Minus className="size-4" aria-hidden />}
              </Button>
            ))}
            <span aria-live="polite" className="min-w-9 text-center font-semibold tabular-nums">
              {lage.antal}
            </span>
          </div>
        </div>
      )}

      <ol className="divide-y divide-border">
        {forslag.map((f, i) => {
          const skrivet = kmFran(etapp(f.dag)?.km)
          const flyttarDenna = lage.flyttar === i
          return (
            <li key={f.dag} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
              <div className="min-w-0">
                <p className="font-medium">
                  Dag {f.dag}: {f.km !== null ? kmText(f.km) : 'för lång för en etapp'}
                </p>
                {skrivet !== null && f.km !== null && skrivet !== f.km && <p className="text-sm text-muted-foreground">Ni har skrivit {kmText(skrivet)}.</p>}
                {flyttarDenna && (
                  <p className="text-sm font-semibold text-accent-strong" aria-live="polite">
                    Tryck på leden där dag {f.dag} ska sluta.
                  </p>
                )}
              </div>
              {i < forslag.length - 1 && (
                <Button variant={flyttarDenna ? 'ghost' : 'outline'} disabled={sparar !== null} onClick={() => onAndra({ ...lage, flyttar: flyttarDenna ? null : i })}>
                  {flyttarDenna ? 'Avbryt flytt' : 'Flytta slutet'}
                </Button>
              )}
            </li>
          )
        })}
      </ol>

      {harKm && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" checked={lage.ersattKm} onChange={(e) => onAndra({ ...lage, ersattKm: e.target.checked })} className="size-5 shrink-0 accent-primary" />
          Använd filens km även för dagar där ni redan har skrivit km
        </label>
      )}
      {harLinje.length > 0 && (
        <p className="text-sm">
          {harLinje.length === 1 ? `Dag ${harLinje[0]} har redan en linje. Den ersätts` : `Dagarna ${uppraknade(harLinje)} har redan linjer. De ersätts`} när du sparar.
        </p>
      )}
      {fel && <p className="text-sm font-semibold text-accent-strong">{fel}</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={sparar !== null} onClick={onSpara}>
          {sparar ?? (forslag.length === 1 ? 'Spara dagen' : 'Spara dagarna')}
        </Button>
        <Button variant="ghost" disabled={sparar !== null} onClick={onAvbryt}>
          Avbryt
        </Button>
      </div>
    </div>
  )
}
