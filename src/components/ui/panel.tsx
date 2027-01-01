import { X } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { skaStangas } from '@/lib/detaljvy'
import { Hojdkurvor } from '@/components/ui/hojdkurvor'
import { ikonKnappStil } from '@/components/ui/knappStil'
import { cn } from '@/lib/utils'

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
 *
 * Med mitten och stor, utan bild, blir panelen från lg en lika bred ruta mitt på skärmen, så hög som innehållet och
 * högst 90 % av höjden, för ett formulär med mycket innehåll, till exempel Ny tur. Mindre skärmar får samma ark och ruta i mitten som med bara mitten.
 * Med mitten och liten blir rutan från md smal (30 rem) och så hög som innehållet, för ett par fält (Välj datum i turen).
 * Med hog dessutom är rutan nästan hela skärmen, 85 % av höjden och 95 % av bredden, oavsett innehåll (matens dagvy).
 *
 * Med starkt får rubrikens yta den mörkblå färgen med höjdkurvor, för frågorna efter turen.
 *
 * Med andrat (usePanelvakt) frågar panelen "Slänga det du har skrivit?" i foten i stället för att stängas av krysset, Esc,
 * slöjan eller ett drag. Används i formulär. Bakåtknappen går inte att fråga.
 */
export function Panel({
  etikett,
  rubrik,
  fot,
  mitten = false,
  bred = false,
  stor = false,
  hog = false,
  liten = false,
  starkt = false,
  utanBild = false,
  underRubrik,
  bild,
  onSlojklick,
  aterfokus,
  andrat = false,
  onSlang,
  onStang,
  children,
}: {
  etikett: string
  rubrik: ReactNode
  fot?: ReactNode
  /** Något är ifyllt som inte är sparat, så panelen frågar innan den stängs. */
  andrat?: boolean
  /** Man har valt att slänga det ifyllda. Panelen stängs efteråt. */
  onSlang?: () => void
  /** Mitt på skärmen från md i stället för från höger, för val där man inte behöver se sidan bakom. */
  mitten?: boolean
  /** Bred, för jämförelsen. */
  bred?: boolean
  /** Står fast under rubriken, till exempel jämförelsens kolumner. */
  underRubrik?: ReactNode
  /** Bilden överst, för detaljvyn. Fyller sin ruta. */
  bild?: ReactNode
  /** En stor ruta mitt på skärmen från lg. Med bild står bilden till vänster (recept och Torka själv), med mitten utan bild är det ett formulär (Ny tur). */
  stor?: boolean
  /** Med mitten och stor: nästan hela skärmen från lg, oavsett innehåll. */
  hog?: boolean
  /** Med mitten: en smal ruta så hög som innehållet, för ett par fält (Välj datum i turen). */
  liten?: boolean
  /** Mörkblå yta med höjdkurvor bakom rubriken. */
  starkt?: boolean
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
    <Formpanel etikett={etikett} rubrik={rubrik} fot={fot} mitten={mitten} stor={stor} hog={hog} liten={liten} starkt={starkt} bred={bred} underRubrik={underRubrik} onSlojklick={onSlojklick} aterfokus={aterfokus} andrat={andrat} onSlang={onSlang} onStang={onStang}>
      {children}
    </Formpanel>
  )
}

/**
 * Panelen med rubrik överst, för formulär, val och jämförelsen. Samma skal som detaljvyn: ett ark nerifrån i mobil med
 * handtag, som stängs med ett drag nedåt på handtaget eller rubriken, och från md en ruta som flyter 12 px från kanterna
 * med rundade hörn och skugga, från höger eller i mitten. Rubriken och krysset står överst, innehållet scrollar och
 * foten står fast längst ner. Utan fot finns ingen fot.
 */
function Formpanel({
  etikett,
  rubrik,
  fot,
  mitten,
  stor,
  hog = false,
  liten = false,
  starkt = false,
  bred,
  underRubrik,
  onSlojklick,
  aterfokus,
  andrat,
  onSlang,
  onStang: stangDirekt,
  children,
}: {
  etikett: string
  rubrik: ReactNode
  fot?: ReactNode
  mitten: boolean
  stor: boolean
  hog?: boolean
  liten?: boolean
  starkt?: boolean
  bred: boolean
  underRubrik?: ReactNode
  andrat: boolean
  onSlang?: () => void
  onSlojklick?: (x: number, y: number) => boolean
  aterfokus?: () => HTMLElement | null
  onStang: () => void
  children: ReactNode
}) {
  const [villStanga, setVillStanga] = useState(false)
  const fragar = andrat && villStanga
  const fortsatt = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (fragar) fortsatt.current?.focus()
  }, [fragar])
  // Skrivs allt tillbaka som det var finns inget att fråga om, och då ska frågan inte dyka upp igen vid nästa ändring.
  if (villStanga && !andrat) setVillStanga(false)
  const onStang = () => (andrat ? setVillStanga(true) : stangDirekt())
  const { ark, dra } = useDragStang(onStang, undefined, () => !andrat)
  return (
    <Dialog
      etikett={etikett}
      onStang={onStang}
      onSlojklick={onSlojklick}
      aterfokus={aterfokus}
      utgang={() => (dator() ? (mitten ? 'tona' : 'hoger') : 'ner')}
      fokusPaDialogen
      hallOppen={andrat}
      className={cn(
        'mx-0 mt-auto mb-0 max-h-[90dvh] w-full overflow-visible rounded-none bg-transparent',
        bred
          ? 'h-[calc(100dvh-0.75rem)] max-h-none md:my-3 md:mr-3 md:ml-auto md:h-[calc(100dvh-1.5rem)] md:w-[min(56rem,calc(100%-1.5rem))]'
          : mitten
            ? 'md:m-auto md:h-[min(85dvh,46rem)] md:max-h-[85dvh] md:w-[min(100%-2rem,40rem)]'
            : 'md:my-3 md:mr-3 md:ml-auto md:h-[calc(100dvh-1.5rem)] md:max-h-none md:w-[30rem]',
        mitten && stor && (hog ? 'lg:h-[85dvh] lg:max-h-[85dvh] lg:w-[95vw] lg:max-w-[110rem]' : 'lg:h-fit lg:max-h-[90dvh] lg:w-[min(80rem,85vw)]'),
        mitten && liten && 'md:h-fit md:w-[min(100%-2rem,30rem)]',
      )}
    >
      <div
        ref={ark}
        className={cn(
          'relative flex max-h-[90dvh] flex-col overflow-hidden rounded-t-yta bg-card shadow-lyft motion-safe:animate-ark-upp md:rounded-yta',
          bred ? 'h-full max-h-none md:motion-safe:animate-panel-in' : mitten ? 'md:h-full md:max-h-[85dvh] md:motion-safe:animate-ruta-in' : 'md:h-full md:max-h-none md:motion-safe:animate-panel-in',
          mitten && stor && (hog ? 'lg:h-full lg:max-h-[85dvh]' : 'lg:max-h-[90dvh]'),
          mitten && liten && 'md:h-auto',
        )}
      >
        <div {...dra} className={cn('touch-none px-5 pt-5 pb-3 sm:px-6 md:touch-auto md:pt-4', starkt ? 'relative isolate bg-yta-stark pb-6 text-yta-stark-foreground' : 'border-b border-border')}>
          {starkt && <Hojdkurvor variant="band" sken={false} linje="stroke-yta-stark-foreground opacity-20" className="-z-10" />}
          <span aria-hidden className="absolute inset-x-0 top-0 flex h-5 justify-center pt-2 md:hidden">
            <span className={cn('h-1.5 w-10 rounded-full', starkt ? 'bg-yta-stark-foreground/50' : 'bg-muted-foreground/40')} />
          </span>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">{rubrik}</div>
            <button
              type="button"
              aria-label="Stäng"
              onClick={onStang}
              className={cn(ikonKnappStil({ yta: starkt ? 'mork' : 'vanlig' }), '-mr-2')}
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          {underRubrik}
        </div>
        <div className="tunn-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">{children}</div>
        {(fot || fragar) && (
          <div className="border-t border-border bg-card px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
            {fragar && (
              <div role="group" aria-label="Slänga det du har skrivit?" className="space-y-3">
                <p className="font-semibold">Slänga det du har skrivit?</p>
                <div className="flex flex-wrap gap-2">
                  <Button ref={fortsatt} onClick={() => setVillStanga(false)}>
                    Fortsätt skriva
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      onSlang?.()
                      stangDirekt()
                    }}
                  >
                    Släng
                  </Button>
                </div>
              </div>
            )}
            {/* Foten står kvar dold, så att det som är ifyllt eller visas i den inte försvinner medan frågan är framme. */}
            <div hidden={fragar}>{fot}</div>
          </div>
        )}
      </div>
    </Dialog>
  )
}
const dator = () => window.matchMedia('(min-width: 48rem)').matches
const storSkarm = () => window.matchMedia('(min-width: 64rem)').matches
const minskaRorelse = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Drag nedåt för att stänga ett ark i mobil. Arket följer fingret, och släpps det förbi gränsen (skaStangas) stängs
 * det, annars glider det tillbaka. Utgången spelas av Dialog och börjar där arket släpptes. kanBorja säger om ett drag
 * får börja just nu, till exempel bara när innehållet står högst upp. stanger är falskt när panelen frågar i stället, och då glider
 * arket tillbaka.
 */
function useDragStang(onStang: () => void, kanBorja: () => boolean = () => true, stanger: () => boolean = () => true) {
  const ark = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; y: number; t: number; dy: number } | null>(null)

  function flytta(dy: number, mjukt: boolean) {
    const el = ark.current
    if (!el) return
    el.style.transition = mjukt && !minskaRorelse() ? 'transform 200ms ease' : ''
    el.style.transform = dy > 0 ? `translateY(${dy}px)` : ''
  }

  const handlers = {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (dator() || e.button !== 0 || (e.target as HTMLElement).closest('button, a, input, select, textarea') || !kanBorja()) return
      drag.current = { id: e.pointerId, y: e.clientY, t: e.timeStamp, dy: 0 }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      d.dy = Math.max(0, e.clientY - d.y)
      flytta(d.dy, false)
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      drag.current = null
      const fart = d.dy / Math.max(1, e.timeStamp - d.t)
      const forbi = skaStangas(d.dy, ark.current?.offsetHeight ?? 0, fart)
      if (forbi) onStang()
      if (!forbi || !stanger()) flytta(0, true)
    },
    onPointerCancel() {
      drag.current = null
      flytta(0, true)
    },
  }
  return { ark, dra: handlers }
}
/** Om skärmen är minst lg, och följer med när fönstret ändras. Falskt när sidan ritas utan webbläsare. */
function useStorSkarm(): boolean {
  return useSyncExternalStore(
    (l) => {
      const m = window.matchMedia('(min-width: 64rem)')
      m.addEventListener('change', l)
      return () => m.removeEventListener('change', l)
    },
    storSkarm,
    () => false,
  )
}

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
  const scroll = useRef<HTMLDivElement>(null)
  const bildyta = useRef<HTMLDivElement>(null)
  // Draget för att stänga börjar bara när innehållet står högst upp, annars scrollar man.
  const { ark, dra } = useDragStang(onStang, () => (scroll.current?.scrollTop ?? 0) <= 0)
  // I den stora rutan från lg står bilden fast i en egen kolumn. Annars ligger den i det som scrollar.
  const bildIKolumn = useStorSkarm() && stor
  const [forbi, setForbi] = useState(false)

  /**
   * När man scrollar glider bilden upp med innehållet, tonas ut och krymper lätt (bara med rörelse påslagen). När den
   * har passerat visas den smala raden med namnet. Högst upp får ett drag nedåt på bilden stänga arket, så då tar
   * webbläsaren bara drag uppåt och i sidled där. Längre ner scrollar ett drag nedåt tillbaka som vanligt.
   */
  function scrollat() {
    const s = scroll.current
    const b = bildyta.current
    if (!s || !b || bildIKolumn) return
    const hojd = b.offsetHeight
    const andel = Math.min(1, s.scrollTop / Math.max(1, hojd))
    if (!minskaRorelse()) {
      b.style.opacity = String(1 - andel * 0.7)
      b.style.transform = `scale(${1 - andel * 0.06})`
    }
    b.style.touchAction = s.scrollTop <= 0 ? 'pan-x pan-down' : 'pan-x pan-y'
    setForbi(s.scrollTop > hojd - 56)
  }

  const bildklass = cn('relative shrink-0 overflow-hidden bg-muted', utanBild ? 'h-[170px] md:h-[240px]' : 'h-[300px] md:h-[360px]')
  const bilden = bildIKolumn ? (
    <div className={cn('relative shrink-0 overflow-hidden bg-muted', utanBild ? 'w-[30%]' : 'w-[40%]')}>{bild}</div>
  ) : (
    <div ref={bildyta} className={cn(bildklass, 'origin-top touch-pan-x touch-pan-down')} {...dra}>
      {bild}
    </div>
  )

  return (
    <Dialog
      etikett={etikett}
      onStang={onStang}
      onSlojklick={onSlojklick}
      aterfokus={aterfokus}
      utgang={() => (stor && storSkarm() ? 'tona' : dator() ? 'hoger' : 'ner')}
      fokusPaDialogen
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
        {/* Den smala raden med namnet, när bilden har scrollat förbi. Handtaget och krysset ligger ovanpå. */}
        {!bildIKolumn && (
          <div
            aria-hidden
            {...dra}
            className={cn(
              'absolute inset-x-0 top-0 z-10 flex h-14 items-center border-b border-border bg-card/95 pr-16 pl-5 transition-opacity duration-150 sm:pl-7',
              forbi ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
          >
            <span className="truncate font-heading text-base font-semibold">{etikett}</span>
          </div>
        )}
        <span aria-hidden {...dra} className="absolute inset-x-0 top-0 z-20 flex h-5 touch-none justify-center pt-2 md:hidden">
          <span className="h-1.5 w-10 rounded-full bg-muted-foreground/40" />
        </span>
        <button
          type="button"
          aria-label="Stäng"
          onClick={onStang}
          className={cn(ikonKnappStil({ yta: 'paBild' }), 'absolute top-2 right-3 z-20')}
        >
          <X className="size-5" aria-hidden />
        </button>
        {bildIKolumn && bilden}
        <div className={cn('flex min-h-0 flex-1 flex-col', stor && 'lg:min-w-0')}>
          <div ref={scroll} onScroll={scrollat} className="tunn-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {!bildIKolumn && bilden}
            <div
              data-utskrift
              className={cn(
                'space-y-5 px-5 py-5 sm:px-7 sm:py-6',
                // Textraderna hålls läsbara, högst cirka 72 tecken, även när rutan är bred.
                stor && 'lg:px-10 lg:py-8 lg:[&>*]:max-w-[72ch]',
              )}
            >
              <div className={cn(bildIKolumn && 'pr-12')}>{rubrik}</div>
              {children}
            </div>
          </div>
          {fot && (
            <div className={cn('border-t border-border bg-card px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-7 sm:py-4', stor && 'lg:px-8')}>{fot}</div>
          )}
        </div>
      </div>
    </Dialog>
  )
}
