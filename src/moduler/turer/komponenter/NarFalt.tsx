import { useId, useState } from 'react'
import { Datumfalt } from '@/components/ui/datumfalt'
import { Input } from '@/components/ui/input'
import { MAX_DAGAR, MAX_RESERVDAGAR, medDatum, resansDagar, type Nar, type Narfel } from '@/moduler/turer/logik/nytur'

/**
 * Avresa, hemkomst och vandringsdagar, som kan stå samtidigt (Ändra turen och Välj datum), och reservdagarna i
 * Ändra turen. Ny tur visar bara datumen (baraDatum). Vandringsdagarna följer med datumen tills man skriver ett eget antal. Under fälten
 * står felet, eller hur lång resan är när båda datumen finns. Datumen står under varandra när formuläret är smalt.
 */
export function NarFalt({
  nar,
  fel,
  hjalp,
  onAndra,
  reserv,
  baraDatum = false,
}: {
  nar: Nar
  fel: Narfel | null
  /** Texten under fälten när inget fel finns och datumen inte är ifyllda. */
  hjalp: string
  onAndra: (nar: Nar) => void
  /** Reservdagarna, bredvid vandringsdagarna. Utan dem visas inte fältet. */
  reserv?: { varde: string; onAndra: (varde: string) => void }
  /** Bara avresa och hemkomst, i Ny tur. */
  baraDatum?: boolean
}) {
  const id = useId()
  const resa = resansDagar(nar.avresa, nar.hemkomst)
  // Har man skrivit ett eget antal vandringsdagar, eller har turen redan ett, ändras det inte av datumen.
  const [egnaDagar, setEgnaDagar] = useState(nar.dagar !== '')
  const under = fel ? null : resa !== null && resa <= MAX_DAGAR ? `Resan är ${resa === 1 ? '1 dag.' : baraDatum ? `${resa} dagar.` : `${resa} dagar. Vandringsdagarna kan vara färre, men inte fler.`}` : hjalp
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
            onChange={(e) => onAndra(medDatum(nar, { avresa: e.target.value }, egnaDagar))}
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
            onChange={(e) => onAndra(medDatum(nar, { hemkomst: e.target.value }, egnaDagar))}
          />
        </div>
      </div>
      {!baraDatum && <div className={reserv && 'grid grid-cols-2 gap-3'}>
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
            onChange={(e) => {
              setEgnaDagar(e.target.value !== '')
              onAndra({ ...nar, dagar: e.target.value })
            }}
            className={reserv ? undefined : 'w-32'}
          />
        </div>
        {reserv && (
          <div className="space-y-1">
            <label htmlFor={`${id}-reserv`} className="block text-sm font-medium">
              Reservdagar
            </label>
            <Input
              id={`${id}-reserv`}
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_RESERVDAGAR}
              step={1}
              value={reserv.varde}
              aria-invalid={fel?.falt === 'reservdagar'}
              aria-describedby={fel?.falt === 'reservdagar' ? `${id}-under` : `${id}-reservhjalp`}
              onChange={(e) => reserv.onAndra(e.target.value)}
            />
          </div>
        )}
      </div>}
      {fel ? (
        <p id={`${id}-under`} className="text-sm text-destructive">
          {fel.fel}
        </p>
      ) : (
        <p id={`${id}-under`} className="text-sm text-muted-foreground">
          {under}
        </p>
      )}
      {reserv && (
        <p id={`${id}-reservhjalp`} className="text-sm text-muted-foreground">
          Reservdagar är extra dagar om vädret stoppar er. De skjuter fram larmtiden i färdplanen.
        </p>
      )}
    </div>
  )
}
