// Det man väljer ur förrådet i Lägg till utrustning: hur många av varje sak, och texterna om det. Rena funktioner utan databas.
import { formateraVikt, KATEGORIER, kategoriFor, underkategorierFor } from '@/moduler/utrustning'
import { sakerText } from '@/moduler/packning/logik/packmallar'
import { MAX_PACKANTAL } from '@/moduler/packning/logik/radandring'
import type { Forradssak } from '@/lib/typer'

/** Antalet per sak i förrådet. En sak som inte är vald finns inte med. */
export type Valda = ReadonlyMap<string, number>

/** Valen med ett nytt antal för en sak. 0 tar bort den. */
export function medAntal(valda: Valda, sakId: string, antal: number): Valda {
  const ny = new Map(valda)
  if (antal <= 0) ny.delete(sakId)
  else ny.set(sakId, Math.min(MAX_PACKANTAL, Math.round(antal)))
  return ny
}

/**
 * Ett eget kök väljs med alla delar, lika många som man har av dem, precis som när köket väljs i Mitt förråd. En del som
 * redan är vald behåller sitt antal, så en del i två kök räknas en gång.
 */
export function medKok(valda: Valda, delar: readonly Pick<Forradssak, 'id' | 'antal'>[], ja: boolean): Valda {
  const ny = new Map(valda)
  for (const { id, antal } of delar) {
    if (!ja) ny.delete(id)
    else if (!ny.has(id)) ny.set(id, Math.min(MAX_PACKANTAL, Math.max(1, antal)))
  }
  return ny
}

/** De valda sakerna med antalet man valde i stället för antalet i förrådet, i förrådets ordning. */
export function valdaSaker(saker: readonly Forradssak[], valda: Valda): Forradssak[] {
  return saker.flatMap((s) => (valda.has(s.id) ? [{ ...s, antal: valda.get(s.id)! }] : []))
}

/**
 * Vikten under namnet: "199 g · du har 3" innan man valt, och "2 × 199 g = 398 g" när man tar med flera. Hur många man
 * har visas bara när det är fler än en.
 */
export function sakvikttext(sak: Pick<Forradssak, 'vikt_g' | 'antal'>, valt: number): string {
  const har = sak.antal > 1 ? ` · du har ${sak.antal}` : ''
  if (sak.vikt_g === null) return `Ingen vikt${har}`
  const vikt = formateraVikt(sak.vikt_g)
  return valt > 1 ? `${valt} × ${vikt} = ${formateraVikt(valt * sak.vikt_g)}` : `${vikt}${har}`
}

type Vald = Pick<Forradssak, 'vikt_g' | 'antal'>

/** Vikten sist i en text, " · 548 g". Saknas någon vikt står det minst, och utan en enda vikt är den tom. */
function viktdel(saker: readonly Vald[]): string {
  const medVikt = saker.filter((s) => s.vikt_g !== null)
  const gram = medVikt.reduce((n, s) => n + s.antal * s.vikt_g!, 0)
  return medVikt.length === 0 ? '' : ` · ${medVikt.length < saker.length ? 'minst ' : ''}${formateraVikt(gram)}`
}

/** Huvudknappen i en egen packlista: "Lägg till 4 saker · 548 g". Den räknar varje exemplar. */
export function laggTillText(saker: readonly Vald[]): string {
  const antal = saker.reduce((n, s) => n + s.antal, 0)
  return antal === 0 ? 'Lägg till' : `Lägg till ${antal} ${antal === 1 ? 'sak' : 'saker'}${viktdel(saker)}`
}

/** Det man har valt till en tur: "2 saker · 548 g". En sak med flera exemplar räknas en gång, som i nästa steg. */
export const urvalstext = (saker: readonly Vald[]) => `${sakerText(saker.length)}${viktdel(saker)}`

/**
 * Förrådets saker per kategori, i samma ordning som i Mitt förråd. Inom kategorin står de efter sort och sedan namn, så
 * att till exempel alla strumpor står tillsammans.
 */
export function sakerPerKategori<T extends Pick<Forradssak, 'namn' | 'kategori' | 'underkategori'>>(saker: readonly T[]): { nyckel: string; etikett: string; saker: T[] }[] {
  return KATEGORIER.map((k) => {
    const sorter = underkategorierFor(k.nyckel).map((u): string => u.nyckel)
    const plats = (s: T) => (s.underkategori !== null && sorter.includes(s.underkategori) ? sorter.indexOf(s.underkategori) : sorter.length)
    const har = saker.filter((s) => kategoriFor(s.kategori).nyckel === k.nyckel)
    return { nyckel: k.nyckel as string, etikett: k.etikett as string, saker: har.sort((a, b) => plats(a) - plats(b) || a.namn.localeCompare(b.namn, 'sv', { numeric: true })) }
  }).filter((g) => g.saker.length > 0)
}
