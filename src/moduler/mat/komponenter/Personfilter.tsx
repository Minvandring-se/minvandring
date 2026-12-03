import { X } from 'lucide-react'
import { Initial } from '@/moduler/mat/komponenter/Initial'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Valchips } from '@/components/ui/valchips'
import type { Person } from '@/moduler/mat/logik/matsedel'
import { cn } from '@/lib/utils'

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

/**
 * En kort förklaring av rutorna: initialen till vänster är den som bär, och texten till höger vilka som äter. Exemplen
 * är turens egna personer. Den kan stängas, och det sparas på enheten.
 */
export function Rutforklaring({
  barare,
  farg,
  exempel,
  onStang,
  className,
}: {
  /** Namnet på personen i exemplet med initialen. */
  barare: string
  farg: string | undefined
  /** Exemplet på några som äter, till exempel "O, E". */
  exempel: string
  onStang: () => void
  className?: string
}) {
  return (
    <div className={cn('flex items-center gap-2 text-xs text-muted-foreground', className)}>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="flex items-center gap-1.5">
          <Initial namn={barare} farg={farg} className="size-[18px] text-[10px]" />
          <span>
            <span className="sr-only">Initialen till vänster i en rätt är den som </span>bär
          </span>
        </span>
        <span>
          <span className="sr-only">Till höger står vilka som äter: </span>
          <span className="font-medium text-foreground">Alla</span> eller <span className="font-medium text-foreground">{exempel}</span> äter
        </span>
      </p>
      <IkonKnapp etikett="Stäng förklaringen" onClick={onStang} className="shrink-0">
        <X className="size-4" aria-hidden />
      </IkonKnapp>
    </div>
  )
}
