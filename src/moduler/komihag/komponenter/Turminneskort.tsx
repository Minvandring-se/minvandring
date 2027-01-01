import { useState } from 'react'
import { Link } from 'react-router'
import { textlankStil } from '@/components/ui/knappStil'
import { arstidFor, arstidsbild } from '@/lib/arstid'
import { cn } from '@/lib/utils'
import type { Turminne } from '@/moduler/komihag/logik/svar'
import { datumIntervall, turdelAdress } from '@/moduler/turer'

const VISAS = 4

/** En tur på sidan Kom ihåg: årstidens bild, betyget och det man skrev. Svaren på frågorna går att ta bort på en gång. */
export function Turminneskort({ tur, onTaBortSvar }: { tur: Turminne; onTaBortSvar: () => Promise<boolean> }) {
  const [alla, setAlla] = useState(false)
  const [fel, setFel] = useState(false)
  async function taBort() {
    if (!window.confirm(`Ta bort dina svar om ${tur.namn}? Betyget och svaren försvinner från Kom ihåg.`)) return
    setFel(!(await onTaBortSvar()))
  }
  return (
    <li className="flex flex-col overflow-hidden rounded-[1.375rem] border border-border bg-card">
      <img {...arstidsbild(arstidFor(tur.avresa))} sizes="(min-width: 1024px) 24rem, 100vw" alt="" loading="lazy" className="h-36 w-full object-cover" />
      <div className="flex flex-1 flex-col gap-2 px-5 pt-4 pb-3">
        <div>
          {tur.avresa && <p className="text-sm text-muted-foreground">{datumIntervall(tur.avresa, tur.hemkomst, true)}</p>}
          <h3 className="text-2xl break-words">{tur.namn}</h3>
        </div>
        {tur.betyg !== null && (
          <p className="flex items-center gap-1.5 font-semibold">
            <span className="sr-only">Betyg </span>
            {[1, 2, 3, 4, 5].map((n) => (
              <span key={n} aria-hidden className={cn('h-2 w-6 rounded-full', n <= tur.betyg! ? 'bg-primary' : 'bg-muted')} />
            ))}
            <span className="ml-1 text-sm">{tur.betyg} av 5</span>
          </p>
        )}
        {tur.rader.length > 0 && (
          <ul className="space-y-1">
            {(alla ? tur.rader : tur.rader.slice(0, VISAS)).map((r, i) => (
              <li key={i} className="break-words">
                {r}
              </li>
            ))}
          </ul>
        )}
        {fel && (
          <p role="alert" className="text-sm text-destructive">
            Det gick inte att ta bort. Försök igen.
          </p>
        )}
        <div className="mt-auto flex flex-wrap gap-x-5">
          {tur.rader.length > VISAS && (
            <button type="button" aria-expanded={alla} onClick={() => setAlla(!alla)} className={cn(textlankStil, 'text-sm')}>
              {alla ? 'Visa färre' : `Visa alla ${tur.rader.length}`}
            </button>
          )}
          {tur.turId && (
            <Link to={turdelAdress(tur.turId, 'oversikt')} aria-label={`Öppna ${tur.namn}`} className={cn(textlankStil, 'text-sm')}>
              Öppna turen
            </Link>
          )}
          {tur.svar.length > 0 && (
            <button type="button" onClick={taBort} aria-label={`Ta bort svaren om ${tur.namn}`} className={cn(textlankStil, 'text-sm')}>
              Ta bort svaren
            </button>
          )}
        </div>
      </div>
    </li>
  )
}
