import { Check, FileText } from 'lucide-react'
import { DETALJ_ATTRIBUT } from '@/components/ui/detaljvy'
import { useLangtryck } from '@/moduler/utrustning/hookar/useLangtryck'
import { Radvikt } from '@/moduler/utrustning/komponenter/Radvikt'
import { kategoriFor, underkategoriFor } from '@/moduler/utrustning/logik/forrad'
import { listnamn, namnMedSlut, radvariant } from '@/moduler/utrustning/logik/forradsrad'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

/**
 * Kolumnerna i förrådets lista efter hur bred listan är: namnet och vikten, sedan underkategorin och till sist varianten
 * och antalet i egna kolumner. Den sista smala spalten ligger under kategorins pil och har kryssrutan i markeringsläget.
 */
export const radkolumner =
  'grid items-center gap-x-2.5 pr-3 pl-3.5 grid-cols-[minmax(0,1fr)_auto_1.375rem] @xl:grid-cols-[minmax(0,1fr)_12rem_5.75rem_1.375rem] @4xl:grid-cols-[minmax(0,1fr)_minmax(9.5rem,15rem)_7.5rem_3.5rem_6.875rem_1.375rem]'

/** Hårda bindestreck (U+2011), så att "2-Person" inte delas på två rader. */
const utanDelning = (text: string) => text.replaceAll('-', '\u2011')

/** Så långa varianter står kvar vid namnets slut. Längre, som "MW (Fog/Lime)", får bryta rad. */
const KORT_VARIANT = 8

/**
 * En sak i listan. Hela raden är en knapp som öppnar saken, och i markeringsläget en kryssruta. Etiketterna för
 * kolumnerna läses upp på varje rad, eftersom listan inte är en tabell.
 */
export function Sakrad({ sak, markerar, vald, onVaxla, onVisa }: { sak: Forradssak; markerar: boolean; vald: boolean; onVaxla: () => void; onVisa: () => void }) {
  const langtryck = useLangtryck(!markerar, onVaxla)
  const variant = radvariant(sak)
  const kort = variant !== null && variant.length <= KORT_VARIANT
  const { borjan, slut } = namnMedSlut(utanDelning(listnamn(sak)))
  const under = (underkategoriFor(sak.kategori, sak.underkategori)?.etikett ?? kategoriFor(sak.kategori).etikett).replace(/\s*\(.*\)$/, '')
  const dampad = 'text-sm font-normal text-muted-foreground'
  return (
    <button
      type="button"
      {...(markerar ? { role: 'checkbox', 'aria-checked': vald } : { 'aria-haspopup': 'dialog' as const, [DETALJ_ATTRIBUT]: sak.id })}
      onClick={markerar ? onVaxla : onVisa}
      {...langtryck}
      className={cn(
        radkolumner,
        // Fokus får inte hamna bakom raden längst ner.
        'min-h-12 w-full scroll-mb-44 cursor-pointer py-2 text-left transition-colors select-none [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-primary-soft @4xl:min-h-11 @4xl:py-1.5',
        vald ? 'bg-primary-soft hover:bg-primary-soft' : 'hover:bg-muted/50',
      )}
    >
      <span className="min-w-0 text-[0.96875rem] leading-snug font-medium break-words">
        {borjan}
        <span className={cn(slut.length <= 16 && '@max-4xl:whitespace-nowrap')}>
          {slut}
          {kort && <span className={cn(dampad, '@4xl:hidden')}> {variant}</span>}
          {sak.antal > 1 && <span className={cn(dampad, '@4xl:hidden')}> ×&nbsp;{sak.antal}</span>}
        </span>
        {variant !== null && !kort && <span className={cn(dampad, '@4xl:hidden')}> {variant}</span>}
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
      <span className={cn(dampad, 'hidden @4xl:block')}>
        {variant && <span className="sr-only">Variant: </span>}
        {variant}
      </span>
      <span className={cn('hidden text-right text-sm tabular-nums @4xl:block', sak.antal === 1 && 'text-muted-foreground')}>
        <span className="sr-only">Antal: </span>
        {sak.antal}
      </span>
      <Radvikt sak={sak} />
      <span aria-hidden>
        {markerar && (
          <span
            className={cn(
              'flex size-5.5 items-center justify-center rounded-[0.4rem] border-[1.5px]',
              vald ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground bg-card',
            )}
          >
            {vald && <Check className="size-4" strokeWidth={2.5} />}
          </span>
        )}
      </span>
    </button>
  )
}
