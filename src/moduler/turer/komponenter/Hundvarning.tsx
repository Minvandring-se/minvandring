import { ExternalLink } from 'lucide-react'
import { textlankStil } from '@/components/ui/knappStil'
import { HUNDREGLER, hundtext } from '@/moduler/turer/logik/hundregler'

/** Säger till när en tur med hund går genom en nationalpark där hunden inte får vara med. kort är bara meningen. */
export function Hundvarning({ stopp, kort = false, className }: { stopp: readonly { park: string; dagar: number[] }[]; kort?: boolean; className?: string }) {
  if (stopp.length === 0) return null
  return (
    <div className={className}>
      <p className="font-semibold text-pretty text-accent-strong">{hundtext(stopp)}</p>
      {!kort && (
        <>
          <p className="text-pretty">Kopplad hund är bara tillåten där 1 januari till 30 april.</p>
          <a href={HUNDREGLER.adress} target="_blank" rel="noopener noreferrer" className={textlankStil}>
            Läs reglerna hos {HUNDREGLER.namn}
            <ExternalLink className="size-4 shrink-0" aria-hidden />
          </a>
        </>
      )}
    </div>
  )
}
