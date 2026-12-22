import { Plus } from 'lucide-react'
import { useId, useState } from 'react'
import { Listkort } from '@/moduler/utrustning/komponenter/Listkort'
import { dampad, Listrad, radlinje } from '@/moduler/utrustning/komponenter/Listrad'
import type { Radhjalp } from '@/moduler/utrustning/komponenter/Sakrader'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import { antalDelar, delarText, kokssaker, markeradeDelar, type Kok } from '@/moduler/utrustning/logik/egnaKok'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

/**
 * Egna kök i förrådets lista, i samma kort och med samma rader som sakerna: köket, hur många delar det har och vikten.
 * Vilka delarna är står i kökets vy, och i raden när listan är bred. Att markera ett kök markerar alla dess delar. Kortet
 * har ingen egen summa, eftersom delarna redan räknas i kategorin Kök och kan ingå i flera kök.
 */
export function EgnaKokDel({
  kok,
  saker,
  oppenFranBorjan,
  onOppen,
  onVisa,
  onBygg,
  markerar,
  valda,
  onVaxla,
}: {
  kok: readonly Kok[]
  saker: readonly Forradssak[]
  oppenFranBorjan: boolean
  onOppen: (oppen: boolean) => void
  onVisa: (kokId: string) => void
  onBygg: () => void
} & Pick<Radhjalp, 'markerar' | 'valda' | 'onVaxla'>) {
  const id = useId()
  const [oppen, setOppen] = useState(oppenFranBorjan)
  return (
    <Listkort
      id={id}
      ikon="kok"
      etikett="Egna kök"
      antal={`(${kok.length})`}
      oppen={oppen}
      onVaxla={() => {
        setOppen(!oppen)
        onOppen(!oppen)
      }}
    >
      {kok.length === 0 ? (
        <p className="px-3.5 pt-3 text-sm text-muted-foreground">
          Bygg ett kök av brännaren, kokkärlen och bränslet i förrådet. Då ser du vad allt väger tillsammans och kan ta med hela köket i en packlista.
        </p>
      ) : (
        <ul aria-labelledby={`${id}-rubrik`}>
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
                  <span className={cn(dampad, 'hidden truncate @xl:block @4xl:col-span-3')} title={delar.length > 0 ? delarText(delar) : undefined}>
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
    </Listkort>
  )
}
