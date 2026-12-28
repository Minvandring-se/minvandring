import { radlinje } from '@/moduler/utrustning/komponenter/Listrad'
import { Sakrad } from '@/moduler/utrustning/komponenter/Sakrad'
import type { Forradssak } from '@/lib/typer'

/** Det som varje rad i förrådets lista behöver från sidan. */
export interface Radhjalp {
  /** Öppnar saken i detaljvyn. */
  onVisa: (sakId: string) => void
  /** Markeringsläget: raderna är kryssrutor i stället för knappar. */
  markerar: boolean
  /** De markerade sakerna och att markera eller avmarkera några. Startar också markeringsläget. */
  valda: ReadonlySet<string>
  onVaxla: (ids: string[]) => void
}

/** Sakerna i en kategori eller en grupp i den, som rader. */
export function Sakrader({ saker, etikett, onVisa, markerar, valda, onVaxla }: { saker: Forradssak[]; etikett?: string } & Radhjalp) {
  return (
    <ul aria-labelledby={etikett}>
      {saker.map((sak) => (
        <li key={sak.id} className={radlinje}>
          <Sakrad sak={sak} markerar={markerar} vald={valda.has(sak.id)} onVaxla={() => onVaxla([sak.id])} onVisa={() => onVisa(sak.id)} />
        </li>
      ))}
    </ul>
  )
}
