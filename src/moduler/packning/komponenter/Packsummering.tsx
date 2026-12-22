import { ChevronRight } from 'lucide-react'
import { formateraVikt } from '@/moduler/utrustning'
import { vikterSaknas } from '@/moduler/packning/logik/vikt'
import type { Personvikt, Matlage } from '@/moduler/packning/komponenter/ViktPanel'

/**
 * Startvikten överst i Planera: en stor siffra och vad den består av. Ett tryck visar resten, det tyngsta och gruppens
 * vikter (ViktPanel). På breda skärmar står allt det bredvid listan i stället.
 */
export function Packsummering({ person, ensam, mat, onOppna }: { person: Personvikt; ensam: boolean; mat: Matlage; onOppna: () => void }) {
  const { vikt } = person
  return (
    <section aria-label="Startvikt">
      <button
        type="button"
        onClick={onOppna}
        className="-mx-2 -my-1 flex w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-lg px-2 py-1 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="min-w-0">
          <span className="flex flex-wrap items-baseline gap-x-1.5">
            {vikt.saknas > 0 && <span className="text-muted-foreground">minst</span>}
            <span className="font-heading text-3xl leading-9 font-semibold tabular-nums">{formateraVikt(vikt.start)}</span>
            <span className="text-muted-foreground">{person.jag && !ensam ? 'din startvikt' : person.jag ? 'startvikt' : `startvikt, ${person.namn}`}</span>
          </span>
          <span className="block text-sm text-muted-foreground">
            {[`Bas ${formateraVikt(vikt.bas)}`, `Förbrukning ${formateraVikt(vikt.forbrukas)}`, mat === 'klar' ? `Mat ${formateraVikt(vikt.mat)}` : mat === 'laddar' ? 'Mat hämtas' : 'Mat saknas'].join(' · ')}
            {vikt.saknas > 0 && <> · <span className="font-medium whitespace-nowrap text-accent-strong">{vikterSaknas(vikt.saknas)}</span></>}
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </button>
    </section>
  )
}
