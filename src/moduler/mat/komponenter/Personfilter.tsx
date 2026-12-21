import { useId } from 'react'
import { Select } from '@/components/ui/select'
import type { Person } from '@/moduler/mat/logik/matsedel'

/**
 * Vems mat matsedeln visar, som en rullgardin bredvid Matsedel och Inköpslista: Hela gruppen eller en person åt gången.
 * Den inloggade står först, med "(du)".
 */
export function Personfilter({
  personer,
  jag,
  vald,
  onValj,
  className,
}: {
  personer: readonly Person[]
  jag: string | null
  vald: string | null
  onValj: (person: string | null) => void
  className?: string
}) {
  const id = useId()
  const ordning = [...personer].sort((a, b) => Number(b.id === jag) - Number(a.id === jag))
  return (
    <div className={className}>
      <label htmlFor={id} className="sr-only">
        Visa maten för
      </label>
      <Select id={id} value={vald ?? ''} onChange={(e) => onValj(e.target.value || null)} className="w-full min-w-0 pr-6 pl-2.5 sm:pl-3">
        <option value="">Hela gruppen</option>
        {ordning.map((p) => (
          <option key={p.id} value={p.id}>
            {p.id === jag ? `${p.namn} (du)` : p.namn}
          </option>
        ))}
      </Select>
    </div>
  )
}
