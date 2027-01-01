import { Trash2 } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { Ikon, type IkonNamn } from '@/components/ikoner/Ikon'
import { IkonKnapp } from '@/components/ui/ikonKnapp'

export interface Delrad {
  nyckel: string
  text: string
  under: string | null
  bricka?: string
  /** Tar bort raden. Ger true när det gick. */
  taBort: () => Promise<boolean>
}

/** En del av sidan Kom ihåg: ikon och rubrik, och en lugn lista med en linje mellan raderna. tomt visas när inget finns. */
export function Lardomsdel({ ikon, rubrik, rader, tomt }: { ikon: IkonNamn; rubrik: string; rader: readonly Delrad[]; tomt: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="min-w-0">
      <div className="mb-2 flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Ikon namn={ikon} storlek={22} />
        </span>
        <h3 id={id} className="text-2xl">
          {rubrik}
        </h3>
      </div>
      {rader.length === 0 ? (
        <p className="border-b border-border py-3 text-muted-foreground">{tomt}</p>
      ) : (
        <ul>
          {rader.map((r) => (
            <Rad key={r.nyckel} rad={r} />
          ))}
        </ul>
      )}
    </section>
  )
}

function Rad({ rad }: { rad: Delrad }) {
  const [fel, setFel] = useState(false)
  async function taBort() {
    if (!window.confirm(`Ta bort ”${rad.text}” från Kom ihåg?`)) return
    setFel(!(await rad.taBort()))
  }
  return (
    <li className="flex items-center gap-3 border-b border-border py-2">
      <div className="min-w-0 flex-1">
        <p className="font-semibold break-words">{rad.text}</p>
        {rad.under && <p className="text-sm break-words text-muted-foreground">{rad.under}</p>}
        {fel && (
          <p role="alert" className="text-sm text-destructive">
            Det gick inte att ta bort. Försök igen.
          </p>
        )}
      </div>
      {rad.bricka && <span className="shrink-0 rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold whitespace-nowrap text-accent-strong">{rad.bricka}</span>}
      <IkonKnapp etikett={`Ta bort ${rad.text}`} onClick={taBort} className="text-muted-foreground">
        <Trash2 className="size-4" aria-hidden />
      </IkonKnapp>
    </li>
  )
}
