import { Trash2 } from 'lucide-react'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Sektion } from '@/components/ui/sektion'
import { MALTIDER, type Matdag } from '@/moduler/mat/logik/mat'
import type { Maltidsrad, Ratt } from '@/lib/typer'

interface Props {
  dagar: readonly Matdag[]
  maltider: readonly Maltidsrad[]
  ratter: readonly Ratt[]
  kanAndra: boolean
  onTaBort: (rad: Maltidsrad) => void
}

/**
 * Måltider på dagar som inte längre finns i turen, för att turen har fått färre dagar eller reservdagar. De ligger kvar
 * och kommer tillbaka på sin dag om turen blir längre igen, men räknas inte i planen, vikten eller inköpslistan.
 */
export function MaltiderUtanforTuren({ dagar, maltider, ratter, kanAndra, onTaBort }: Props) {
  if (dagar.length === 0) return null
  const namn = new Map(ratter.map((r) => [r.id, r.namn]))
  return (
    <Sektion rubrik="Inte längre i turen" variant="accent">
      <p className="text-sm text-muted-foreground">
        Turen har färre dagar än när de här måltiderna lades in. De räknas inte i vikten eller inköpslistan. Gör turen längre igen, så hamnar de på sin dag,
        eller ta bort dem.
      </p>
      {dagar.map((dag) => (
        <div key={dag.dag} className="space-y-1">
          <h3 className="font-medium">{dag.namn}</h3>
          <ul className="divide-y divide-border">
            {MALTIDER.flatMap(({ nyckel, etikett }) =>
              maltider
                .filter((m) => m.dag === dag.dag && m.maltid === nyckel)
                .map((m) => (
                  <li key={m.id} className="flex min-h-11 items-center justify-between gap-3 py-1">
                    <span className="min-w-0 break-words">
                      <span className="text-muted-foreground">{etikett}:</span> {namn.get(m.ratt_id) ?? 'Okänd rätt'}
                    </span>
                    {kanAndra && (
                      <IkonKnapp etikett={`Ta bort ${namn.get(m.ratt_id) ?? 'rätten'} från ${dag.namn.toLowerCase()}`} onClick={() => onTaBort(m)}>
                        <Trash2 className="size-4" aria-hidden />
                      </IkonKnapp>
                    )}
                  </li>
                )),
            )}
          </ul>
        </div>
      ))}
    </Sektion>
  )
}
