// De inloggade sidorna: vilka sidor som har sidomenyn och bottenmenyn.
import { aktivSida } from '@/lib/meny'

/** Sidorna som visas i den inloggade ramen med sidomeny och bottenmeny: alla sidor i menyn (src/lib/meny.ts) och de utanför den. */
/** Inloggade sidor som inte står i menyn: den planerade kartan. */
const UTANFOR_MENYN = ['/hitta-vandring']

export function arAppsida(pathname: string): boolean {
  const sokvag = pathname.replace(/\/+$/, '') || '/'
  return aktivSida(pathname) !== null || UTANFOR_MENYN.includes(sokvag)
}

/**
 * Sidorna som alla kan öppna, utan inloggning (rutterna oppnaRutter i modulerna). Ett test kontrollerar att listan
 * stämmer med rutterna. För en inloggad är alla andra sökvägar sidor i ramen, också en sida som inte finns.
 */
export const OPPNA_SIDOR = ['/', '/integritet', '/kallor', '/logga-in', '/skapa-konto', '/glomt-losenord', '/nytt-losenord', '/ga-med/:kod', '/van/:kod', '/avregistrera/:kod'] as const

const OPPNA_MONSTER = OPPNA_SIDOR.map((s) => new RegExp(`^${s.replace(/:[^/]+/g, '[^/]+')}$`))

export function arOppenSida(pathname: string): boolean {
  const sokvag = pathname.replace(/\/+$/, '') || '/'
  return OPPNA_MONSTER.some((m) => m.test(sokvag))
}
