// Fyll i vikter: sakerna i Mitt förråd utan säker vikt, och vikterna man har skrivit. Rena funktioner utan databas.
import { arPar, formateraVikt, viktstatus } from './forrad'
import { sortera } from './forradslista'
import { tolkaVikt } from '@/moduler/packning'
import type { Forradssak } from '@/lib/typer'

/** Sakerna att väga: de utan vikt i bokstavsordning, och de med uppskattad vikt med den tyngsta först. */
export function attVaga(saker: readonly Forradssak[]): { saknas: Forradssak[]; uppskattade: Forradssak[] } {
  const med = (status: ReturnType<typeof viktstatus>) => saker.filter((s) => viktstatus(s) === status)
  return { saknas: sortera(med('saknas'), 'namn'), uppskattade: sortera(med('uppskattad'), 'tyngst') }
}

/** Länken överst i förrådet när ingen vikt saknas: "1 uppskattad vikt". */
export function uppskattadeText(antal: number): string {
  return antal === 1 ? '1 uppskattad vikt' : `${antal} uppskattade vikter`
}

/** Raden under namnet: vad katalogen säger, och vad man ska väga när det är ett par eller flera. null när inget behöver sägas. */
export function vaghjalp(sak: Forradssak): string | null {
  const delar = [
    viktstatus(sak) === 'uppskattad' && sak.vikt_g !== null ? `Katalogen säger ${formateraVikt(sak.vikt_g)}` : null,
    arPar(sak.underkategori) ? 'Väg ett par' : sak.antal > 1 ? `Väg en, du har ${sak.antal}` : null,
  ].filter(Boolean)
  return delar.length > 0 ? delar.join('. ') : null
}

export interface NyVikt {
  sak: Forradssak
  g: number
}

/** Vikterna som går att spara, och om något fält är fel. Tomma fält hoppas över. */
export function skrivnaVikter(saker: readonly Forradssak[], texter: Readonly<Record<string, string>>): { vikter: NyVikt[]; fel: boolean } {
  const vikter: NyVikt[] = []
  let fel = false
  for (const sak of saker) {
    const svar = tolkaVikt(texter[sak.id] ?? '')
    if (!svar.ok) fel = true
    else if (svar.g !== null) vikter.push({ sak, g: svar.g })
  }
  return { vikter, fel }
}

/** Kvittot längst ner: "2 vikter sparade." */
export function sparadeText(antal: number): string {
  return antal === 1 ? '1 vikt sparad.' : `${antal} vikter sparade.`
}
