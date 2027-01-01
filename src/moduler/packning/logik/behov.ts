// Alla har var sin: raden är behovet ("Sovsäck") och var och en har sin egen sak. Rena funktioner utan databas.
import { packradFranSak, packradFranVarden, type Bars, type NyPackrad } from '@/moduler/packning/logik/packlista'
import type { Radandring } from '@/moduler/packning/logik/radandring'
import type { Modell } from '@/moduler/packning/logik/byt'
import type { Koppling } from '@/moduler/packning/logik/sakensTurer'
import { underkategoriFor, type SakVarden } from '@/moduler/utrustning'
import type { Forradssak, PackradRad, PackstatusRad } from '@/lib/typer'

/** Sorter vars namn inte säger vad saken är. Då heter raden som saken. */
const OTYDLIGA = ['ovrigt', 'ryggsackstillbehor']

type MedSort = { namn: string; kategori: string; underkategori: string | null }

/** Sortens namn utan förklaringen inom parentes: "Lakan (liner)" blir "Lakan". null när sorten saknas eller är otydlig. */
function sortnamn(sak: MedSort): string | null {
  if (sak.underkategori === null || OTYDLIGA.includes(sak.underkategori)) return null
  return underkategoriFor(sak.kategori, sak.underkategori)?.etikett.replace(/\s*\(.*\)$/, '') ?? null
}

/**
 * Vad raderna ska heta: sorten, till exempel "Sovsäck". En sak utan sort heter som den heter, och likaså flera av samma
 * sort på en gång, till exempel jacka och byxor bland regnkläderna, så att raderna går att skilja åt.
 */
export function behovsnamn(saker: readonly MedSort[]): string[] {
  const sorter = saker.map(sortnamn)
  return saker.map((s, i) => {
    const sort = sorter[i]
    return (sort !== null && sorter.filter((x) => x === sort).length === 1 ? sort : s.namn).slice(0, 120)
  })
}

export interface NyaRader {
  rader: (NyPackrad & { id: string })[]
  /** Min egen modell på raderna alla har var sin av. */
  modeller: Modell[]
  /** Vilken av mina saker varje rad kommer från. */
  kopplingar: Koppling[]
}

/** Raden utan min modell och min vikt, och modellen för sig. */
function delaUpp(rad: NyPackrad, namn: string, mittId: string, id: string): { rad: NyPackrad & { id: string }; modell: Modell } {
  return {
    rad: { ...rad, id, namn, produkt_id: null, vikt_g: null, storlek: null },
    modell: { packrad_id: id, deltagare_id: mittId, tur_id: rad.tur_id, packad: false, namn: rad.namn, vikt_g: rad.vikt_g, produkt_id: rad.produkt_id },
  }
}

const slumpId = () => crypto.randomUUID()

/** Saker ur förrådet som rader i turen, och med Alla har var sin också min egen modell på varje rad. */
export function nyaRader(saker: readonly Forradssak[], turId: string, bars: Bars, mittId: string, nyttId: () => string = slumpId): NyaRader {
  const rader = saker.map((s) => ({ ...packradFranSak(s, turId, bars), id: nyttId() }))
  const kopplingar = rader.map((r, i) => ({ packrad_id: r.id, tur_id: turId, sak_id: saker[i].id }))
  if (bars.som !== 'alla') return { rader, modeller: [], kopplingar }
  const namn = behovsnamn(saker)
  const delade = rader.map((r, i) => delaUpp(r, namn[i], mittId, r.id))
  return { rader: delade.map((d) => d.rad), modeller: delade.map((d) => d.modell), kopplingar }
}

/** En sak man skriver in själv. Namnet man skrev är också vad de andra ser, men vikten gäller bara en själv. */
export function nyRadFranVarden(v: SakVarden, turId: string, bars: Bars, mittId: string, nyttId: () => string = slumpId): NyaRader {
  const rad = { ...packradFranVarden(v, turId, bars), id: nyttId() }
  if (bars.som !== 'alla') return { rader: [rad], modeller: [], kopplingar: [] }
  const d = delaUpp(rad, rad.namn, mittId, rad.id)
  return { rader: [d.rad], modeller: [d.modell], kopplingar: [] }
}

export type Vemandring = Radandring & Partial<Pick<PackradRad, 'produkt_id'>>

/**
 * När en rad byter till eller från Alla har var sin följer saken med den som bar den:
 * - till alla: raden blir behovet utan vikt, och saken blir bärarens egen modell med vikten i formuläret.
 * - från alla: raden blir den nya bärarens egen modell, om hen har valt en.
 * Andra ändringar lämnas som de är.
 */
export function medSaken(
  rad: PackradRad,
  andring: Radandring,
  status: (deltagareId: string) => PackstatusRad | undefined,
): { andring: Vemandring; modell: Modell | null } {
  if (andring.alla === true && !rad.alla && rad.bars_av) {
    const vikt = andring.vikt_g === undefined ? rad.vikt_g : andring.vikt_g
    return {
      andring: { ...andring, namn: behovsnamn([{ ...rad, ...andring }])[0], produkt_id: null, vikt_g: null, storlek: null },
      modell: { packrad_id: rad.id, deltagare_id: rad.bars_av, tur_id: rad.tur_id, packad: status(rad.bars_av)?.packad ?? false, namn: andring.namn ?? rad.namn, vikt_g: vikt, produkt_id: rad.produkt_id },
    }
  }
  if (andring.alla === false && rad.alla && andring.bars_av) {
    const m = status(andring.bars_av)
    if (m?.namn) return { andring: { vikt_g: m.vikt_g, ...andring, namn: m.namn, produkt_id: m.produkt_id }, modell: null }
  }
  return { andring, modell: null }
}
