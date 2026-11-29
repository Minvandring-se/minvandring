import { X } from 'lucide-react'
import { useRef, type PointerEvent, type ReactNode } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { skaStangas } from '@/lib/detaljvy'
import { cn } from '@/lib/utils'

const fokus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/**
 * En detaljpanel byggd på Dialog: ett blad nerifrån i mobil (högst 90 % av skärmhöjden) och från md en panel från
 * höger, eller mitt på skärmen med mitten. Fokus, Esc, tryck på slöjan och att fokus går tillbaka sköts av Dialog.
 * Rubriken och stängknappen står överst, innehållet scrollar och foten står fast längst ner.
 *
 * Med bild blir panelen detaljvyns skal (se DetaljVy): bilden står överst med ett runt stängkryss ovanpå, och rubriken
 * står först i det som scrollar. I mobil är det ett ark som täcker nästan hela skärmen, med ett handtag överst, och
 * ett drag nedåt på handtaget eller bilden stänger det. Från md flyter panelen 12 px från skärmens kanter.
 *
 * Med bred blir panelen jämförelsens skal: ett ark över nästan hela höjden i mobil och från md en panel cirka 900 px
 * bred, 12 px från kanterna. Det som ges som underRubrik står fast under rubriken när innehållet scrollar.
 *
 * Med bild och stor blir panelen från lg en stor ruta mitt på skärmen, min(80rem, 85vw) bred och 90 % av höjden:
 * bilden till vänster i full höjd (40 %, eller 30 % när det bara är plattan), innehållet till höger som scrollar för sig och foten fast nere till höger. Mindre skärmar
 * får samma ark och panel som annars.
 */
export function Panel({
  etikett,
  rubrik,
  fot,
  mitten = false,
  bred = false,
  stor = false,
  utanBild = false,
  underRubrik,
  bild,
  onSlojklick,
  aterfokus,
  onStang,
  children,
}: {
  etikett: string
  rubrik: ReactNode
  fot?: ReactNode
  /** Mitt på skärmen från md i stället för från höger, för val där man inte behöver se sidan bakom. */
  mitten?: boolean
  /** Bred, för jämförelsen. */
  bred?: boolean
  /** Står fast under rubriken, till exempel jämförelsens kolumner. */
  underRubrik?: ReactNode
  /** Bilden överst, för detaljvyn. Fyller sin ruta. */
  bild?: ReactNode
  /** Med bild: en stor ruta mitt på skärmen från lg, med bilden till vänster. För recept och Torka själv. */
  stor?: boolean
  /** Bilden är bara plattan med en ikon. Då blir bildkolumnen smalare i den stora rutan. */
  utanBild?: boolean
  onSlojklick?: (x: number, y: number) => boolean
  aterfokus?: () => HTMLElement | null
  onStang: () => void
  children: ReactNode
}) {
  if (bild)
    return (
      <Bildpanel etikett={etikett} rubrik={rubrik} fot={fot} bild={bild} stor={stor} utanBild={utanBild} onSlojklick={onSlojklick} aterfokus={aterfokus} onStang={onStang}>
        {children}
      </Bildpanel>
    )
  return (
    <Dialog
      etikett={etikett}
      onStang={onStang}
      onSlojklick={onSlojklick}
      aterfokus={aterfokus}
      utgang={() => (dator() ? (mitten ? 'tona' : 'hoger') : 'ner')}
      className={cn(
        'mx-0 mt-auto mb-0 max-h-[90dvh] w-full overflow-hidden rounded-t-yta rounded-b-none bg-card',
        bred
          ? 'h-[calc(100dvh-0.75rem)] max-h-none shadow-lyft motion-safe:animate-ark-upp md:my-3 md:mr-3 md:ml-auto md:h-[calc(100dvh-1.5rem)] md:w-[min(56rem,calc(100%-1.5rem))] md:rounded-yta md:motion-safe:animate-panel-in'
          : mitten
            ? 'md:m-auto md:h-[min(85dvh,46rem)] md:max-h-[85dvh] md:w-[min(100%-2rem,40rem)] md:rounded-yta'
            : 'md:my-0 md:mr-0 md:ml-auto md:h-dvh md:max-h-dvh md:w-[30rem] md:rounded-none',
      )}
    >
      <div className={cn('flex flex-col', bred ? 'h-full' : cn('max-h-[90dvh]', mitten ? 'md:h-full md:max-h-[85dvh]' : 'md:h-dvh md:max-h-dvh'))}>
        <div className="border-b border-border px-4 pt-4 pb-3 sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">{rubrik}</div>
            <button
              type="button"
              aria-label="Stäng"
              onClick={onStang}
              className={cn('-mr-2 flex size-11 shrink-0 items-center justify-center rounded-knapp text-muted-foreground transition-colors hover:bg-muted hover:text-foreground', fokus)}
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          {underRubrik}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">{children}</div>
        {fot && <div className="border-t border-border bg-card px-4 py-3 sm:px-5">{fot}</div>}
      </div>
    </Dialog>
  )
}

const dator = () => window.matchMedia('(min-width: 48rem)').matches
const storSkarm = () => window.matchMedia('(min-width: 64rem)').matches
const minskaRorelse = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function Bildpanel({
  etikett,
  rubrik,
  fot,
  bild,
  stor = false,
  utanBild = false,
  onSlojklick,
  aterfokus,
  onStang,
  children,
}: {
  etikett: string
  rubrik: ReactNode
  fot?: ReactNode
  bild: ReactNode
  stor?: boolean
  utanBild?: boolean
  onSlojklick?: (x: number, y: number) => boolean
  aterfokus?: () => HTMLElement | null
  onStang: () => void
  children: ReactNode
}) {
  const ark = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; y: number; t: number; dy: number } | null>(null)

  function flytta(dy: number, mjukt: boolean) {
    const el = ark.current
    if (!el) return
    el.style.transition = mjukt && !minskaRorelse() ? 'transform 200ms ease' : ''
    el.style.transform = dy > 0 ? `translateY(${dy}px)` : ''
  }

  // Drag nedåt med handtaget eller bilden, bara i mobil. Bildvisningen tar dragen i sidled (touch-action: pan-x),
  // så att svep mellan bilder och drag för att stänga inte krockar.
  function borja(e: PointerEvent<HTMLDivElement>) {
    if (dator() || e.button !== 0 || (e.target as HTMLElement).closest('button, a')) return
    drag.current = { id: e.pointerId, y: e.clientY, t: e.timeStamp, dy: 0 }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function rora(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    d.dy = Math.max(0, e.clientY - d.y)
    flytta(d.dy, false)
  }
  function slappa(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    const fart = d.dy / Math.max(1, e.timeStamp - d.t)
    if (skaStangas(d.dy, ark.current?.offsetHeight ?? 0, fart)) onStang()
    else flytta(0, true)
  }
  function avbryt() {
    drag.current = null
    flytta(0, true)
  }

  return (
    <Dialog
      etikett={etikett}
      onStang={onStang}
      onSlojklick={onSlojklick}
      aterfokus={aterfokus}
      utgang={() => (stor && storSkarm() ? 'tona' : dator() ? 'hoger' : 'ner')}
      className={cn(
        'mx-0 mt-auto mb-0 h-[calc(100dvh-3rem)] max-h-none w-full overflow-visible rounded-none bg-transparent',
        'md:my-3 md:mr-3 md:ml-auto md:h-[calc(100dvh-1.5rem)] md:w-[35rem]',
        stor && 'lg:m-auto lg:h-[90dvh] lg:w-[min(80rem,85vw)]',
      )}
    >
      <div
        ref={ark}
        className={cn(
          'relative flex h-full flex-col overflow-hidden rounded-t-yta bg-card shadow-lyft motion-safe:animate-ark-upp md:rounded-yta md:motion-safe:animate-panel-in',
          stor && 'lg:flex-row lg:motion-safe:animate-ruta-in',
        )}
      >
        <div
          className={cn('relative h-[300px] shrink-0 touch-pan-x overflow-hidden bg-muted md:h-[360px]', stor && (utanBild ? 'lg:h-auto lg:w-[30%]' : 'lg:h-auto lg:w-[40%]'))}
          onPointerDown={borja}
          onPointerMove={rora}
          onPointerUp={slappa}
          onPointerCancel={avbryt}
        >
          {bild}
          <span aria-hidden className="absolute top-2 left-1/2 h-1.5 w-10 -translate-x-1/2 rounded-full bg-card/85 shadow-soft md:hidden" />
        </div>
        {/* Krysset står uppe till höger i rutan: ovanpå bilden i arket och panelen, och i innehållsdelen i den stora rutan. */}
        <button
          type="button"
          aria-label="Stäng"
          onClick={onStang}
          className={cn(
            'absolute top-4 right-4 z-10 flex size-11 items-center justify-center rounded-full bg-card/90 text-foreground shadow-soft transition-colors hover:bg-card',
            stor && 'lg:border lg:border-border lg:shadow-none lg:hover:bg-muted',
            fokus,
          )}
        >
          <X className="size-5" aria-hidden />
        </button>
        <div className={cn('flex min-h-0 flex-1 flex-col', stor && 'lg:min-w-0')}>
          <div
            data-utskrift
            className={cn(
              'tunn-scroll min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7 sm:py-6',
              // Textraderna hålls läsbara, högst cirka 72 tecken, även när rutan är bred.
              stor && 'lg:px-10 lg:py-8 lg:[&>*]:max-w-[72ch]',
            )}
          >
            <div className={cn(stor && 'lg:pr-12')}>{rubrik}</div>
            {children}
          </div>
          {fot && <div className={cn('border-t border-border bg-card px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-7 sm:py-4', stor && 'lg:px-8')}>{fot}</div>}
        </div>
      </div>
    </Dialog>
  )
}