import { UTGANG_MS, utgangsram, type Utgang } from '@/lib/detaljvy'

/** Det som behövs för att spela utgången: en kopia av dialogen som den ser ut just innan den tas bort. */
export interface Ogonblick {
  kopia: HTMLDialogElement
  utgang: Utgang
}

const minskaRorelse = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Tar en kopia av dialogen precis innan den tas bort, med scrollen och dragets läge kvar. Kopian kan inte nås med
 * tangentbord eller skärmläsare, och öppningsanimationen är avstängd i den. null med "minska rörelse", då stängs
 * dialogen direkt som förut.
 */
export function taOgonblick(d: HTMLDialogElement, utgang: Utgang): Ogonblick | null {
  if (minskaRorelse() || !d.open) return null
  const kopia = d.cloneNode(true) as HTMLDialogElement
  const original = [d, ...d.querySelectorAll<HTMLElement>('*')]
  const kopior = [kopia, ...kopia.querySelectorAll<HTMLElement>('*')]
  kopior.forEach((el, i) => {
    el.style.animation = 'none'
    el.removeAttribute('id')
    const o = original[i]
    // Scrollen följer inte med i en kopia. Den sätts när kopian ligger på sidan, i spelaUtgang.
    if (o && (o.scrollTop || o.scrollLeft)) el.dataset.scroll = `${o.scrollLeft},${o.scrollTop}`
  })
  kopia.setAttribute('aria-hidden', 'true')
  kopia.inert = true
  return { kopia, utgang }
}

/**
 * Spelar utgången med kopian: arket glider ner, panelen ut åt höger eller den stora rutan tonas och krymper, medan
 * slöjan tonas bort. Sedan tas kopian och slöjan bort. Dialogen själv är redan borta, så fokus och adress är som förut.
 */
export function spelaUtgang({ kopia, utgang }: Ogonblick) {
  const sloja = document.createElement('div')
  sloja.setAttribute('aria-hidden', 'true')
  Object.assign(sloja.style, { position: 'fixed', inset: '0', zIndex: '60', background: 'var(--color-sloja)', pointerEvents: 'none' })
  // Samma oskärpa som dialogens slöja från md, så att den tonas bort med slöjan.
  if (window.matchMedia('(min-width: 48rem)').matches) sloja.style.backdropFilter = 'blur(5px)'
  Object.assign(kopia.style, { position: 'fixed', inset: '0', zIndex: '61', pointerEvents: 'none' })
  document.body.append(sloja, kopia)
  kopia.show()
  for (const el of kopia.querySelectorAll<HTMLElement>('[data-scroll]')) {
    const [x, y] = (el.dataset.scroll ?? '0,0').split(',').map(Number)
    el.scrollTo(x, y)
  }
  const tid = { duration: UTGANG_MS, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' as const }
  const ut = kopia.animate(utgangsram(utgang), tid)
  sloja.animate([{ opacity: 1 }, { opacity: 0 }], tid)
  const stada = () => {
    kopia.remove()
    sloja.remove()
  }
  ut.finished.then(stada, stada)
}
