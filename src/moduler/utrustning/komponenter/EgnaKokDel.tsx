import { Plus } from 'lucide-react'
import { useId } from 'react'
import { Forklaring } from '@/components/ui/forklaring'
import { textlankStil } from '@/components/ui/knappStil'
import { dampad, Listrad } from '@/moduler/utrustning/komponenter/Listrad'
import type { Radhjalp } from '@/moduler/utrustning/komponenter/Sakrader'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import { antalDelar, kokssaker, markeradeDelar, type Kok } from '@/moduler/utrustning/logik/egnaKok'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

/**
 * Anpassade kök, den första delen i Kök, med samma rader som sakerna: köket, hur många delar det har och vikten. Vilka
 * delarna är står i kökets vy. Att ta med ett kök väljer alla dess delar. Rubriken har ingen summa, eftersom delarna
 * redan räknas i Kök och kan ingå i flera kök.
 */
export function EgnaKokDel({
  kok,
  saker,
  onVisa,
  onBygg,
  valda,
  onVaxla,
}: {
  kok: readonly Kok[]
  saker: readonly Forradssak[]
  onVisa: (kokId: string) => void
  onBygg: () => void
} & Pick<Radhjalp, 'valda' | 'onVaxla'>) {
  const id = useId()
  return (
    <div className="pt-3">
      <div className="flex items-center">
        <h3 id={id} className="text-[1.0625rem] leading-snug font-semibold tracking-normal text-primary">
          Anpassade kök
        </h3>
        <Forklaring
          className="-my-3"
          etikett="Vad är Anpassade kök?"
          text="Ett anpassat kök bygger du själv av det du har hemma, till exempel brännare, kastrull och gas. Då ser du vad allt väger tillsammans och kan lägga hela köket i en packlista."
        />
      </div>
      {kok.length === 0 ? (
        <p className={dampad}>Du har inte byggt något kök än.</p>
      ) : (
        <ul aria-labelledby={id}>
          {kok.map((k) => {
            const delar = kokssaker(k, saker)
            return (
              <li key={k.id}>
                <Listrad
                  id={k.id}
                  namn={k.namn}
                  vald={markeradeDelar(delar, valda)}
                  garAttTaMed={delar.length > 0}
                  onVaxla={() => onVaxla(delar.map((d) => d.id))}
                  onVisa={() => onVisa(k.id)}
                  vikt={delar.length > 0 && <Viktsumma saker={delar} utanAntal />}
                >
                  {k.namn}
                  <span className={cn(dampad, 'block')}>{antalDelar(delar.length)}</span>
                </Listrad>
              </li>
            )
          })}
        </ul>
      )}
      <div className="border-b border-border">
        <button type="button" aria-haspopup="dialog" onClick={onBygg} className={cn(textlankStil, 'min-h-12')}>
          <Plus className="size-4 shrink-0" aria-hidden />
          Bygg ett kök
        </button>
      </div>
    </div>
  )
}
