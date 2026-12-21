import { useId } from 'react'
import { Datumfalt } from '@/components/ui/datumfalt'
import { Input } from '@/components/ui/input'
import { MAX_DAGAR, resansDagar, type Nar, type Narfel } from '@/moduler/turer/logik/nytur'

/**
 * Avresa, hemkomst och vandringsdagar, som kan stå samtidigt (Ny tur, Ändra uppgifter och Välj datum). Under fälten
 * står felet, eller hur lång resan är när båda datumen finns. Datumen står under varandra när formuläret är smalt.
 */
export function NarFalt({
  nar,
  fel,
  hjalp,
  onAndra,
}: {
  nar: Nar
  fel: Narfel | null
  /** Texten under fälten när inget fel finns och datumen inte är ifyllda. */
  hjalp: string
  onAndra: (nar: Nar) => void
}) {
  const id = useId()
  const resa = resansDagar(nar.avresa, nar.hemkomst)
  const under = fel ? null : resa !== null && resa <= MAX_DAGAR ? `Resan är ${resa === 1 ? '1 dag' : `${resa} dagar`}. Vandringsdagarna kan vara färre, men inte fler. Tomt blir ${resa}.` : hjalp
  return (
    <div className="@container space-y-3">
      <div className="grid grid-cols-1 gap-3 @xs:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={`${id}-avresa`} className="block text-sm font-medium">
            Avresa
          </label>
          <Datumfalt
            id={`${id}-avresa`}
            value={nar.avresa}
            aria-invalid={fel?.falt === 'datum'}
            aria-describedby={`${id}-under`}
            onChange={(e) => onAndra({ ...nar, avresa: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor={`${id}-hemkomst`} className="block text-sm font-medium">
            Hemkomst
          </label>
          <Datumfalt
            id={`${id}-hemkomst`}
            value={nar.hemkomst}
            min={nar.avresa || undefined}
            aria-invalid={fel?.falt === 'datum'}
            aria-describedby={`${id}-under`}
            onChange={(e) => onAndra({ ...nar, hemkomst: e.target.value })}
          />
        </div>
      </div>
      <div className="space-y-1">
        <label htmlFor={`${id}-dagar`} className="block text-sm font-medium">
          Vandringsdagar
        </label>
        <Input
          id={`${id}-dagar`}
          type="number"
          inputMode="numeric"
          min={1}
          max={resa !== null && resa <= MAX_DAGAR ? resa : MAX_DAGAR}
          step={1}
          placeholder={resa !== null && resa <= MAX_DAGAR ? String(resa) : undefined}
          value={nar.dagar}
          aria-invalid={fel?.falt === 'dagar'}
          aria-describedby={`${id}-under`}
          onChange={(e) => onAndra({ ...nar, dagar: e.target.value })}
          className="w-32"
        />
      </div>
      {fel ? (
        <p id={`${id}-under`} className="text-sm text-destructive">
          {fel.fel}
        </p>
      ) : (
        <p id={`${id}-under`} className="text-sm text-muted-foreground">
          {under}
        </p>
      )}
    </div>
  )
}
