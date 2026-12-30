import { useState } from 'react'
import { textknappStil } from '@/components/ui/knappStil'
import { useLardomar } from '@/moduler/komihag/hookar/useLardomar'
import { delaUpp, franText, type Amne } from '@/moduler/komihag/logik/lardomar'

const VISAS = 2

/**
 * Dina lärdomar från andra turer i vissa ämnen, där de behövs: packningen på fliken Packning och maten på fliken Mat. De
 * två senaste syns och resten fälls ut. Visar inget utan lärdomar eller när de inte gick att hämta.
 */
export function LardomarFran({ turId, amnen }: { turId: string; amnen: readonly Amne[] }) {
  const { lage } = useLardomar()
  const [alla, setAlla] = useState(false)
  if (lage.lage !== 'klar') return null
  const lardomar = delaUpp(lage.lardomar, turId).tidigare.filter((l) => amnen.includes(l.amne))
  if (lardomar.length === 0) return null
  return (
    <section aria-label="Kom ihåg från dina andra turer" className="rounded-ruta border border-accent/25 bg-accent-soft px-4 py-3 print:hidden">
      <ul className="space-y-2">
        {(alla ? lardomar : lardomar.slice(0, VISAS)).map((l) => (
          <li key={l.id} className="text-sm break-words">
            {l.tur_namn && <span className="font-semibold">{franText(l)}: </span>}
            {l.text}
          </li>
        ))}
      </ul>
      {lardomar.length > VISAS && (
        <button type="button" aria-expanded={alla} onClick={() => setAlla(!alla)} className={textknappStil}>
          {alla ? 'Visa färre' : `Visa alla ${lardomar.length}`}
        </button>
      )}
    </section>
  )
}
