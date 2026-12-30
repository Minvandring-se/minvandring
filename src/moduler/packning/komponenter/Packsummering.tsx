import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formateraVikt } from '@/moduler/utrustning'
import { vikterSaknas } from '@/moduler/packning/logik/vikt'
import { granstext, overGrans } from '@/moduler/packning/logik/viktgrans'
import type { Matlage, Personvikt } from '@/moduler/packning/komponenter/ViktPanel'

/**
 * Startvikten överst i Planera, på samma rad som Lägg till. Ett tryck visar vad den består av, det tyngsta och gruppens
 * vikter (ViktPanel). På breda skärmar står allt det bredvid listan i stället.
 */
export function Packsummering({ person, mat, onOppna }: { person: Personvikt; mat: Matlage; onOppna: () => void }) {
  const { vikt } = person
  // Utan maten är siffran för låg, så det sägs direkt.
  const luckor = [mat === 'laddar' && 'maten hämtas', mat === 'fel' && 'maten saknas', vikt.saknas > 0 && vikterSaknas(vikt.saknas)].filter(Boolean)
  return (
    <button
      type="button"
      onClick={onOppna}
      className="-mx-2 -my-1 min-w-0 flex-1 rounded-lg px-2 py-1 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span className="flex items-baseline gap-x-1.5">
        {luckor.length > 0 && <span className="text-sm text-muted-foreground">minst</span>}
        <span className="font-heading text-[1.75rem] leading-8 font-semibold whitespace-nowrap tabular-nums">{formateraVikt(vikt.start)}</span>
        <ChevronRight className="size-5 shrink-0 self-center text-muted-foreground" aria-hidden />
      </span>
      <span className="block text-sm text-muted-foreground">
        {person.jag ? 'Startvikt' : `Startvikt, ${person.namn}`}
        {luckor.length > 0 && (
          <>
            , <span className={cn((mat === 'fel' || vikt.saknas > 0) && 'font-medium text-accent-strong')}>{luckor.join(', ')}</span>
          </>
        )}
      </span>
      {person.grans != null && overGrans(vikt.start, person.grans) > 0 && (
        <span className="block text-sm font-medium text-accent-strong first-letter:uppercase">{granstext(vikt.start, person.grans, person.jag ? 'din' : 'sin', luckor.length > 0)}</span>
      )}
    </button>
  )
}
