import type { IkonNamn } from './Ikon'
import { IKONER, MASK, type Ikonelement } from './ikondata'

const SVG = 'http://www.w3.org/2000/svg'
let nummer = 0

/** SVG skriver de flesta attribut med bindestreck, men React och ikondata med stor bokstav. */
const attributnamn = (n: string) => (n.startsWith('stroke') || n.startsWith('fill') ? n.replace(/[A-Z]/g, (b) => `-${b.toLowerCase()}`) : n)

function rita([tagg, attribut, barn]: Ikonelement, maskId: string): SVGElement {
  const el = document.createElementNS(SVG, tagg)
  for (const [namn, varde] of Object.entries(attribut)) el.setAttribute(attributnamn(namn), varde === MASK ? maskId : varde.replaceAll(`url(#${MASK})`, `url(#${maskId})`))
  el.append(...barn.map((b) => rita(b, maskId)))
  return el
}

/** Samma ikon som komponenten Ikon, som ett element i sidan. Bara för det som ritas utan React, som märkena på kartan. */
export function ikonDom(namn: IkonNamn, storlek: number): SVGElement {
  nummer += 1
  const svg = document.createElementNS(SVG, 'svg')
  for (const [n, v] of Object.entries({ width: String(storlek), height: String(storlek), viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' })) svg.setAttribute(n, v)
  svg.append(...IKONER[namn].map((e) => rita(e, `ikondom-${nummer}`)))
  return svg
}
