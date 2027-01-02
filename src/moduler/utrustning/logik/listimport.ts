// Ta in en packlista: läser en inklistrad lista eller en CSV-fil och gör raderna till saker i förrådet. Tre sorter
// förstås: en tabell med rubriker (kalkylark, andra packappar), en tabell utan rubriker och vanlig text med en sak per rad.
// Rena funktioner utan databas. Listan läses i webbläsaren och skickas aldrig någonstans.
import { tolkaVikt } from '@/moduler/packning'
import type { Produkt, Typ } from '@/lib/typer'
import { faltFran, forvaldTyp, KATEGORIER, MAX_NOTERING, medKategori, medUnderkategori, tolkaSak, underkategoriFor, type KategoriNyckel, type SakFalt, type SakVarden } from './forrad'
import { gissaKategori, type Kategorival } from './forradTillagg'
import { forvalFranProdukt } from './produktsok'

/** Flest saker som tas in på en gång, och största filen. */
export const MAX_RADER = 500
export const MAX_FIL_BYTE = 1_000_000

export interface Importrad {
  id: string
  /** Samma fält som i formuläret för en sak, så att de kontrolleras på samma sätt (tolkaSak). */
  falt: SakFalt
  /** Var saken bärs när listan säger det. Då gäller det också efter ett byte av kategori. */
  typUrListan: Typ | null
  /** En sak med samma namn finns redan i förrådet. */
  finnsRedan: boolean
  /** Den som bär saken enligt listan, när det är någon annan än man själv. */
  barsAv: string | null
  /** Användaren har valt själv om saken ska med. */
  val: boolean | null
  /** Produkten man har valt ur katalogen, och fälten från listan, så att valet går att ta bort. */
  produkt: { id: string; version: string | null; storlek: string | null; fore: SakFalt } | null
  /** Förslaget ur katalogen är avböjt. */
  nejTack: boolean
}

type Kolumn = 'namn' | 'antal' | 'vikt' | 'enhet' | 'kategori' | 'notering' | 'typ' | 'kropp' | 'forbrukas' | 'barsAv'

const RUBRIKER: Record<Exclude<Kolumn, 'vikt'>, readonly string[]> = {
  namn: ['sak', 'saker', 'namn', 'pryl', 'utrustning', 'artikel', 'produkt', 'benämning', 'item name', 'item', 'name', 'gear'],
  antal: ['antal', 'st', 'qty', 'quantity'],
  enhet: ['enhet', 'unit'],
  kategori: ['kategori', 'category', 'grupp'],
  notering: ['notering', 'anteckning', 'anteckningar', 'kommentar', 'beskrivning', 'desc', 'description', 'notes'],
  typ: ['typ'],
  kropp: ['på kroppen', 'bärs på kroppen', 'worn'],
  forbrukas: ['förbrukas', 'förbrukning', 'consumable'],
  barsAv: ['bärs av', 'bärare', 'packas av', 'vem'],
}

/** Kategoriernas namn i andras listor, på svenska och engelska. */
const KATEGORIORD: Record<string, KategoriNyckel> = {
  packning: 'packning',
  'big 3': 'packning',
  sova: 'sova',
  sömn: 'sova',
  sleep: 'sova',
  'sleep system': 'sova',
  kök: 'kok',
  matlagning: 'kok',
  kitchen: 'kok',
  cooking: 'kok',
  vatten: 'vatten',
  water: 'vatten',
  hydration: 'vatten',
  kläder: 'klader',
  clothing: 'klader',
  clothes: 'klader',
  elektronik: 'prylar',
  prylar: 'prylar',
  electronics: 'prylar',
  säkerhet: 'sakerhet',
  navigation: 'sakerhet',
  safety: 'sakerhet',
  verktyg: 'verktyg',
  tools: 'verktyg',
  'första hjälpen': 'medicin',
  medicin: 'medicin',
  'first aid': 'medicin',
  hygien: 'hygien',
  hygiene: 'hygien',
  toiletries: 'hygien',
  vinter: 'vinter',
  winter: 'vinter',
  hund: 'hund',
  dog: 'hund',
  övrigt: 'ovrigt',
  misc: 'ovrigt',
  miscellaneous: 'ovrigt',
  other: 'ovrigt',
}

/** Engelska namn på saker, som hela ord. De svenska står i gissaKategori. */
const SAKORD: readonly [string, KategoriNyckel, string | null][] = [
  ['backpack', 'packning', 'ryggsack'],
  ['sleeping bag', 'sova', 'sovsack'],
  ['sleeping pad', 'sova', 'liggunderlag'],
  ['pillow', 'sova', 'kudde'],
  ['tent', 'talt', 'talt'],
  ['shelter', 'talt', null],
  ['hammock', 'talt', 'hangmatta'],
  ['stove', 'kok', 'brannare'],
  ['fuel', 'kok', 'bransle'],
  ['pot', 'kok', 'kastrull'],
  ['spoon', 'kok', 'bestick'],
  ['water filter', 'vatten', 'filter'],
  ['bottle', 'vatten', 'flaska'],
  ['rain jacket', 'klader', 'regnklader'],
  ['jacket', 'klader', null],
  ['pants', 'klader', 'byxor'],
  ['socks', 'klader', 'strumpor'],
  ['gloves', 'klader', 'handskar'],
  ['shoes', 'skor', null],
  ['headlamp', 'prylar', 'pannlampa'],
  ['charger', 'prylar', 'laddning'],
  ['map', 'sakerhet', 'karta'],
  ['compass', 'sakerhet', 'karta'],
  ['knife', 'verktyg', 'kniv'],
  ['trekking poles', 'verktyg', 'stavar'],
  ['toothbrush', 'hygien', 'toalett'],
]

const litet = (t: string) => t.replace(/\s+/g, ' ').trim().toLowerCase()

/** Kategorin som en rubrik i listan betyder, eller null när ordet inte är en rubrik. */
function kategoriUrRubrik(text: string): KategoriNyckel | null {
  const t = litet(text).replace(/:$/, '')
  return KATEGORIER.find((k) => k.etikett.toLowerCase() === t)?.nyckel ?? (Object.hasOwn(KATEGORIORD, t) ? KATEGORIORD[t] : null)
}

/** Om raden är en rubrik över sina saker. Skor och Vatten ensamma på en rad är oftare saker, så de kräver ett kolon. */
function arRubrik(text: string): boolean {
  const t = litet(text)
  return kategoriUrRubrik(t) !== null && !['skor', 'vatten', 'water'].includes(t)
}

function kategoriUrSakord(namn: string): Kategorival | null {
  const t = ` ${litet(namn).replace(/[^\p{L}\d]+/gu, ' ')} `
  const hit = SAKORD.find(([ord]) => t.includes(` ${ord} `))
  return hit ? { kategori: hit[1], underkategori: (hit[2] ?? null) as Kategorival['underkategori'] } : null
}

/** Sorten ur namnet, annars kategorin som listan anger. */
function hittaKategori(namn: string, urListan: string): Kategorival | null {
  const urNamnet = gissaKategori(namn) ?? kategoriUrSakord(namn)
  if (urNamnet) return urNamnet
  const rubrik = kategoriUrRubrik(urListan)
  if (rubrik) return { kategori: rubrik, underkategori: null }
  return urListan ? (gissaKategori(urListan) ?? kategoriUrSakord(urListan)) : null
}

/** Delar upp en tabell i celler. En cell inom citattecken får innehålla avgränsaren och radbrytningar. */
export function delaTabell(text: string, avgransare: string): string[][] {
  const rader: string[][] = []
  let rad: string[] = []
  let cell = ''
  let citat = false
  const nyCell = () => {
    rad.push(cell.replace(/\s+/g, ' ').trim())
    cell = ''
  }
  const nyRad = () => {
    nyCell()
    if (rad.some(Boolean)) rader.push(rad)
    rad = []
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (citat) {
      if (c !== '"') cell += c
      else if (text[i + 1] === '"') {
        cell += '"'
        i++
      } else citat = false
    } else if (c === '"' && cell.trim() === '') {
      citat = true
      cell = ''
    } else if (c === avgransare) nyCell()
    else if (c === '\n') nyRad()
    else cell += c
  }
  nyRad()
  return rader
}

const GRAM_PER: Record<string, number> = { g: 1, gram: 1, grams: 1, kg: 1000, kilo: 1000, kilogram: 1000, oz: 28.349523125, ounce: 28.349523125, ounces: 28.349523125, lb: 453.59237, lbs: 453.59237, pound: 453.59237, pounds: 453.59237 }

/** Enheten i en rubrik som "Vikt/st (g)" eller "Vikt kg", eller null. */
function enhetIRubrik(rubrik: string): string | null {
  return litet(rubrik).split(/[^a-zåäö]+/).find((o) => Object.hasOwn(GRAM_PER, o)) ?? null
}

/**
 * Vikten i en cell, som text till viktfältet: hela gram, tom när den saknas, och cellen som den är när den inte går att
 * läsa, så att raden markeras. 0 betyder att vikten inte är ifylld, som andra packappar skriver det.
 */
export function lasVikt(cell: string, enhet: string | null): string {
  const t = litet(cell).replace(/^(ca|cirka|~|≈)\.?\s*/, '')
  if (!t || /^[-–]$/.test(t)) return ''
  const tal = /^(\d+(?: \d{3})*)(?:([.,])(\d+))?$/.exec(t)
  const medEnhet = /^([\d ]+(?:[.,]\d+)?)\s*(oz|lbs?|ounces?|pounds?)$/.exec(t)
  if (medEnhet) return lasVikt(medEnhet[1], medEnhet[2])
  if (tal && enhet) {
    // "1,700" i gram är 1 700, inte 1,7.
    const tusental = GRAM_PER[enhet] === 1 && tal[3]?.length === 3
    const n = tusental ? Number(tal[1].replaceAll(' ', '') + tal[3]) : Number(`${tal[1].replaceAll(' ', '')}.${tal[3] ?? 0}`)
    const g = Math.round(n * GRAM_PER[enhet])
    return n === 0 ? '' : String(g)
  }
  const svar = tolkaVikt(t)
  return svar.ok ? (svar.g ? String(svar.g) : '') : cell.trim()
}

/** Antalet i en cell: "2", "2,0" och "2 st". Tomt och 0 är en sak. Annat lämnas som det är, så att raden markeras. */
function lasAntal(cell: string): string {
  const m = /^(\d+)(?:[.,]0+)?\s*(?:st|x|×)?\.?$/i.exec(cell.trim())
  if (!m) return cell.trim() || '1'
  return Number(m[1]) === 0 ? '1' : String(Number(m[1]))
}

const arJa = (cell: string) => !['', '0', 'nej', 'no', 'false', 'falskt', '-', 'n'].includes(litet(cell))

function lasTyp(cell: string): Typ | null {
  const t = litet(cell)
  if (/kropp|worn/.test(t)) return 'kropp'
  if (/förbruk|consum/.test(t)) return 'forbrukas'
  return /ryggs|packning/.test(t) ? 'ryggsack' : null
}

const SUMMARAD = /^(totalt?|summa|total( weight)?|totalvikt|basvikt)\b/i

interface Raddata {
  namn: string
  antal: string
  vikt: string
  kategori: string
  notering: string
  typ: Typ | null
  barsAv: string
}

function hittaKolumner(celler: readonly string[]): Partial<Record<Kolumn, number>> | null {
  const k: Partial<Record<Kolumn, number>> = {}
  celler.forEach((cell, i) => {
    const t = litet(cell.replace(/\(.*?\)/g, ''))
    // Radens eller hela listans vikt är inte sakens.
    if (k.vikt === undefined && /^(vikt|weight|gram$)/.test(t)) k.vikt = i
    for (const [namn, ord] of Object.entries(RUBRIKER) as [Kolumn, readonly string[]][]) if (k[namn] === undefined && ord.includes(t)) k[namn] = i
  })
  return k.namn !== undefined && Object.keys(k).length > 1 ? k : null
}

/** Bland de första raderna, eftersom ett kalkylark ofta har en titel överst. */
function hittaRubrikrad(tabell: readonly string[][]): { rad: number; kolumner: Partial<Record<Kolumn, number>> } | null {
  for (let rad = 0; rad < Math.min(tabell.length, 10); rad++) {
    const kolumner = hittaKolumner(tabell[rad])
    if (kolumner) return { rad, kolumner }
  }
  return null
}

const TAL = /^\d+(?: \d{3})*(?:[.,]\d+)?$/

/** Kolumner med decimaler och bara små tal är i kilo när ingen enhet står: "1,7" och "0,02". */
function gissaEnhet(vikter: readonly string[]): string | null {
  const tal = vikter.filter((v) => TAL.test(v)).map((v) => Number(v.replaceAll(' ', '').replace(',', '.')))
  return tal.some((t) => !Number.isInteger(t)) && tal.every((t) => t < 30) ? 'kg' : null
}

function urTabell(tabell: readonly string[][]): Raddata[] {
  const rubrik = hittaRubrikrad(tabell)
  const rader = rubrik ? tabell.slice(rubrik.rad + 1) : tabell
  const kol = rubrik?.kolumner ?? gissaKolumner(rader)
  const cell = (r: readonly string[], k: Kolumn) => (kol[k] === undefined ? '' : (r[kol[k]] ?? ''))
  const rubrikenhet = (rubrik && kol.vikt !== undefined && enhetIRubrik(tabell[rubrik.rad][kol.vikt])) || gissaEnhet(rader.map((r) => cell(r, 'vikt')))
  let avsnitt = ''
  return rader.flatMap((r) => {
    const namn = cell(r, 'namn')
    if (!namn || SUMMARAD.test(namn)) return []
    // Kategorin som en egen rad ovanför sina saker.
    const ensam = !cell(r, 'antal') && !cell(r, 'vikt') && !cell(r, 'typ') && !cell(r, 'barsAv')
    if (ensam && (arRubrik(namn) || litet(namn) === litet(cell(r, 'kategori')))) {
      avsnitt = namn
      return []
    }
    const enhet = litet(cell(r, 'enhet'))
    const harTyp = kol.kropp !== undefined || kol.forbrukas !== undefined
    return [
      {
        namn,
        antal: lasAntal(cell(r, 'antal')),
        vikt: lasVikt(cell(r, 'vikt'), Object.hasOwn(GRAM_PER, enhet) ? enhet : rubrikenhet),
        kategori: cell(r, 'kategori') || avsnitt,
        notering: cell(r, 'notering'),
        typ: arJa(cell(r, 'kropp')) ? 'kropp' : arJa(cell(r, 'forbrukas')) ? 'forbrukas' : harTyp ? 'ryggsack' : lasTyp(cell(r, 'typ')),
        barsAv: cell(r, 'barsAv'),
      },
    ]
  })
}

/** Utan rubriker: namnet är första kolumnen med text, vikten kolumnen med de största talen och antalet en med små heltal. */
function gissaKolumner(rader: readonly string[][]): Partial<Record<Kolumn, number>> {
  const bredd = Math.max(0, ...rader.map((r) => r.length))
  const k: Partial<Record<Kolumn, number>> = {}
  const tal: { i: number; storst: number; medEnhet: boolean }[] = []
  for (let i = 0; i < bredd; i++) {
    const celler = rader.map((r) => r[i] ?? '').filter(Boolean)
    const siffror = celler.filter((c) => /^\d[\d ]*([.,]\d+)?\s*(kg|g|gram|st|x)?$/i.test(c))
    if (celler.length > 0 && siffror.length * 2 >= celler.length) tal.push({ i, storst: Math.max(...siffror.map((c) => parseFloat(c.replaceAll(' ', '').replace(',', '.')))), medEnhet: siffror.some((c) => /g|\d[.,]\d*[1-9]/i.test(c)) })
    else if (k.namn === undefined && celler.length > 0) k.namn = i
  }
  const vikt = [...tal].sort((a, b) => Number(b.medEnhet) - Number(a.medEnhet) || b.storst - a.storst)[0]
  if (vikt && (vikt.medEnhet || vikt.storst > 20)) k.vikt = vikt.i
  const antal = tal.find((t) => t.i !== k.vikt && t.storst <= 99)
  if (antal) k.antal = antal.i
  return k
}

/** Vanlig text: "Tält 1,7 kg", "2 x strumpor, 80 g" eller "- Kåsa". Ett tal utan enhet hör till namnet ("Exos 58"). */
function urText(text: string): Raddata[] {
  let avsnitt = ''
  return text.split('\n').flatMap((linje) => {
    let namn = linje.replace(/^\s*(?:[-*•–☐☑✓]|\[[ x]?\])\s*/i, '').replace(/\s+/g, ' ').trim()
    if (!namn || SUMMARAD.test(namn)) return []
    if (namn.endsWith(':') || arRubrik(namn)) {
      avsnitt = namn.replace(/:$/, '')
      return []
    }
    let vikt = ''
    const v = /^(.*?\S)[\s,:;=(–-]+((?:ca |~)?\d[\d ]*(?:[.,]\d+)?\s*(?:kg|kilo|gram|g|oz|lbs?))\)?\.?$/i.exec(namn)
    if (v) {
      vikt = lasVikt(v[2], null)
      namn = v[1].replace(/[\s,:;=(–-]+$/, '')
    }
    let antal = '1'
    const fore = /^(\d{1,2})\s*(?:st\.?|x|×)\s+(.+)$/i.exec(namn)
    const efter = /^(.+?)[\s,(]+(?:(\d{1,2})\s*(?:st\.?|x|×)|[x×]\s*(\d{1,2}))\)?$/i.exec(namn)
    if (fore) [antal, namn] = [lasAntal(fore[1]), fore[2]]
    else if (efter) [antal, namn] = [lasAntal(efter[2] ?? efter[3]), efter[1]]
    return [{ namn: namn.trim(), antal, vikt, kategori: avsnitt, notering: '', typ: null, barsAv: '' }]
  })
}

function lasRader(text: string): Raddata[] {
  if (text.includes('\t')) return urTabell(delaTabell(text, '\t'))
  // Med komma eller semikolon är det en tabell när rubrikerna känns igen. "Tält, 1700 g" är vanlig text.
  for (const avgransare of [';', ',']) {
    const tabell = delaTabell(text, avgransare)
    if (hittaRubrikrad(tabell)) return urTabell(tabell)
  }
  const linjer = text.split('\n').filter((l) => l.trim())
  if (linjer.filter((l) => l.includes(';')).length * 2 > linjer.length) return urTabell(delaTabell(text, ';'))
  return urText(text)
}

/**
 * Listan som rader att kontrollera. mittNamn är ens namn i appen: har listan en kolumn med vem som bär, och står man själv
 * i den, är det de andra bär inte valt från början.
 */
export function lasLista(text: string, forrad: readonly { namn: string }[], mittNamn: string): { rader: Importrad[]; forMange: boolean } {
  const data = lasRader(text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' '))
  const finns = new Set(forrad.map((s) => litet(s.namn)))
  const jag = litet(mittNamn).split(' ')[0]
  const bar = (r: Raddata) => litet(r.barsAv).split(/[^\p{L}-]+/u)
  const jagStarMed = jag !== '' && data.some((r) => bar(r).includes(jag))
  const rader = data.slice(0, MAX_RADER).map((r, i): Importrad => {
    const k = hittaKategori(r.namn, r.kategori)
    const under = k && underkategoriFor(k.kategori, k.underkategori) ? k.underkategori : null
    const namnbyte = r.namn.charAt(0).toUpperCase() + r.namn.slice(1)
    return {
      id: String(i),
      falt: {
        namn: namnbyte,
        kategori: k?.kategori ?? '',
        underkategori: under ?? '',
        typ: r.typ ?? forvaldTyp(k?.kategori ?? '', under),
        antal: r.antal,
        vikt: r.vikt,
        notering: r.notering.slice(0, MAX_NOTERING),
      },
      typUrListan: r.typ,
      finnsRedan: finns.has(litet(r.namn)),
      barsAv: jagStarMed && r.barsAv && !bar(r).includes(jag) && !bar(r).includes('alla') ? r.barsAv : null,
      val: null,
      produkt: null,
      nejTack: false,
    }
  })
  return { rader, forMange: data.length > MAX_RADER }
}

/** Raden efter ett byte av kategori eller sort. Säger listan var saken bärs gäller det fortfarande. */
export function medNyKategori(rad: Importrad, kategori: string, underkategori = ''): Importrad {
  const falt = kategori === rad.falt.kategori ? medUnderkategori(rad.falt, underkategori) : medKategori(rad.falt, kategori)
  return { ...rad, falt: { ...falt, typ: rad.typUrListan ?? falt.typ } }
}

/**
 * Raden med märket och modellen ur katalogen. Vikten i listan gäller före katalogens, eftersom man har vägt saken själv,
 * och antalet, anteckningen och var saken bärs följer med.
 */
export function medProdukt(rad: Importrad, p: Produkt, storlek: string | null): Importrad {
  const fore = rad.produkt?.fore ?? rad.falt
  const ny = faltFran(undefined, forvalFranProdukt(p))
  const egenVikt = tolkaVikt(fore.vikt)
  return {
    ...rad,
    falt: { ...ny, antal: rad.falt.antal, notering: fore.notering, typ: rad.typUrListan ?? ny.typ, vikt: egenVikt.ok && egenVikt.g !== null ? fore.vikt : ny.vikt },
    produkt: { id: p.id, version: p.version, storlek, fore },
  }
}

/** Raden som den stod i listan, utan produkten. */
export function utanProdukt(rad: Importrad): Importrad {
  return rad.produkt ? { ...rad, falt: { ...rad.produkt.fore, antal: rad.falt.antal }, produkt: null } : rad
}

/** Det som måste rättas innan saken går att lägga till, eller null. */
export function radfel(rad: Importrad): string | null {
  const svar = tolkaSak(rad.falt)
  return svar.ok ? null : svar.fel
}

/** Ska saken med? Från början allt utom det som redan finns i förrådet och det någon annan bär. */
export function arVald(rad: Importrad): boolean {
  return rad.val ?? (!rad.finnsRedan && rad.barsAv === null)
}

export type NySak = SakVarden & { produkt_id: string | null; storlek: string | null }

/** De valda sakerna som går att spara, och hur många valda som måste rättas först. */
export function attLaggaTill(rader: readonly Importrad[]): { saker: NySak[]; attRatta: number } {
  const svar = rader.filter(arVald).map((r) => ({ r, s: tolkaSak(r.falt) }))
  return {
    saker: svar.flatMap(({ r, s }) => (s.ok ? [{ ...s.varden, produkt_id: r.produkt?.id ?? null, storlek: r.produkt?.storlek ?? null }] : [])),
    attRatta: svar.filter(({ s }) => !s.ok).length,
  }
}

/** Texten i en fil: UTF-8, UTF-16 som Excel ibland sparar, annars Windows-kodningen som svenska Excel använder för CSV. */
export function lasFiltext(byte: Uint8Array): { ok: true; text: string } | { ok: false; fel: string } {
  // En Excelfil är ett zip-arkiv och börjar med PK, och den äldre .xls med D0 CF.
  if ((byte[0] === 0x50 && byte[1] === 0x4b) || (byte[0] === 0xd0 && byte[1] === 0xcf))
    return { ok: false, fel: 'Excelfiler går inte att läsa. Kopiera raderna i Excel och klistra in dem här, eller spara filen som CSV.' }
  if (byte[0] === 0xff && byte[1] === 0xfe) return { ok: true, text: new TextDecoder('utf-16le').decode(byte) }
  try {
    return { ok: true, text: new TextDecoder('utf-8', { fatal: true }).decode(byte) }
  } catch {
    return { ok: true, text: new TextDecoder('windows-1252').decode(byte) }
  }
}
