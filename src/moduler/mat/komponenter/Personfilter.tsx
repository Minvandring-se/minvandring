import { Valchips } from '@/components/ui/valchips'
import type { Person } from '@/moduler/mat/logik/matsedel'

/**
 * Personfiltret ovanför matsedeln: Hela gruppen eller en person åt gången, med personens färgprick. Den inloggade står
 * först, med "(du)".
 */
export function Personfilter({
  personer,
  farger,
  jag,
  vald,
  onValj,
}: {
  personer: readonly Person[]
  farger: ReadonlyMap<string, string>
  jag: string | null
  vald: string | null
  onValj: (person: string | null) => void
}) {
  const ordning = [...personer].sort((a, b) => Number(b.id === jag) - Number(a.id === jag))
  return (
    <Valchips
      etikett="Visa maten för"
      alla="Hela gruppen"
      val={ordning.map((p) => ({
        nyckel: p.id,
        namn: p.id === jag ? `${p.namn} (du)` : p.namn,
        ikon: <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: farger.get(p.id) }} />,
      }))}
      vald={vald ?? ''}
      onValj={(nyckel) => onValj(nyckel || null)}
    />
  )
}
