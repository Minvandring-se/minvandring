import { Plus } from 'lucide-react'
import { Forradsdel } from '@/moduler/utrustning/komponenter/Forradsdel'
import { dampad, Listrad, radlinje } from '@/moduler/utrustning/komponenter/Listrad'
import type { Radhjalp } from '@/moduler/utrustning/komponenter/Sakrader'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import { antalDelar, delarText, kokssaker, markeradeDelar, type Kok } from '@/moduler/utrustning/logik/egnaKok'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

/**
 * Egna kök i förrådets lista, en egen del med samma rader som sakerna: köket, hur många delar det har och vikten.
 * Vilka delarna är står i kökets vy, och i raden när listan är bred. Att markera ett kök markerar alla dess delar. Delen
 * har ingen egen summa, eftersom delarna redan räknas i kategorin Kök och kan ingå i flera kök.
 */
export function EgnaKokDel({
  kok,
  saker,
  plats,
  oppen,
  onVaxlaOppen,
  onVisa,
  onBygg,
  markerar,
  valda,
  onVaxla,
}: {
  kok: readonly Kok[]
  saker: readonly Forradssak[]
  plats: number
  oppen: boolean
  onVaxlaOppen?: () => void
  onVisa: (kokId: string) => void
  onBygg: () => void
} & Pick<Radhjalp, 'markerar' | 'valda' | 'onVaxla'>) {
  return (
    <Forradsdel nyckel="egna-kok" etikett="Egna kök" antal={kok.length || undefined} plats={plats} oppen={oppen} onVaxlaOppen={onVaxlaOppen}>
      {kok.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Bygg ett kök av brännaren, kokkärlen och bränslet i förrådet. Då ser du vad allt väger tillsammans och kan ta med hela köket i en packlista.
        </p>
      ) : (
        <ul>
          {kok.map((k) => {
            const delar = kokssaker(k, saker)
            return (
              <li key={k.id} className={radlinje}>
                <Listrad
                  id={k.id}
                  markerar={markerar}
                  vald={markeradeDelar(delar, valda)}
                  garAttMarkera={delar.length > 0}
                  onVaxla={() => onVaxla(delar.map((d) => d.id))}
                  onVisa={() => onVisa(k.id)}
                >
                  <span className="min-w-0 text-[0.96875rem] leading-snug font-medium break-words">
                    {k.namn} <span className={cn(dampad, 'whitespace-nowrap')}>{antalDelar(delar.length)}</span>
                  </span>
                  <span className={cn(dampad, 'hidden truncate @xl:block')} title={delar.length > 0 ? delarText(delar) : undefined}>
                    {delar.length > 0 && delarText(delar)}
                  </span>
                  <span className="text-right text-[0.9375rem] leading-tight tabular-nums">{delar.length > 0 && <Viktsumma saker={delar} />}</span>
                </Listrad>
              </li>
            )
          })}
        </ul>
      )}
      <div className={cn(kok.length > 0 && 'border-t border-border')}>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={onBygg}
          className="flex min-h-12 w-full cursor-pointer items-center gap-2 py-2 text-left text-[0.9375rem] font-medium text-primary transition-colors hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-primary-soft"
        >
          <Plus className="size-4 shrink-0" aria-hidden />
          Bygg ett kök
        </button>
      </div>
    </Forradsdel>
  )
}
