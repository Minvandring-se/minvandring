import { Info } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { IkonKnapp } from '@/components/ui/ikonKnapp'

/** Minsta avståndet till skärmens kant, i px. */
const LUFT = 12
/** Så länge står rutan kvar när musen lämnar knappen, så att man hinner föra den över texten. */
const DROJ_MS = 150

/**
 * En liten informationsknapp intill en rubrik eller etikett, med en kort förklaring. Texten visas när man för musen över
 * knappen och när man trycker på den, så att den fungerar på telefon och med tangentbord. Den stängs med Esc, ett tryck
 * bredvid och när sidan rullar. Skärmläsare läser texten som knappens beskrivning. Ligger i webbläsarens översta lager
 * (popover), så att ett kort med overflow-hidden aldrig klipper den.
 */
export function Forklaring({ etikett, text, className }: { /** Till exempel "Vad är Anpassade kök?" */ etikett: string; text: string; className?: string }) {
  const id = useId()
  const knapp = useRef<HTMLButtonElement>(null)
  const ruta = useRef<HTMLSpanElement>(null)
  const droj = useRef(0)
  const [oppen, setOppen] = useState(false)

  useEffect(() => {
    const r = ruta.current
    const k = knapp.current
    if (!oppen || !r || !k) return
    r.showPopover?.()
    const plats = k.getBoundingClientRect()
    const bredd = r.offsetWidth
    r.style.left = `${Math.max(LUFT, Math.min(plats.left + plats.width / 2 - bredd / 2, window.innerWidth - bredd - LUFT))}px`
    const under = plats.bottom + r.offsetHeight + LUFT <= window.innerHeight
    r.style.top = `${under ? plats.bottom : plats.top - r.offsetHeight}px`

    const stang = () => setOppen(false)
    const utanfor = (e: Event) => {
      if (!k.contains(e.target as Node) && !r.contains(e.target as Node)) stang()
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') stang()
    }
    document.addEventListener('pointerdown', utanfor)
    document.addEventListener('keydown', esc)
    window.addEventListener('scroll', stang, { passive: true })
    window.addEventListener('resize', stang)
    return () => {
      document.removeEventListener('pointerdown', utanfor)
      document.removeEventListener('keydown', esc)
      window.removeEventListener('scroll', stang)
      window.removeEventListener('resize', stang)
      if (r.isConnected) r.hidePopover?.()
    }
  }, [oppen])

  useEffect(() => () => window.clearTimeout(droj.current), [])

  return (
    <span
      className={className}
      onPointerEnter={(e) => {
        window.clearTimeout(droj.current)
        if (e.pointerType === 'mouse') setOppen(true)
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') droj.current = window.setTimeout(() => setOppen(false), DROJ_MS)
      }}
    >
      <IkonKnapp
        ref={knapp}
        etikett={etikett}
        aria-describedby={id}
        aria-expanded={oppen}
        onBlur={() => setOppen(false)}
        // Med musen är rutan redan öppen, och då ska ett klick inte stänga den. detail är 0 från tangentbordet.
        onClick={(e) => setOppen((o) => ((e.nativeEvent as PointerEvent).pointerType === 'mouse' && e.detail > 0 ? true : !o))}
      >
        <Info className="size-4.5" aria-hidden />
      </IkonKnapp>
      <span
        ref={ruta}
        id={id}
        popover="manual"
        className="fixed inset-auto m-0 w-max max-w-72 rounded-ruta border border-border bg-card px-4 py-3 text-sm leading-normal font-normal text-foreground shadow-lyft"
      >
        {text}
      </span>
    </span>
  )
}
