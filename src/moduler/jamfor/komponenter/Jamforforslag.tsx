import { Columns2 } from 'lucide-react'
import { useId } from 'react'
import { textlankStil } from '@/components/ui/knappStil'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { katalogvikt } from '@/moduler/utrustning'
import { useJamfor } from '@/moduler/jamfor/hookar/useJamfor'
import { forslagAttJamfora, type Jamforforslag as Forslag, type Jamforsak } from '@/moduler/jamfor/logik/jamfor'
import { cn } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'

/**
 * Förslagen i en saks vy: ens andra saker av samma sort, närmast i vikt först. Ett tryck stänger vyn och visar dem sida
 * vid sida. Finns två förslag går alla tre att jämföra på en gång. Utan förslag visas ingenting.
 */
export function Jamforforslag({ sak, vikt_g, egna, vy }: { sak: Jamforsak; vikt_g: number | null; egna: readonly Forslag[]; vy: string }) {
  const id = useId()
  const { jamforBara } = useJamfor()
  const detalj = useDetaljParam(vy)
  const forslag = forslagAttJamfora(sak, vikt_g, egna)
  if (forslag.length === 0) return null

  function jamfor(med: Forslag[]) {
    jamforBara([sak, ...med.map((f) => f.sak)])
    detalj.bytTill('jamfor', '1')
  }

  return (
    <section aria-labelledby={id} className="min-w-0 space-y-2">
      <h3 id={id} className="text-lg">
        Jämför med andra i ditt förråd
      </h3>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
        {forslag.map((f) => (
          <li key={f.sak.id}>
            <button type="button" aria-haspopup="dialog" onClick={() => jamfor([f])} className={cn('flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-muted', fokus)}>
              <Columns2 className="size-4 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0 flex-1 font-medium break-words">
                <span className="sr-only">Jämför med </span>
                {f.sak.namn}
              </span>
              <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{katalogvikt(f.vikt_g)}</span>
            </button>
          </li>
        ))}
      </ul>
      {forslag.length > 1 && (
        <button type="button" aria-haspopup="dialog" onClick={() => jamfor(forslag)} className={cn(textlankStil, 'inline-flex min-h-11 items-center text-sm')}>
          Jämför alla tre
        </button>
      )}
    </section>
  )
}
