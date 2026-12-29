import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { spelaUtgang, taOgonblick } from '@/components/ui/utgang'
import type { Utgang } from '@/lib/detaljvy'
import { cn } from '@/lib/utils'

/**
 * En modal dialog mitt på skärmen, byggd på <dialog> och showModal(): rätt roll, fokus stannar i dialogen,
 * Esc och tryck utanför stänger, och fokus går tillbaka dit det var när dialogen öppnades.
 * Dialogen visas när den renderas och stängs genom att onStang anropas, så föräldern bestämmer om den finns.
 *
 * När dialogen tas bort, hur det än sker (krysset, Esc, slöjan, ett drag eller bakåtknappen), spelas en kort utgång med
 * en kopia av den: arket glider ner, panelen ut åt höger eller rutan tonas bort, medan slöjan tonas. Med
 * "minska rörelse" försvinner den direkt.
 */
export function Dialog({
  etikett,
  onStang,
  onSlojklick,
  aterfokus,
  utgang,
  fokusPaDialogen = false,
  hallOppen = false,
  children,
  className,
}: {
  etikett: string
  onStang: () => void
  /** Ett tryck på slöjan, med var på skärmen. Svarar den sant stängs dialogen inte, till exempel när ett kort bakom har valts. */
  onSlojklick?: (x: number, y: number) => boolean
  /** Det som ska få fokus när dialogen stängs, i stället för det som hade fokus när den öppnades. */
  aterfokus?: () => HTMLElement | null
  /** Hur dialogen lämnar skärmen, räknat när den stängs. Utan den tonas den bort. */
  utgang?: () => Utgang
  /**
   * Fokus på själva dialogen när den öppnas, i stället för på det första som går att trycka på (ofta krysset). Då får
   * krysset ingen fokusring när man öppnar med fingret. Med tangentbordet når man det med Tab.
   */
  fokusPaDialogen?: boolean
  /** Webbläsaren får inte stänga dialogen själv, eftersom onStang frågar först. Esc två gånger i rad stänger annars i Chrome. */
  hallOppen?: boolean
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  // Det som hade fokus när dialogen öppnades, så att fokus kan gå tillbaka dit. Sparas vid första renderingen,
  // innan fokus har flyttats in i dialogen.
  // I testerna ritas sidan utan webbläsare, och då finns inget document.
  const [tidigare] = useState(() => (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement ? document.activeElement : null))
  const tidigareFokus = useRef(tidigare)
  const borjadeUtanfor = useRef(false)
  const senaste = useRef(onStang)
  const senasteAterfokus = useRef(aterfokus)
  const senasteUtgang = useRef(utgang)
  // Gäller när dialogen öppnas, så det räcker att läsa den en gång.
  const fokusDialogen = useRef(fokusPaDialogen)
  // Falskt när dialogen tas bort. Då ska stängningen i städningen inte anropa onStang igen.
  const monterad = useRef(false)
  useEffect(() => {
    senaste.current = onStang
    senasteAterfokus.current = aterfokus
    senasteUtgang.current = utgang
  })

  // Kopian tas innan React tar bort dialogen ur sidan. Utgången spelas bara om dialogen verkligen togs bort: i
  // StrictMode avmonteras den på låtsas och finns kvar, och då händer ingenting.
  useLayoutEffect(() => {
    const d = ref.current
    return () => {
      if (!d) return
      const ogonblick = taOgonblick(d, senasteUtgang.current?.() ?? 'tona')
      if (ogonblick) queueMicrotask(() => !d.isConnected && spelaUtgang(ogonblick))
    }
  }, [])
  // När Esc senast stängde dialogen. Chrome kan stänga den ändå direkt efter (close watcher när den inte öppnades med
  // ett klick), och då ska close inte stänga en gång till, eftersom varje stängning går ett steg bakåt i historiken.
  const avbruten = useRef(-Infinity)
  const stang = useRef(() => {
    if (monterad.current) senaste.current()
  })

  useEffect(() => {
    const d = ref.current
    if (!d) return
    monterad.current = true
    const forut = tidigareFokus.current
    if (!d.open) d.showModal()
    // Fältet som ska ha fokus när dialogen öppnas. Annars väljer webbläsaren det första som går att fokusera.
    const autofokus = d.querySelector<HTMLElement>('[data-autofokus]')
    if (autofokus) autofokus.focus()
    else if (fokusDialogen.current) d.focus()
    document.documentElement.style.overflow = 'hidden'
    // Dialogen stängs inte här: när den tas bort ur sidan försvinner den ändå, och i StrictMode monteras den på nytt.
    return () => {
      monterad.current = false
      document.documentElement.style.overflow = ''
      // Finns det som hade fokus inte kvar (till exempel en tom ruta som nu har en sak) går fokus till innehållet.
      const mal = senasteAterfokus.current?.() ?? forut
      if (mal?.isConnected) mal.focus()
      else document.getElementById('innehall')?.focus()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={etikett}
      tabIndex={fokusPaDialogen ? -1 : undefined}
      onCancel={(e) => {
        e.preventDefault()
        // React skickar cancel vidare till dialoger runt den här. Bara den översta ska stängas.
        e.stopPropagation()
        avbruten.current = performance.now()
        stang.current()
      }}
      // Webbläsaren kan stänga dialogen själv. Då ska föräldern också veta det, om inte Esc redan har stängt den.
      onClose={(e) => {
        e.stopPropagation()
        if (hallOppen && e.target === e.currentTarget && !ref.current?.open) {
          ref.current?.showModal()
          stang.current()
          return
        }
        if (ref.current?.open || performance.now() - avbruten.current < 1000) return
        stang.current()
      }}
      onMouseDown={(e) => {
        borjadeUtanfor.current = e.target === e.currentTarget
      }}
      onClick={(e) => {
        // Ett tryck på slöjan runt innehållet. Innehållet fyller dialogen, så target är dialogen bara utanför.
        // Trycket ska också ha börjat utanför, så att en markering i sökfältet som släpps utanför inte stänger.
        if (e.target !== e.currentTarget || !borjadeUtanfor.current) return
        if (onSlojklick?.(e.clientX, e.clientY)) return
        stang.current()
      }}
      className={cn(
        'm-auto max-h-[calc(100dvh-2rem)] w-[min(100%-2rem,52rem)] max-w-none overflow-y-auto overscroll-contain rounded-lg border-0 bg-transparent p-0 text-foreground outline-none backdrop:bg-sloja md:backdrop:backdrop-blur-[5px] motion-safe:backdrop:animate-sloja-in',
        className,
      )}
    >
      {children}
    </dialog>
  )
}
