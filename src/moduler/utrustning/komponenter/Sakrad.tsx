import { FileText } from 'lucide-react'
import { dampad, Listrad } from '@/moduler/utrustning/komponenter/Listrad'
import { Radvikt } from '@/moduler/utrustning/komponenter/Radvikt'
import { kategoriFor, underkategoriFor } from '@/moduler/utrustning/logik/forrad'
import { listnamn, namnMedSlut, radvariant } from '@/moduler/utrustning/logik/forradsrad'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

/** Hårda bindestreck (U+2011), så att "2-Person" inte delas på två rader. */
const utanDelning = (text: string) => text.replaceAll('-', '\u2011')

/** Så långa varianter står kvar vid namnets slut. Längre, som "MW (Fog/Lime)", får bryta rad. */
const KORT_VARIANT = 8

/**
 * En sak i listan. Etiketterna för kolumnerna läses upp på varje rad, eftersom listan inte är en tabell.
 */
export function Sakrad({ sak, markerar, vald, onVaxla, onVisa }: { sak: Forradssak; markerar: boolean; vald: boolean; onVaxla: () => void; onVisa: () => void }) {
  const variant = radvariant(sak)
  const kort = variant !== null && variant.length <= KORT_VARIANT
  const { borjan, slut } = namnMedSlut(utanDelning(listnamn(sak)))
  const under = (underkategoriFor(sak.kategori, sak.underkategori)?.etikett ?? kategoriFor(sak.kategori).etikett).replace(/\s*\(.*\)$/, '')
  return (
    <Listrad id={sak.id} markerar={markerar} vald={vald} onVaxla={onVaxla} onVisa={onVisa}>
      <span className="min-w-0 text-[0.96875rem] leading-snug font-medium break-words">
        {borjan}
        <span className={cn(slut.length <= 16 && 'whitespace-nowrap')}>
          {slut}
          {kort && <span className={dampad}> {variant}</span>}
          {sak.antal > 1 && <span className={dampad}> ×&nbsp;{sak.antal}</span>}
        </span>
        {variant !== null && !kort && <span className={dampad}> {variant}</span>}
        {sak.notering && (
          <span title={sak.notering}>
            <FileText className="ml-1.5 inline size-3.75 align-[-2px] text-muted-foreground" aria-hidden />
            <span className="sr-only"> Har anteckning.</span>
          </span>
        )}
      </span>
      <span className={cn(dampad, 'hidden @xl:block')}>
        <span className="sr-only">Underkategori: </span>
        {under}
      </span>
      <Radvikt sak={sak} />
    </Listrad>
  )
}
