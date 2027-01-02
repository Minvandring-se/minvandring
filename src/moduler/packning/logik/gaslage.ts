import { formateraPatroner, gasbehov, patronforslag } from '@/moduler/mat'
import { formateraVikt } from '@/lib/viktformat'
import type { PackradRad, PackstatusRad } from '@/lib/typer'
import { behoverInte, statusnyckel } from './packlista'

/** En rad i packlistan med gas. gram är gasen i alla patroner på raden, och null när storleken inte går att se. */
export interface Gasrad {
  rad: PackradRad
  gram: number | null
}

/** Bränsle som inte är gas i patron, till exempel "Rödsprit" och "Bränsleflaska". */
const INTE_GAS = /sprit|etanol|bensin|fotogen|tablett|esbit|ved\b|pellets|flask|gel\b/i
/** Ett bränsle utan sort i förrådet räknas bara när namnet säger att det är gas. */
const GASNAMN = /\bgas(ol|en)?\b|gas(patron|tub|burk|behållare)/i
/** Så mycket gas en skruvpatron brukar ha. Andra tal i ett namn är något annat, till exempel vikten på en full patron. */
const rimligPatron = (g: number) => (g >= 90 && g <= 120) || (g >= 200 && g <= 250) || (g >= 420 && g <= 500)

/** Gasen ur namnet: "Gas, 450 g + 2 × 230 g" ger 910. null när ingen storlek står där eller när något av talen inte är en patron. */
export function gasUrNamn(namn: string): number | null {
  const delar = [...namn.matchAll(/(?:(\d{1,2})\s*(?:×|x|st)\s*)?(?<!\d)(\d{2,4})\s*(?:g|gram)\b/gi)]
  if (delar.length === 0 || !delar.every((d) => rimligPatron(Number(d[2])))) return null
  return delar.reduce((s, d) => s + Number(d[1] ?? 1) * Number(d[2]), 0)
}

type Gassak = Pick<PackradRad, 'namn' | 'produkter'>

/** Gasen i en sak: ur katalogen när den är vald därifrån, annars ur namnet. 'annat' är ett annat bränsle. */
function gasISak({ namn, produkter }: Gassak): number | null | 'annat' {
  const e = produkter?.egenskaper as { typ?: unknown; bransle_g?: unknown } | null | undefined
  if (typeof e?.typ === 'string') return e.typ !== 'skruvpatron' ? 'annat' : typeof e.bransle_g === 'number' ? e.bransle_g : gasUrNamn(namn)
  return INTE_GAS.test(namn) ? 'annat' : gasUrNamn(namn)
}

/** Gasen i packlistan, och om där finns ett annat bränsle. På en rad alla har var sin av räknas var och ens egen sak. */
export function gasIPacklistan(
  rader: readonly PackradRad[],
  status: ReadonlyMap<string, PackstatusRad>,
  deltagare: readonly { id: string; typ: 'person' | 'hund' }[],
): { gas: Gasrad[]; annat: boolean } {
  const gas: Gasrad[] = []
  let annat = false
  for (const rad of rader) {
    if (!rad.med || !(rad.underkategori === 'bransle' || (rad.kategori === 'kok' && !rad.underkategori && GASNAMN.test(rad.namn)))) continue
    const saker: Gassak[] = rad.alla
      ? deltagare
          .filter((d) => d.typ === 'person' && !behoverInte(rad, status, d.id))
          .map((d) => {
            const egen = status.get(statusnyckel(rad.id, d.id))
            return egen?.namn ? { namn: egen.namn, produkter: egen.produkter } : rad
          })
      : [rad]
    const mangder = saker.map(gasISak)
    if (mangder.includes('annat')) annat = true
    const gram = mangder.filter((m) => m !== 'annat')
    if (gram.length === 0) continue
    gas.push({ rad, gram: gram.includes(null) ? null : Math.max(1, rad.antal) * gram.reduce<number>((s, g) => s + (g ?? 0), 0) })
  }
  return { gas, annat }
}

/** Patronerna rundas olika av märkena (227 och 230 g, 450 mot veckans 460 g), så några procent för lite räcker. */
const MARGINAL = 0.05

export type Gasdom = 'ingen' | 'racker' | 'for_lite' | 'okand'

/** Räcker gasen? Saknar någon patron storlek är svaret okänt, om inte resten räcker ändå. */
export function gasdom(gas: readonly Gasrad[], behovG: number): { dom: Gasdom; gram: number } {
  const gram = gas.reduce((s, g) => s + (g.gram ?? 0), 0)
  if (gas.length === 0) return { dom: 'ingen', gram }
  if (gram >= behovG * (1 - MARGINAL)) return { dom: 'racker', gram }
  return { dom: gas.some((g) => g.gram === null) ? 'okand' : 'for_lite', gram }
}

/**
 * Läget på raden Gas till köket under packlistan. Utan gas i listan står patronerna som räcker, till exempel "2 × 450 g
 * räcker på sommaren", och annars om gasen räcker. Finns ett annat bränsle säger appen inte att gasen är för lite.
 * null utan personer eller dagar.
 */
export function gaslage(personer: number, dagar: number, vinter: boolean, gas: readonly Gasrad[] = [], annat = false): { text: string; varning: boolean } | null {
  const behov = gasbehov(personer, dagar, vinter ? 'vinter' : 'sommar')
  if (behov === 0) return null
  const nar = vinter ? 'med snösmältning' : 'på sommaren'
  const har = personer === 1 ? 'Du har' : 'Ni har'
  const { dom, gram } = gasdom(gas, behov)
  if (dom === 'racker') return { text: `${har} ${formateraVikt(gram)} gas, och det räcker ${nar}`, varning: false }
  if (dom === 'okand') return { text: `Välj vilken patron ${har.toLowerCase()}, så ser du om gasen räcker`, varning: false }
  if (dom === 'for_lite') return annat ? { text: `${har} ${formateraVikt(gram)} gas och ett annat bränsle`, varning: false } : { text: `${har} ${formateraVikt(gram)} gas, men kan behöva cirka ${formateraVikt(behov)}`, varning: true }
  const patroner = patronforslag(behov)
  return { text: patroner ? `${formateraPatroner(patroner)} räcker ${nar}` : 'Fler än åtta patroner', varning: false }
}

/** Gasen som fattas i packlistan. 0 när den räcker, när en patron saknar storlek eller när ett annat bränsle kan täcka resten. */
export function gasAttLaggaTill(gas: readonly Gasrad[], annat: boolean, behovG: number): number {
  const { dom, gram } = gasdom(gas, behovG)
  return annat || dom === 'racker' || dom === 'okand' ? 0 : behovG - gram
}

/** Hur mycket mer gas än förslaget, när det är minst en patron på 230 g för mycket. Annars null. */
export function onodigGas(gram: number, behovG: number): number | null {
  const over = gram - behovG
  return over >= 230 ? over : null
}
