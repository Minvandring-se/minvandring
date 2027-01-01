/** Attributet på korten i listan som öppnar detaljvyn, med sakens id. Används för att bläddra och för att ge kortet fokus igen. */
export const DETALJ_ATTRIBUT = 'data-detalj'

/** Det som ska få fokus när vyn stängs: kortet, eller länken eller knappen i kortet när attributet sitter på hela kortet. */
export function kortet(id: string): HTMLElement | null {
  const el = document.querySelector<HTMLElement>(`[${DETALJ_ATTRIBUT}="${CSS.escape(id)}"]`)
  if (!el || el.matches('a, button')) return el
  return el.querySelector<HTMLElement>('a, button')
}
