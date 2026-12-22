import { SakFormular } from '@/moduler/utrustning/komponenter/SakFormular'
import { Sakrad } from '@/moduler/utrustning/komponenter/Sakrad'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

/** Det som varje rad i förrådets lista behöver från sidan. */
export interface Radhjalp {
  /** Saken som ändras i listan. */
  oppenSak: string | null
  /** Öppnar saken i detaljvyn. */
  onVisa: (sakId: string) => void
  onKlar: () => void
  onAvbryt: () => void
  /** Markeringsläget: raderna är kryssrutor i stället för knappar. */
  markerar: boolean
  /** De markerade sakerna och att markera eller avmarkera några. Startar också markeringsläget. */
  valda: ReadonlySet<string>
  onVaxla: (ids: string[]) => void
  /** Tar bort en sak från formuläret, med Ångra. */
  onTaBort: (sakId: string) => void
}

/** Sakerna i en kategori eller en grupp i den, som rader, eller formuläret för den sak som ändras. */
export function Sakrader({ saker, etikett, oppenSak, onVisa, onKlar, onAvbryt, markerar, valda, onVaxla, onTaBort }: { saker: Forradssak[]; etikett?: string } & Radhjalp) {
  return (
    <ul aria-labelledby={etikett}>
      {saker.map((sak) => (
        <li
          key={sak.id}
          className={cn('relative not-first:before:absolute not-first:before:inset-x-3.5 not-first:before:top-0 not-first:before:h-px not-first:before:bg-border/75', oppenSak === sak.id && 'p-2')}
        >
          {oppenSak === sak.id ? (
            <SakFormular sak={sak} onKlar={onKlar} onAvbryt={onAvbryt} onTaBort={() => onTaBort(sak.id)} />
          ) : (
            <Sakrad sak={sak} markerar={markerar} vald={valda.has(sak.id)} onVaxla={() => onVaxla([sak.id])} onVisa={() => onVisa(sak.id)} />
          )}
        </li>
      ))}
    </ul>
  )
}
