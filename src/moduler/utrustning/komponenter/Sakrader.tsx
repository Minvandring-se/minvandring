import { radyta } from '@/moduler/utrustning/komponenter/Listrad'
import { Sakrad } from '@/moduler/utrustning/komponenter/Sakrad'
import type { Forradssak } from '@/lib/typer'

/** Det som varje rad i förrådets lista behöver från sidan. */
export interface Radhjalp {
  /** Öppnar saken i detaljvyn. */
  onVisa: (sakId: string) => void
  /** Sakerna man tar med på tur, och att välja eller välja bort några. */
  valda: ReadonlySet<string>
  onVaxla: (ids: string[]) => void
}

/** Sakerna i en kategori, som rader. */
export function Sakrader({ saker, etikett, onVisa, valda, onVaxla }: { saker: Forradssak[]; etikett?: string } & Radhjalp) {
  return (
    <ul aria-labelledby={etikett} className={radyta}>
      {saker.map((sak) => (
        <li key={sak.id}>
          <Sakrad sak={sak} vald={valda.has(sak.id)} onVaxla={() => onVaxla([sak.id])} onVisa={() => onVisa(sak.id)} />
        </li>
      ))}
    </ul>
  )
}
