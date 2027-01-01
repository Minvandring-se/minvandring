// Byt en sak i packlistan mot en annan ur förrådet: alternativen med skillnaden i vikt, och det som sparas. Rena funktioner.
import { formateraVikt } from '@/moduler/utrustning'
import { iPacklistan, sammaSort } from '@/moduler/packning/logik/packlista'
import type { Radandring } from '@/moduler/packning/logik/radandring'
import type { Startvikt } from '@/moduler/packning/logik/vikt'
import type { Forradssak, PackradRad, PackstatusRad } from '@/lib/typer'

export interface Bytesval {
  sak: Forradssak
  /** Skillnaden i gram mot saken jag har nu, med radens antal. null när någon av vikterna saknas. */
  skillnad: number | null
  /** Min startvikt efter bytet, eller null när raden inte räknas i den (på kroppen eller tas inte med). */
  startvikt: { gram: number; saknas: number } | null
}

/** Vem som får byta: var och en sin egen modell, och ägare och redigerare det de själva bär. */
export function kanByta(rad: Pick<PackradRad, 'alla' | 'bars_av'>, mittId: string | null, kanAndra: boolean): boolean {
  if (mittId === null) return false
  return rad.alla || (kanAndra && rad.bars_av === mittId)
}

/**
 * En gemensam rad som ingen tar med och som bara är ett behov, till exempel "Brännare". Ägare och redigerare kan välja sin
 * egen sak till den direkt. Har raden redan en sak tar man med den som den är.
 */
export function kanFylla(rad: PackradRad, mittId: string | null, kanAndra: boolean): boolean {
  return mittId !== null && kanAndra && rad.med && !rad.alla && rad.bars_av === null && !harSak(rad, undefined)
}

/** Appens eget gasförslag, "Gas, 2 × 230 g". Det har en vikt men är fortfarande ett behov. */
export const arGasforslag = (rad: Pick<PackradRad, 'namn' | 'underkategori' | 'produkt_id'>) => rad.underkategori === 'bransle' && rad.produkt_id === null && /^Gas, \d/.test(rad.namn)

/** Har raden en riktig sak, eller är den bara ett behov som "Tält" utan vikt och modell? */
export function harSak(rad: PackradRad, min: PackstatusRad | undefined): boolean {
  return rad.alla ? !!min?.namn : rad.produkt_id !== null || (rad.vikt_g !== null && !arGasforslag(rad))
}

/**
 * Mina andra saker att byta till: först samma sort och sedan resten av kategorin, lättast först och de utan vikt sist.
 * Saken jag har nu är inte med. Startvikten räknas som i Startvikt, så att siffran är den man får efter bytet.
 */
export function bytesval(
  saker: readonly Forradssak[],
  rad: PackradRad,
  min: PackstatusRad | undefined,
  start: Pick<Startvikt, 'start' | 'saknas'> | null,
): { sammaSort: Bytesval[]; ovriga: Bytesval[] } {
  const nu = rad.alla ? (min?.vikt_g ?? rad.vikt_g) : rad.vikt_g
  const nuvarande = harSak(rad, min) ? iPacklistan(saker, rad.alla ? [] : [rad], rad.alla && min ? [min] : []) : new Set<string>()
  const antal = Math.max(1, rad.antal)
  const raknas = start !== null && rad.med && rad.typ !== 'kropp'

  const val = saker
    .filter((s) => s.kategori === rad.kategori && !nuvarande.has(s.id))
    .sort((a, b) => (a.vikt_g ?? Infinity) - (b.vikt_g ?? Infinity) || a.namn.localeCompare(b.namn, 'sv'))
    .map((sak): Bytesval => {
      // Utan egen vikt gäller radens vikt på det alla har var sin av, precis som i viktberäkningen.
      const ny = sak.vikt_g ?? (rad.alla ? rad.vikt_g : null)
      return {
        sak,
        skillnad: sak.vikt_g === null || nu === null || !harSak(rad, min) ? null : antal * (sak.vikt_g - nu),
        startvikt: raknas ? { gram: start.start + antal * ((ny ?? 0) - (nu ?? 0)), saknas: start.saknas - (nu === null ? 1 : 0) + (ny === null ? 1 : 0) } : null,
      }
    })
  const samma = (v: Bytesval) => rad.underkategori === null || (v.sak.underkategori !== null && sammaSort(v.sak.underkategori, rad.underkategori))
  return { sammaSort: val.filter(samma), ovriga: val.filter((v) => !samma(v)) }
}

export type Modell = Pick<PackstatusRad, 'packrad_id' | 'deltagare_id' | 'tur_id' | 'packad' | 'namn' | 'vikt_g' | 'produkt_id'>
export type Radbyte = Radandring & Pick<PackradRad, 'namn' | 'vikt_g' | 'produkt_id' | 'underkategori'>

/** Det som sparas vid ett byte, och det som ger tillbaka läget före. */
export type Byte = {
  /** Min sak i förrådet som raden kommer från efteråt, eller null när ingen är känd. */
  sakId: string | null
} & (
  /** Raden får sakens namn och vikt, så att hela gruppen ser vad som kommer med. packad är min bock. */
  | { typ: 'rad'; rad: PackradRad; andring: Radbyte; packad: { fore: boolean; efter: boolean } }
  /** Min egen modell på en rad alla har var sin av. Bocken sparas i samma rad. */
  | { typ: 'modell'; modell: Modell }
)

/** Bytet och hur det ångras. Antalet behålls, och var saken packad blir den opackad. foreSak är saken raden kom från. */
export function byteTill(sak: Forradssak, rad: PackradRad, min: PackstatusRad | undefined, mittId: string, foreSak: string | null): { byte: Byte; angra: Byte } {
  if (rad.alla) {
    const nyckel = { packrad_id: rad.id, deltagare_id: mittId, tur_id: rad.tur_id }
    return {
      byte: { sakId: sak.id, typ: 'modell', modell: { ...nyckel, packad: false, namn: sak.namn, vikt_g: sak.vikt_g, produkt_id: sak.produkt_id } },
      angra: { sakId: foreSak, typ: 'modell', modell: { ...nyckel, packad: min?.packad ?? false, namn: min?.namn ?? null, vikt_g: min?.vikt_g ?? null, produkt_id: min?.produkt_id ?? null } },
    }
  }
  const packad = min?.packad ?? false
  // Raden stannar i sin kategori, så en sak ur en annan kategori lämnar inte sin sort.
  return {
    byte: {
      sakId: sak.id,
      typ: 'rad',
      rad,
      andring: { namn: sak.namn, vikt_g: sak.vikt_g, produkt_id: sak.produkt_id, underkategori: sak.kategori === rad.kategori ? sak.underkategori : rad.underkategori, storlek: sak.storlek?.trim() || null },
      packad: { fore: packad, efter: false },
    },
    angra: {
      sakId: foreSak,
      typ: 'rad',
      rad,
      andring: { namn: rad.namn, vikt_g: rad.vikt_g, produkt_id: rad.produkt_id, underkategori: rad.underkategori, storlek: rad.storlek ?? null },
      packad: { fore: false, efter: packad },
    },
  }
}

/** "600 g lättare", "1,2 kg tyngre" eller "Lika tung". */
export function skillnadstext(gram: number): string {
  if (gram === 0) return 'Lika tung'
  return `${formateraVikt(Math.abs(gram))} ${gram < 0 ? 'lättare' : 'tyngre'}`
}
