import { vanlankAdress } from './vanner'

/** Det av webbläsarens navigator som behövs för att dela, så att det går att testa. */
export type Delare = Partial<Pick<Navigator, 'share'>>

export const DELNINGSTEXT = 'Bli min vän på MinVandring så kan vi planera vandringar tillsammans.'

/** Alla webbläsare har inte en delningsmeny, till exempel Firefox på dator. Då går länken bara att kopiera. */
export function kanDela(delare: Delare): boolean {
  return typeof delare.share === 'function'
}

/** Öppnar enhetens delningsmeny med vänlänken. Sant även när man stänger menyn utan att dela, för det är inget fel. */
export async function delaVanlank(delare: Delare, kod: string): Promise<boolean> {
  if (!delare.share) return false
  try {
    await delare.share({ title: 'Bli vänner på MinVandring', text: DELNINGSTEXT, url: vanlankAdress(kod) })
    return true
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError'
  }
}
