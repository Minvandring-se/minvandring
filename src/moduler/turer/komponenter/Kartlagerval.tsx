import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import { Ikon } from '@/components/ikoner/Ikon'
import { Button } from '@/components/ui/button'
import { LAGERIKONER } from '@/moduler/turer/komponenter/lagerikoner'
import { LAGERTYPER, type Lagertyp } from '@/moduler/turer/logik/kartlager'
import { cn } from '@/lib/utils'

/**
 * Vad som visas på kartan ur OpenStreetMap: leder, stugor och platser. Knappen fäller ut valen, som också förklarar
 * märkena på kartan.
 */
export function Kartlagerval({ val, onAndra }: { val: ReadonlySet<Lagertyp>; onAndra: (val: ReadonlySet<Lagertyp>) => void }) {
  const [oppen, setOppen] = useState(false)
  const id = useId()

  function vaxla(typ: Lagertyp) {
    const nytt = new Set(val)
    if (!nytt.delete(typ)) nytt.add(typ)
    onAndra(nytt)
  }

  return (
    <div className="space-y-2">
      <Button variant="outline" aria-expanded={oppen} aria-controls={id} onClick={() => setOppen((o) => !o)}>
        Leder och platser
        <ChevronDown className={cn('transition-transform motion-reduce:transition-none', oppen && 'rotate-180')} aria-hidden />
      </Button>
      <div id={id} hidden={!oppen} className="space-y-2">
        <div role="group" aria-label="Visa på kartan" className="flex flex-wrap gap-2">
          {LAGERTYPER.map((t) => {
            const vald = val.has(t.nyckel)
            return (
              <button
                key={t.nyckel}
                type="button"
                aria-pressed={vald}
                onClick={() => vaxla(t.nyckel)}
                className={cn(
                  'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  vald ? 'border-primary bg-primary font-semibold text-primary-foreground hover:bg-primary-hover' : 'border-border bg-card text-foreground hover:bg-muted',
                )}
              >
                <Ikon namn={LAGERIKONER[t.nyckel]} storlek={20} />
                {t.namn}
              </button>
            )
          })}
        </div>
        <p className="text-sm text-muted-foreground">
          Mest från OpenStreetMap, där vem som helst kan bidra. Kontrollera det ni är beroende av, som vatten, stugor och bussar, innan ni går.
        </p>
      </div>
    </div>
  )
}
