import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { BANDLUFT } from '@/components/ui/band'
import { Kategoriikon } from '@/moduler/utrustning/komponenter/Kategoriikon'
import { kategorihuvud, LISTANS_SLUT } from '@/moduler/utrustning/komponenter/kategorihuvud'
import type { KategoriNyckel } from '@/moduler/utrustning/logik/forrad'
import type { Kategoriring } from '@/moduler/utrustning/logik/forradslista'
import { cn } from '@/lib/utils'

/** Det som betyder att man skrollar själv igen efter ett tryck på en ring. */
const EGEN_SKROLL = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const

/**
 * Kategorierna som ringar på en rad, som Fyll på ditt förråd på Hem. Hel ring är en kategori man har saker i: den öppnar
 * kategorin och lägger den överst, och raden följer med när man skrollar och visar var man är. Streckad ring i rost saknar saker och öppnar Lägg till
 * utrustning. Raden går att svepa i sidled.
 */
export function Kategoriringar({ ringar, onOppna, onLaggTill }: { ringar: readonly Kategoriring[]; /** Öppnar kategorin om den är minimerad. */ onOppna: (k: KategoriNyckel) => void; onLaggTill: (k: KategoriNyckel) => void }) {
  const rad = useRef<HTMLUListElement>(null)
  // Ringen man tryckte på är markerad tills man skrollar själv, också när sidan tar slut innan rubriken når raden.
  const tryckt = useRef(false)
  const [aktiv, setAktiv] = useState<string | null>(null)
  const finns = ringar.filter((r) => r.finns).map((r) => r.nyckel)
  const nycklar = finns.join(' ')
  const vald = aktiv && finns.includes(aktiv as KategoriNyckel) ? aktiv : (finns[0] ?? null)

  // Den sista delen vars rubrik har nått raden är den man är i.
  useEffect(() => {
    let ruta = 0
    const las = () => {
      ruta = 0
      if (tryckt.current) return
      const kant = (rad.current?.getBoundingClientRect().bottom ?? 0) + 48
      let sista: string | null = null
      let sistaTopp = -Infinity
      for (const n of nycklar.split(' ')) {
        const topp = document.getElementById(kategorihuvud(n))?.getBoundingClientRect().top
        // På dator står två delar bredvid varandra. Då är man i den vänstra.
        if (topp !== undefined && topp <= kant && topp > sistaTopp + 2) {
          sista = n
          sistaTopp = topp
        }
      }
      setAktiv(sista)
    }
    const rullar = () => {
      if (!ruta) ruta = window.requestAnimationFrame(las)
    }
    const egen = () => {
      tryckt.current = false
    }
    window.addEventListener('scroll', rullar, { passive: true })
    for (const h of EGEN_SKROLL) window.addEventListener(h, egen, { passive: true })
    return () => {
      for (const h of EGEN_SKROLL) window.removeEventListener(h, egen)
      window.removeEventListener('scroll', rullar)
      window.cancelAnimationFrame(ruta)
    }
  }, [nycklar])

  // Den markerade ringen hålls synlig i raden, utan att sidan rullar.
  useEffect(() => {
    const ul = rad.current
    const ring = ul?.querySelector<HTMLElement>('[aria-current]')
    if (ul && ring) ul.scrollTo({ left: ring.offsetLeft - (ul.clientWidth - ring.clientWidth) / 2 })
  }, [vald])

  function hoppa(nyckel: KategoriNyckel) {
    // Kategorin ska vara utfälld innan platsen räknas.
    flushSync(() => {
      onOppna(nyckel)
      setAktiv(nyckel)
    })
    const rubrik = document.getElementById(kategorihuvud(nyckel))
    const slut = document.getElementById(LISTANS_SLUT)
    if (!rubrik) return
    tryckt.current = true
    // De sista kategorierna når inte upp till raden om sidan tar slut. Då får listan så mycket luft som saknas under sig.
    if (slut) {
      slut.style.height = ''
      const marginal = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + parseFloat(getComputedStyle(rubrik).scrollMarginTop)
      const saknas = rubrik.getBoundingClientRect().top - marginal + window.scrollY + window.innerHeight - document.documentElement.scrollHeight
      if (saknas > 0) slut.style.height = `${Math.ceil(saknas)}px`
    }
    rubrik.scrollIntoView({ block: 'start', behavior: 'instant' })
    ;(rubrik.querySelector('button') ?? rubrik).focus({ preventScroll: true })
  }

  return (
    <nav aria-label="Kategorier i förrådet" className={cn('sticky top-0 z-20 border-b border-border bg-background print:hidden', BANDLUFT)}>
      <ul ref={rad} className="relative mx-auto -my-px flex max-w-[75rem] gap-0.5 overflow-x-auto py-2 [scrollbar-width:none] max-lg:-mx-3">
        {ringar.map((r) => (
          <li key={r.nyckel} className="shrink-0">
            <button
              type="button"
              aria-label={r.finns ? r.etikett : `Lägg till i ${r.etikett}`}
              aria-current={r.finns && r.nyckel === vald ? 'location' : undefined}
              aria-haspopup={r.finns ? undefined : 'dialog'}
              onClick={() => (r.finns ? hoppa(r.nyckel) : onLaggTill(r.nyckel))}
              className="group flex w-18 cursor-pointer hover:text-primary flex-col items-center gap-1 rounded-knapp py-1 text-[0.8125rem] leading-tight font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <span
                className={cn(
                  'flex size-12 items-center justify-center rounded-full border-2 transition-colors',
                  !r.finns
                    ? 'border-dashed border-accent group-hover:bg-accent-soft'
                    : r.nyckel === vald
                      ? 'border-primary bg-primary'
                      : 'border-primary group-hover:bg-primary-soft',
                )}
              >
                <Kategoriikon kategori={r.nyckel} storlek={24} className={!r.finns ? 'text-accent' : r.nyckel === vald ? 'text-primary-foreground' : undefined} />
              </span>
              <span className={r.finns ? undefined : 'text-accent-strong'}>{r.kort}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
