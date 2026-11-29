/**
 * Logiken i detaljvyn (src/components/ui/detaljvy.tsx): när ett drag nedåt stänger arket i mobil, vilken bild som
 * syns i bildvisningen, vilket kort på sidan bakom ett klick på slöjan träffar, och länkarna under Finns hos.
 */
import { butiksnamn } from './butiker'

/** Ett drag nedåt stänger arket om det är minst så här långt, eller en fjärdedel av arkets höjd om den är kortare. */
export const STANG_EFTER_PX = 120
/** Ett snabbt drag (px per ms) stänger arket även om det är kort, bara det är minst STANG_SNABBT_PX. */
export const STANG_FART = 0.5
export const STANG_SNABBT_PX = 40

/** Om ett drag nedåt ska stänga arket: långt nog, eller kort men snabbt. Ett drag uppåt stänger aldrig. */
export function skaStangas(dragPx: number, arkHojd: number, fart: number): boolean {
  if (dragPx <= 0) return false
  if (dragPx >= Math.min(STANG_EFTER_PX, arkHojd / 4)) return true
  return fart >= STANG_FART && dragPx >= STANG_SNABBT_PX
}

/** Sakerna som kan öppnas i detaljvyn var man än står, och sidan där de har sin egen vy (katalogen). */
export const EGEN_SIDA = {
  pase: '/matplanering/katalog',
  vara: '/matplanering/katalog',
  livsmedel: '/matplanering/katalog',
  recept: '/matplanering/recept',
} as const

/**
 * Om detaljvyn för en sak ska öppnas av den gemensamma vyn på sidan man står på. På sakens egen katalogsida visar
 * katalogen vyn själv, så där ska den gemensamma inte göra det också.
 */
export function visasDarManStar(sak: keyof typeof EGEN_SIDA, sokvag: string): boolean {
  return sokvag.replace(/\/$/, '') !== EGEN_SIDA[sak]
}

/** Hur länge stängningen spelas. */
export const UTGANG_MS = 220

/** Hur en dialog lämnar skärmen: arket ner i mobil, panelen ut åt höger på dator, och en ruta i mitten tonas bort. */
export type Utgang = 'ner' | 'hoger' | 'tona'

/** Bildrutorna för utgången. Den börjar där dialogen står, även mitt i ett drag, eftersom dragets läge sitter på arket inuti. */
export function utgangsram(utgang: Utgang): Keyframe[] {
  if (utgang === 'ner') return [{ transform: 'translateY(0)' }, { transform: 'translateY(100%)' }]
  if (utgang === 'hoger') return [{ transform: 'translateX(0)' }, { transform: 'translateX(calc(100% + 0.75rem))' }]
  return [
    { opacity: 1, transform: 'scale(1)' },
    { opacity: 0, transform: 'scale(0.97)' },
  ]
}

/** Vilken bild som syns, räknat från hur långt bildvisningen har scrollats i sidled. */
export function bildIndex(scrollLeft: number, bredd: number, antal: number): number {
  if (antal <= 1 || bredd <= 0) return 0
  return Math.min(antal - 1, Math.max(0, Math.round(scrollLeft / bredd)))
}

export interface Ruta {
  id: string
  vanster: number
  topp: number
  hoger: number
  botten: number
}

/** Kortet som en punkt på skärmen träffar, eller null. Används för att bläddra till ett annat kort på dator. */
export function kortVid(rutor: readonly Ruta[], x: number, y: number): string | null {
  return rutor.find((r) => x >= r.vanster && x <= r.hoger && y >= r.topp && y <= r.botten)?.id ?? null
}

export interface Kalla {
  url: string | null | undefined
  typ: 'tillverkare' | 'butik'
}

export interface Lank {
  url: string
  /** Webbplatsens namn utan www, till exempel hilleberg.com. */
  namn: string
  typ: 'tillverkare' | 'butik'
}

/**
 * Länkarna under Finns hos: tillverkarens sida och butikens, i den ordning de ges. Bara http och https, och samma
 * adress visas en gång.
 */
export function finnsHos(kallor: readonly Kalla[]): Lank[] {
  const lankar: Lank[] = []
  for (const k of kallor) {
    if (!k.url) continue
    let adress: URL
    try {
      adress = new URL(k.url)
    } catch {
      continue
    }
    if (adress.protocol !== 'https:' && adress.protocol !== 'http:') continue
    if (lankar.some((l) => l.url === adress.href)) continue
    // En känd butik visas med sitt namn, till exempel ICA. Annars webbplatsen utan www.
    lankar.push({ url: adress.href, namn: butiksnamn(adress.hostname) ?? adress.hostname.replace(/^www\./, ''), typ: k.typ })
  }
  return lankar
}
