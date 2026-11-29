import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react'
import { useId, useRef, useState, type ReactNode } from 'react'
import { Nyckeltal } from '@/components/ui/nyckeltal'
import { Panel } from '@/components/ui/panel'
import { bildIndex, kortVid, type Lank } from '@/lib/detaljvy'
import { cn } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/** Attributet på korten i listan som öppnar detaljvyn, med sakens id. Används för att bläddra och för att ge kortet fokus igen. */
export const DETALJ_ATTRIBUT = 'data-detalj'

/** Det som ska få fokus när vyn stängs: kortet, eller länken eller knappen i kortet när attributet sitter på hela kortet. */
function kortet(id: string): HTMLElement | null {
  const el = document.querySelector<HTMLElement>(`[${DETALJ_ATTRIBUT}="${CSS.escape(id)}"]`)
  if (!el || el.matches('a, button')) return el
  return el.querySelector<HTMLElement>('a, button')
}

/**
 * Detaljvyn för allt man öppnar från en lista: en produkt, en sak i förrådet, en påse och ett av MinVandrings recept.
 * Byggd på Panel med bild: ett ark nerifrån i mobil och en panel från höger på dator.
 *
 * Överst bilden (eller en platta med ikonen när bild saknas), sedan brickorna, rubriken, undertiteln, nyckeltalen,
 * beskrivningen och det som hör till sorten. Knapparna står fast i foten. På dator byter ett klick på ett annat kort i
 * listan (med attributet data-detalj) innehållet med onByt i stället för att stänga vyn. Fokus går tillbaka till det
 * kort som hör till det som visades sist.
 */
export function DetaljVy({
  id,
  rubrik,
  fore,
  brickor,
  undertitel,
  nyckeltal = [],
  beskrivning,
  bilder = [],
  ikon,
  fot,
  stor = false,
  onByt,
  onStang,
  children,
}: {
  /** Det som visas, samma som kortets data-detalj. */
  id: string
  rubrik: string
  /** Något före brickorna, till exempel en knapp tillbaka. */
  fore?: ReactNode
  brickor?: ReactNode
  undertitel?: ReactNode
  nyckeltal?: readonly { etikett: string; varde: ReactNode }[]
  beskrivning?: string | null
  /** Bilderna, var och en fyller sin ruta. Tomt visar plattan med ikonen. */
  bilder?: readonly ReactNode[]
  /** Ikonen på plattan när bild saknas. */
  ikon: ReactNode
  fot?: ReactNode
  /** En stor ruta mitt på skärmen från lg, med bilden till vänster. För recept och Torka själv, som har mycket innehåll. */
  stor?: boolean
  /** Byter till ett annat kort i listan på dator. Utan den stänger ett klick på slöjan alltid. */
  onByt?: (id: string) => void
  onStang: () => void
  children?: ReactNode
}) {
  function slojklick(x: number, y: number): boolean {
    if (!onByt || !window.matchMedia('(min-width: 48rem)').matches) return false
    const rutor = [...document.querySelectorAll<HTMLElement>(`[${DETALJ_ATTRIBUT}]`)].map((el) => {
      const r = el.getBoundingClientRect()
      return { id: el.getAttribute(DETALJ_ATTRIBUT) ?? '', vanster: r.left, topp: r.top, hoger: r.right, botten: r.bottom }
    })
    const traff = kortVid(rutor, x, y)
    if (!traff) return false
    if (traff !== id) onByt(traff)
    return true
  }

  return (
    <Panel
      stor={stor}
      utanBild={bilder.length === 0}
      etikett={rubrik}
      bild={bilder.length > 0 ? <Bildvisning key={id} bilder={bilder} /> : <Platta ikon={ikon} />}
      onSlojklick={slojklick}
      aterfokus={() => kortet(id)}
      onStang={onStang}
      fot={fot}
      rubrik={
        <div className="space-y-2">
          {fore}
          {brickor && <div className="flex flex-wrap gap-1.5">{brickor}</div>}
          <h2 className="text-[1.75rem] leading-tight break-words">{rubrik}</h2>
          {undertitel && <div className="text-sm text-muted-foreground">{undertitel}</div>}
        </div>
      }
    >
      {nyckeltal.length > 0 && <Nyckeltal varden={nyckeltal} tvaKolumnerIMobil={nyckeltal.length >= 4} />}
      {beskrivning && <p className="max-w-prose leading-relaxed">{beskrivning}</p>}
      {/* Innehållet byts när man bläddrar, så att det som är utfällt eller ifyllt börjar om. */}
      <div key={id} className="space-y-5">
        {children}
      </div>
    </Panel>
  )
}

/** Plattan när bild saknas: en lugn yta med ikonen i mitten. */
function Platta({ ikon }: { ikon: ReactNode }) {
  return (
    <div aria-hidden className="flex size-full items-center justify-center text-muted-foreground [&_svg]:size-24 md:[&_svg]:size-28">
      {ikon}
    </div>
  )
}

/**
 * Bilderna överst. Med flera går det att svepa mellan dem i mobil (scroll i sidled med snäpp), och på dator finns pilar.
 * Prickarna under visar var man är, med den aktiva som ett längre streck. Med en bild visas varken pilar eller prickar.
 */
function Bildvisning({ bilder }: { bilder: readonly ReactNode[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [aktiv, setAktiv] = useState(0)
  const flera = bilder.length > 1

  function gaTill(i: number) {
    const el = ref.current
    if (!el) return
    const lugnt = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({ left: i * el.clientWidth, behavior: lugnt ? 'auto' : 'smooth' })
  }

  const pil = 'absolute top-1/2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-card/90 text-foreground shadow-soft transition-colors hover:bg-card disabled:opacity-0 md:flex'
  return (
    <div className="relative size-full">
      <div
        ref={ref}
        onScroll={(e) => setAktiv(bildIndex(e.currentTarget.scrollLeft, e.currentTarget.clientWidth, bilder.length))}
        className={cn('flex size-full', flera && 'snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden')}
      >
        {bilder.map((b, i) => (
          <div key={i} aria-hidden={i !== aktiv || undefined} className="relative size-full shrink-0 snap-center">
            {b}
          </div>
        ))}
      </div>
      {flera && (
        <>
          <button type="button" aria-label="Föregående bild" disabled={aktiv === 0} onClick={() => gaTill(aktiv - 1)} className={cn(pil, 'left-4', fokus)}>
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <button type="button" aria-label="Nästa bild" disabled={aktiv === bilder.length - 1} onClick={() => gaTill(aktiv + 1)} className={cn(pil, 'right-4', fokus)}>
            <ChevronRight className="size-5" aria-hidden />
          </button>
          <div className="absolute inset-x-0 bottom-4 flex justify-center gap-1.5">
            {bilder.map((_, i) => (
              <span key={i} aria-hidden className={cn('h-1.5 rounded-full shadow-soft transition-[width]', i === aktiv ? 'w-5 bg-primary' : 'w-1.5 bg-card/85')} />
            ))}
            <span className="sr-only" aria-live="polite">
              Bild {aktiv + 1} av {bilder.length}
            </span>
          </div>
        </>
      )}
    </div>
  )
}

/** Länkarna till tillverkarens och butikens sida, under rubriken Finns hos. */
export function FinnsHos({ lankar }: { lankar: readonly Lank[] }) {
  const rubrikId = useId()
  if (lankar.length === 0) return null
  return (
    <section aria-labelledby={rubrikId} className="space-y-2">
      <h3 id={rubrikId} className="text-lg">
        Finns hos
      </h3>
      <ul className="divide-y divide-border rounded-ruta border border-border">
        {lankar.map((l) => (
          <li key={l.url}>
            <a
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              className={cn('flex min-h-12 items-center justify-between gap-3 rounded-ruta px-4 py-2 transition-colors hover:bg-muted', fokus)}
            >
              <span className="min-w-0">
                <span className="block font-medium break-words">{l.namn}</span>
                <span className="block text-sm text-muted-foreground">{l.typ === 'tillverkare' ? 'Tillverkarens sida' : 'Butikens sida'}</span>
              </span>
              <ExternalLink className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="sr-only">(öppnas i ny flik)</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
