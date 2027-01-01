import { FileText } from 'lucide-react'
import { dampad, Listrad } from '@/moduler/utrustning/komponenter/Listrad'
import { Radvikt } from '@/moduler/utrustning/komponenter/Radvikt'
import { arPar, formateraVikt } from '@/moduler/utrustning/logik/forrad'
import { antalsrad, listnamn, namnMedSlut, radvariant, variantkolumn, versionUtanGas } from '@/moduler/utrustning/logik/forradsrad'
import { hallIhop } from '@/lib/texter'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

/** Hårda bindestreck (U+2011), så att "2-Person" inte delas på två rader. */
const utanDelning = (text: string) => text.replaceAll('-', '\u2011')

/** Så långa varianter står kvar vid namnets slut. Längre, som "MW (Fog/Lime)", får bryta rad. */
const KORT_VARIANT = 8

/**
 * En sak i listan: namnet med varianten, och vikten för alla exemplar till höger. Har man flera står antalet och vikten
 * per styck under namnet, och i en bred lista i kolumnen Antal. Etiketterna för kolumnerna läses upp på varje rad, eftersom listan inte är en tabell.
 */
export function Sakrad({ sak, markerar, vald, onVaxla, onVisa }: { sak: Forradssak; markerar: boolean; vald: boolean; onVaxla: () => void; onVisa: () => void }) {
  // Gasen i en patron står på raden under, så varianten sägs inte två gånger.
  const variant = versionUtanGas(sak) === null ? null : radvariant(sak)
  const kolumn = variantkolumn(sak)
  const under = antalsrad(sak)
  const kort = variant !== null && variant.length <= KORT_VARIANT
  const { borjan, slut } = namnMedSlut(utanDelning(listnamn(sak)))
  return (
    <Listrad id={sak.id} markerar={markerar} vald={vald} onVaxla={onVaxla} onVisa={onVisa}>
      <span className="min-w-0 text-[0.96875rem] leading-snug font-medium break-words">
        {borjan}
        <span className={cn(slut.length <= 16 && '@max-4xl:whitespace-nowrap')}>
          {slut}
          {kort && <span className={cn(dampad, '@4xl:hidden')}> {variant}</span>}
        </span>
        {variant !== null && !kort && <span className={cn(dampad, '@4xl:hidden')}> {variant}</span>}
        {sak.notering && (
          <span title={sak.notering}>
            <FileText className="ml-1.5 inline size-3.75 align-[-2px] text-muted-foreground" aria-hidden />
            <span className="sr-only"> Har anteckning.</span>
          </span>
        )}
        {under && <span className={cn(dampad, 'block tabular-nums @4xl:hidden')}>{hallIhop(under)}</span>}
      </span>
      <span className={cn(dampad, 'hidden @4xl:block')}>
        {kolumn && <span className="sr-only">Variant: </span>}
        {kolumn}
      </span>
      <span className={cn('hidden text-right text-sm tabular-nums @4xl:block', sak.antal === 1 && 'text-muted-foreground')}>
        <span className="sr-only">Antal: </span>
        {sak.antal}
        {sak.antal > 1 && arPar(sak.underkategori) && ' par'}
        {sak.antal > 1 && sak.vikt_g !== null && ` × ${formateraVikt(sak.vikt_g)}`}
      </span>
      <Radvikt sak={sak} />
    </Listrad>
  )
}
