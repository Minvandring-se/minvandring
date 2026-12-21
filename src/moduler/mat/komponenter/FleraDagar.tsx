import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { maltidsord, type Matdag } from '@/moduler/mat/logik/mat'
import type { Maltid } from '@/lib/typer'
import { cn } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/**
 * Samma på fler dagar i Lägg till: rätten man väljer läggs i samma måltid på alla valda dagar, till exempel sju
 * frukostar. Hopfälld från början. Dagen man öppnade från är alltid vald.
 */
export function FleraDagar({
  dagar,
  maltid,
  startdag,
  valda,
  onAndra,
}: {
  dagar: readonly Matdag[]
  maltid: Maltid
  startdag: number
  valda: readonly number[]
  onAndra: (valda: number[]) => void
}) {
  const id = useId()
  const [oppen, setOppen] = useState(false)
  const start = dagar.find((d) => d.dag === startdag)
  if (dagar.length < 2 || !start) return null
  const startnamn = start.namn.toLowerCase()
  const ord = maltidsord(maltid)
  const sammanfattning = valda.length <= 1 ? `Bara ${ord} ${startnamn}` : `${ord.charAt(0).toUpperCase()}${ord.slice(1)} på ${valda.length} dagar`
  // I turens ordning: vandringsdagarna och sedan reservdagarna.
  const ordna = (nycklar: Set<number>) => dagar.map((d) => d.dag).filter((d) => nycklar.has(d))

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <button
        type="button"
        aria-expanded={oppen}
        aria-controls={`${id}-dagar`}
        onClick={() => setOppen((o) => !o)}
        className={cn('flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-muted', fokus)}
      >
        <span className="min-w-0">
          <span className="block font-medium">Samma på fler dagar</span>
          <span className="block text-sm text-muted-foreground">{sammanfattning}</span>
        </span>
        <ChevronDown className={cn('size-4 shrink-0 transition-transform', oppen && 'rotate-180')} aria-hidden />
      </button>
      <div id={`${id}-dagar`} hidden={!oppen} className="space-y-2 border-t border-border px-3 py-3">
        <fieldset>
          <legend className="sr-only">Dagar som får samma {ord}</legend>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1 sm:grid-cols-3">
            {dagar.map((d) => (
              <li key={d.dag}>
                <label className={cn('flex min-h-11 min-w-0 items-center gap-3', d.dag === startdag ? 'cursor-default' : 'cursor-pointer')}>
                  <input
                    type="checkbox"
                    checked={valda.includes(d.dag)}
                    disabled={d.dag === startdag}
                    onChange={(e) => {
                      const ny = new Set(valda)
                      if (e.target.checked) ny.add(d.dag)
                      else ny.delete(d.dag)
                      onAndra(ordna(ny))
                    }}
                    className="size-5 shrink-0 accent-primary"
                  />
                  <span className="min-w-0 break-words">
                    {d.namn}
                    {d.dag === startdag && <span className="block text-xs text-muted-foreground">Alltid med</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => onAndra(dagar.map((d) => d.dag))}>
            Alla dagar
          </Button>
          {valda.length > 1 && (
            <Button variant="ghost" onClick={() => onAndra([startdag])}>
              Bara {startnamn}
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground">En rätt du har hemma i skafferiet läggs bara på {startnamn}.</p>
      </div>
    </div>
  )
}
