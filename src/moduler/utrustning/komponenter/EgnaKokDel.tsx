import { Plus } from 'lucide-react'
import { useId } from 'react'
import { Forklaring } from '@/components/ui/forklaring'
import { underrubrik } from '@/moduler/utrustning/komponenter/kategorihuvud'
import { dampad, Listrad, radlinje } from '@/moduler/utrustning/komponenter/Listrad'
import type { Radhjalp } from '@/moduler/utrustning/komponenter/Sakrader'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import { antalDelar, delarText, kokssaker, markeradeDelar, type Kok } from '@/moduler/utrustning/logik/egnaKok'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

/**
 * Anpassade kök, den första underkategorin i kortet Kök, med samma rader som sakerna: köket, hur många delar det har och
 * vikten. Vilka delarna är står i kökets vy, och i raden när listan är bred. Att markera ett kök markerar alla dess delar.
 * Rubriken har ingen summa, eftersom delarna redan räknas i Kök och kan ingå i flera kök.
 */
export function EgnaKokDel({
  kok,
  saker,
  onVisa,
  onBygg,
  markerar,
  valda,
  onVaxla,
}: {
  kok: readonly Kok[]
  saker: readonly Forradssak[]
  onVisa: (kokId: string) => void
  onBygg: () => void
} & Pick<Radhjalp, 'markerar' | 'valda' | 'onVaxla'>) {
  const id = useId()
  return (
    <div>
      <div className={cn(underrubrik, 'flex items-center px-3.5')}>
        <h3 id={id} className="text-base leading-snug font-semibold tracking-normal text-primary">
          Anpassade kök {kok.length > 0 && <span className="text-sm font-normal whitespace-nowrap text-muted-foreground tabular-nums">({kok.length})</span>}
        </h3>
        <Forklaring
          className="-my-3"
          etikett="Vad är Anpassade kök?"
          text="Ett anpassat kök bygger du själv av det du har hemma, till exempel brännare, kastrull och gas. Då ser du vad allt väger tillsammans och kan lägga hela köket i en packlista."
        />
      </div>
      {kok.length === 0 ? (
        <p className="px-3.5 pt-3 text-sm text-muted-foreground">
          Du har inte byggt något kök än.
        </p>
      ) : (
        <ul aria-labelledby={id}>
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
                  <span className={cn(dampad, 'hidden truncate @4xl:col-span-2 @4xl:block')} title={delar.length > 0 ? delarText(delar) : undefined}>
                    {delar.length > 0 && delarText(delar)}
                  </span>
                  <span className="text-right text-[0.9375rem] leading-tight tabular-nums">{delar.length > 0 && <Viktsumma saker={delar} />}</span>
                </Listrad>
              </li>
            )
          })}
        </ul>
      )}
      <div className={cn('mx-3.5', kok.length > 0 && 'border-t border-border/75')}>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={onBygg}
          className="flex min-h-12 w-full cursor-pointer items-center gap-2 py-2 text-left text-[0.9375rem] font-medium text-primary transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-primary-soft @4xl:min-h-11"
        >
          <Plus className="size-4 shrink-0" aria-hidden />
          Bygg ett kök
        </button>
      </div>
    </div>
  )
}
