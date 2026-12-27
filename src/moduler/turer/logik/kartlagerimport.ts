// Gör om det som scripts/osm/ läser ur OpenStreetMap till filerna i public/osm: en ruta per 1° × 0,5° och listan
// över lederna som går att söka på. Används bara av scripts/kartlager.mjs och testerna, aldrig i webbläsaren.
import { avstandKm, linjeKm, type Punkt } from '@/moduler/turer/logik/karta'
import { delarAvLed, packaLinje, rutnyckel, type Filplats, type Lagerfil, type Ledpost, type Platsfakta, type Platssort } from '@/moduler/turer/logik/kartlager'

export interface Osmled {
  /** huvudled är namnet på leden som etappen hör till, när den finns. huvudleder är alla, när flera leder delar etappen. */
  properties: { id: number; namn: string | null; huvudled?: string | null; huvudleder?: string[]; network: string; land?: string[] }
  geometry: { coordinates: Punkt[][] }
}

export interface Osmplats {
  properties: Record<string, unknown> & { typ: string; namn?: string | null }
  geometry: { coordinates: Punkt }
}

const SORT: Record<string, Platssort> = {
  stuga: 'stuga',
  obemannad_stuga: 'obemannad',
  skydd_basic_hut: 'hydda',
  skydd_lean_to: 'vindskydd',
  skydd_weather_shelter: 'vaderskydd',
  talplats: 'talt',
  vatten: 'vatten',
  eldplats: 'eld',
  rastplats: 'rast',
  topp: 'topp',
  utsikt: 'utsikt',
  vadstalle: 'vad',
  toalett: 'toalett',
}

/** De här ligger ofta vid vägar och i städer, så bara de nära en led kommer med. */
export const BARA_VID_LED: ReadonlySet<Platssort> = new Set(['eld', 'rast', 'utsikt', 'vad', 'toalett'])
export const NARA_LED_KM = 1

interface Stracka {
  leder: number[]
  linje: Punkt[]
}

const nyckel = (p: Punkt) => `${p[0]},${p[1]}`

/** Varje väg en gång, med alla leder som går där. Samma väg ingår ofta i både leden och etappen. */
export function unikaStrackor(leder: readonly Osmled[]): Stracka[] {
  const sedda = new Map<string, Stracka>()
  leder.forEach((led, i) => {
    for (const linje of led.geometry.coordinates) {
      if (linje.length < 2) continue
      const text = linje.map(nyckel).join(' ')
      const s = sedda.get(text)
      if (!s) sedda.set(text, { leder: [i], linje })
      else if (!s.leder.includes(i)) s.leder.push(i)
    }
  })
  return [...sedda.values()]
}

/** Lägger ihop vägar som hör till samma leder och möts i ändarna. Då blir linjerna längre och filerna mindre. */
export function kedja(strackor: readonly Stracka[]): Stracka[] {
  const grupper = new Map<string, Stracka[]>()
  for (const s of strackor) {
    const g = s.leder.join(',')
    grupper.set(g, [...(grupper.get(g) ?? []), s])
  }
  const ut: Stracka[] = []
  for (const grupp of grupper.values()) {
    const vidAnde = new Map<string, Set<Stracka>>()
    for (const s of grupp) {
      for (const p of [s.linje[0], s.linje[s.linje.length - 1]]) {
        const k = nyckel(p)
        vidAnde.set(k, (vidAnde.get(k) ?? new Set()).add(s))
      }
    }
    const kvar = new Set(grupp)
    for (const start of grupp) {
      if (!kvar.delete(start)) continue
      let linje = [...start.linje]
      for (let varv = 0; varv < 2; varv++) {
        for (;;) {
          const slut = nyckel(linje[linje.length - 1])
          const nasta = [...(vidAnde.get(slut) ?? [])].find((s) => kvar.has(s))
          if (!nasta) break
          kvar.delete(nasta)
          const fram = nyckel(nasta.linje[0]) === slut ? nasta.linje : [...nasta.linje].reverse()
          linje = linje.concat(fram.slice(1))
        }
        linje.reverse()
      }
      ut.push({ leder: start.leder, linje })
    }
  }
  return ut
}

/** Avståndet från p till sträckan a–b i grader latitud. kvot gör om longitud till samma mått. */
function avstandTillStracka(p: Punkt, a: Punkt, b: Punkt, kvot: number): number {
  const [px, py] = [(p[0] - a[0]) * kvot, p[1] - a[1]]
  const [dx, dy] = [(b[0] - a[0]) * kvot, b[1] - a[1]]
  const langd = dx * dx + dy * dy
  const t = langd === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / langd))
  return Math.hypot(px - t * dx, py - t * dy)
}

/** Delar en linje där den går in i en ny ruta. Delarna möts i samma punkt, så att linjen aldrig får en lucka. */
export function delaIRutor(linje: readonly Punkt[]): { ruta: string; linje: Punkt[] }[] {
  const ut: { ruta: string; linje: Punkt[] }[] = []
  for (let i = 1; i < linje.length; i++) {
    const [a, b] = [linje[i - 1], linje[i]]
    const ruta = rutnyckel([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])
    const senast = ut.at(-1)
    if (senast?.ruta === ruta) senast.linje.push(b)
    else ut.push({ ruta, linje: [a, b] })
  }
  return ut
}

const CELL_LAT = 0.01
const KM_PER_GRAD = 111.2

/** Säger om en punkt ligger inom NARA_LED_KM från någon led. */
export function naraLed(strackor: readonly Stracka[]): (p: Punkt) => boolean {
  // Lederna läggs i ett rutnät på ungefär 1 × 1 km, så att varje plats bara jämförs med lederna intill.
  const cell = (lng: number, lat: number) => {
    const y = Math.floor(lat / CELL_LAT)
    return [Math.floor((lng * Math.cos((y * CELL_LAT * Math.PI) / 180)) / CELL_LAT), y] as const
  }
  const nat = new Map<string, [Punkt, Punkt][]>()
  for (const { linje } of strackor) {
    for (let i = 1; i < linje.length; i++) {
      const [a, b] = [linje[i - 1], linje[i]]
      const steg = Math.max(1, Math.ceil(avstandKm(a, b) / 0.5))
      const sedda = new Set<string>()
      for (let s = 0; s <= steg; s++) {
        const [x, y] = cell(a[0] + ((b[0] - a[0]) * s) / steg, a[1] + ((b[1] - a[1]) * s) / steg)
        const k = `${x}_${y}`
        if (sedda.has(k)) continue
        sedda.add(k)
        const lista = nat.get(k)
        if (lista) lista.push([a, b])
        else nat.set(k, [[a, b]])
      }
    }
  }
  return (p) => {
    const kvot = Math.cos((p[1] * Math.PI) / 180)
    const mittY = Math.floor(p[1] / CELL_LAT)
    for (let dy = -1; dy <= 1; dy++) {
      const x = Math.floor((p[0] * Math.cos(((mittY + dy) * CELL_LAT * Math.PI) / 180)) / CELL_LAT)
      for (let dx = -2; dx <= 2; dx++) {
        for (const [a, b] of nat.get(`${x + dx}_${mittY + dy}`) ?? []) {
          if (avstandTillStracka(p, a, b, kvot) * KM_PER_GRAD <= NARA_LED_KM) return true
        }
      }
    }
    return false
  }
}

const text = (v: unknown, max = 80): string | undefined => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined)

/** Platsen som den skrivs i filen, eller null när den inte ska med. */
export function tillFilplats(f: Osmplats, arNaraLed: (p: Punkt) => boolean): Filplats | null {
  const e = f.properties
  const sort = SORT[e.typ]
  if (!sort) return null
  const namn = text(e.namn)
  const p = f.geometry.coordinates
  // En topp utan namn säger inget som kartbilden inte redan visar, och vatten som är märkt som ej drickbart lockar fel.
  if ((sort === 'topp' && !namn) || (sort === 'vatten' && e.drickbart === 'no')) return null
  if (BARA_VID_LED.has(sort) && !arNaraLed(p)) return null
  const hojd = text(e.hojd)?.match(/^(\d{1,4})(?:[.,]\d+)?(?:\s*m)?$/)?.[1]
  const fakta: Platsfakta = {
    agare: text(e.agare),
    baddar: text(e.baddar)?.match(/^\d{1,3}$/)?.[0],
    hemsida: text(e.hemsida, 300),
    hojd: sort === 'topp' ? hojd : undefined,
    avgift: e.avgift === 'yes' ? 'ja' : e.avgift === 'no' ? 'nej' : undefined,
  }
  const harFakta = Object.values(fakta).some((v) => v !== undefined)
  const [lng, lat] = [Math.round(p[0] * 1e5), Math.round(p[1] * 1e5)]
  if (harFakta) return [sort, lng, lat, namn ?? '', JSON.parse(JSON.stringify(fakta)) as Platsfakta]
  return namn ? [sort, lng, lat, namn] : [sort, lng, lat]
}

/** Europalederna E1 och E6, Nordsjöleden och sträckorna som bara binder ihop dem. */
const EUROPALED = /^(europ(ean|aled|aväg)|euroopan)\b|^E\d+\b|^connector\b|^north sea trail|^nordsjöleden|^nordsøstien/i

/**
 * Om leden går att vandra som en egen led. Europalederna gör det inte: de går genom hela landet längs andra leder och
 * vägar, så att allt ser ut som en enda led. Lederna de följer, som Kungsleden och Bohusleden, finns med som sig själva.
 */
export function arEgenLed(led: Osmled): boolean {
  const namn = led.properties.namn ?? ''
  return !EUROPALED.test(namn) && !namn.includes('(vanished)')
}

/** Namn i OpenStreetMap som vandrare skriver på ett annat sätt. */
const KANDA_SOM: Record<string, string> = {
  Nordkalottruta: 'Nordkalottleden',
  'Jämtland Triangle': 'Jämtlandstriangeln',
}

/** Namnet före etappen: "Bohusleden - Etapp 12 Vassbovik" ger Bohusleden, och "Etapp 6: Jällabjär" ger inget. */
function foreEtappen(namn: string): string | null {
  const m = namn.match(/^(.*?)[\s,:–-]*\b(?:dagsetapp|etapp(?:en)?|section|stage|slinga|del)\b/i)
  if (!m) return null
  // En förkortning som SAT eller LLC säger inget. Då är huvudledens namn bättre.
  return m[1].length > 4 || /[a-zåäö]/.test(m[1]) ? m[1] : null
}

const stada = (namn: string) =>
  namn
    .replace(/\s*\((?:summer|sommar)\)|\s+sommar$|\s*[-,]\s*hela leden.*$/i, '')
    .trim()

const kantNamn = (led: string) => KANDA_SOM[stada(led)] ?? stada(led)

/**
 * Vilken led en relation i OpenStreetMap hör till, och etappens eget namn. Heter etappen som sin led räknas den dit,
 * även när OpenStreetMap har lagt den i en annan: S:t Olavsleden ligger i Pilegrimsleden.
 */
export function ledOchEtapp(p: Osmled['properties']): { led: string; etapp: string } | null {
  const namn = text(p.namn, 120)
  const huvud = p.huvudled && !EUROPALED.test(p.huvudled) ? text(p.huvudled, 120) : undefined
  const fore = namn ? foreEtappen(namn) : null
  const led = fore && !huvud?.toLowerCase().startsWith(fore.toLowerCase()) ? fore : (huvud ?? namn)
  if (!led) return null
  return { led: kantNamn(led), etapp: namn && namn !== led ? namn : '' }
}

/**
 * Alla leder en etapp hör till, den egna först. Leder delar ofta etapper: Padjelantaleden går på Nordkalottledens
 * mellan Låddejåkkå och Stáloluokta, och utan dem får den en lucka på mitten.
 */
export function ledernaForEtapp(p: Osmled['properties']): { led: string; etapp: string }[] {
  const egen = ledOchEtapp(p)
  if (!egen) return []
  const alla = p.huvudleder ?? []
  const andra = alla.length > 1 ? alla.filter((n) => !EUROPALED.test(n)).map((n) => kantNamn(text(n, 120) ?? '')) : []
  return [egen, ...[...new Set(andra)].filter((led) => led && led !== egen.led).map((led) => ({ led, etapp: '' }))]
}

const ORDNING = ['nwn', 'rwn', 'iwn']

/** Lederna som går längs en sträcka: nationella först, sedan regionala och sist internationella. Varje led en gång. */
export function lederna(leder: readonly Osmled[]): { led: string; etapp: string }[] {
  const ut = new Map<string, { led: string; etapp: string }>()
  for (const l of leder.toSorted((a, b) => ORDNING.indexOf(a.properties.network) - ORDNING.indexOf(b.properties.network))) {
    // Hela leden och etappen ligger ofta på samma väg. Då är det etappen som säger mest.
    for (const le of ledernaForEtapp(l.properties)) if (!ut.get(le.led)?.etapp) ut.set(le.led, le)
  }
  return [...ut.values()]
}

/** Samlar sträckorna till en fil: lederna som används, och en rad per grupp av leder. */
function tillFil(strackor: readonly Stracka[], leder: readonly Osmled[], platser: Filplats[]): Lagerfil {
  const nummer = new Map<string, number>()
  const namn: Lagerfil['leder'] = []
  const rader = new Map<string, [number[], number[][]]>()
  for (const s of strackor) {
    const index = lederna(s.leder.map((i) => leder[i])).map(({ led, etapp }) => {
      const k = JSON.stringify([led, etapp])
      if (!nummer.has(k)) nummer.set(k, namn.push([led, etapp]) - 1)
      return nummer.get(k)!
    })
    const k = index.join(',')
    const rad = rader.get(k)
    if (rad) rad[1].push(packaLinje(s.linje))
    else rader.set(k, [index, [packaLinje(s.linje)]])
  }
  return { leder: namn, linjer: [...rader.values()], platser }
}

/** En sträcka mellan två platser, som "Finse – Geiterygghytta", är ingen led man söker på om den inte hör till en. */
const BARA_STRACKA = / [–-] /

/** Lederna som går att söka på, de längsta först. */
function ledlista(rutor: ReadonlyMap<string, Lagerfil>, leder: readonly Osmled[]): Ledpost[] {
  const land = new Map<string, Set<'SE' | 'NO'>>()
  for (const l of leder) {
    for (const { led } of ledernaForEtapp(l.properties)) land.set(led, new Set([...(land.get(led) ?? []), ...(l.properties.land ?? []).filter((x) => x === 'SE' || x === 'NO')]))
  }
  const poster = new Map<string, { ram: Ledpost['ram']; rutor: string[]; km: number }>()
  for (const [ruta, fil] of rutor) {
    for (const [led] of new Map(fil.leder)) {
      if (led.length < 3 || BARA_STRACKA.test(led)) continue
      const p = poster.get(led) ?? { ram: [Infinity, Infinity, -Infinity, -Infinity], rutor: [], km: 0 }
      p.rutor.push(ruta)
      for (const del of delarAvLed(fil, led)) {
        p.km += linjeKm(del)
        for (const [x, y] of del) p.ram = [Math.min(p.ram[0], x), Math.min(p.ram[1], y), Math.max(p.ram[2], x), Math.max(p.ram[3], y)]
      }
      poster.set(led, p)
    }
  }
  return [...poster]
    .toSorted(([, a], [, b]) => b.km - a.km)
    .map(([namn, { ram, rutor: r }]) => ({ namn, land: (['SE', 'NO'] as const).filter((x) => land.get(namn)?.has(x)), ram, rutor: r }))
}

/** Rutorna med alla leder och platser, och listan över lederna som går att söka på. */
export function byggKartlager(allaLeder: readonly Osmled[], platser: readonly Osmplats[]): { leder: Ledpost[]; rutor: Map<string, Lagerfil> } {
  const leder = allaLeder.filter(arEgenLed)
  const strackor = kedja(unikaStrackor(leder))
  const arNaraLed = naraLed(strackor)

  const perRuta = new Map<string, { strackor: Stracka[]; platser: Filplats[] }>()
  const ruta = (k: string) => {
    const r = perRuta.get(k) ?? { strackor: [], platser: [] }
    perRuta.set(k, r)
    return r
  }
  for (const s of strackor) for (const del of delaIRutor(s.linje)) ruta(del.ruta).strackor.push({ leder: s.leder, linje: del.linje })
  for (const f of platser) {
    const p = tillFilplats(f, arNaraLed)
    if (p) ruta(rutnyckel(f.geometry.coordinates)).platser.push(p)
  }
  const rutor = new Map([...perRuta].sort(([a], [b]) => a.localeCompare(b)).map(([k, r]) => [k, tillFil(r.strackor, leder, r.platser)] as const))
  return { leder: ledlista(rutor, leder), rutor }
}
