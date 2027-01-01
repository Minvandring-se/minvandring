// Vägen längs en led: lederna i kartlagret är lösa bitar i rutor, och här läggs de ihop till en väg från ena änden
// till den andra, med stugorna och tältplatserna efter hur långt de ligger längs vägen. Allt räknas i webbläsaren ur
// filerna i public/osm. Linjen sparas aldrig i turen (se Licensen i docs/kartlager.md). Rena funktioner utan nät.
import { avstandKm, kmLangs, type Punkt } from '@/moduler/turer/logik/karta'
import { delarAvLed, kartplatser, type Kartplats, type Lagerfil, type Platssort } from '@/moduler/turer/logik/kartlager'

/** Ändar som ligger så här nära varandra räknas som samma ställe. Kartan har små glapp vid vägar, broar och stugor. */
const MAX_LAGNING_KM = 0.5
/** Så långt från leden får en plats ligga. */
export const MAX_FRAN_LEDEN_KM = 0.8
/** Så långa glapp kan en led ha, till exempel en sjö eller en väg där man åker buss. */
const MAX_GLAPP_KM = 40
/** Är vägen kortare än så här stor del av hela leden är den en runda eller har många grenar. */
const MIN_ANDEL = 0.8
/** En lös bit som är kortare än så här hör inte till vägen. */
const MIN_BIT_KM = 1.5

export interface Glapp {
  /** Var längs vägen, i km. Glappets egen längd räknas inte in i vägen. */
  km: number
  /** Fågelvägen över glappet. */
  langd: number
}

export interface Ledplats {
  sort: Platssort
  namn: string | null
  /** Hur långt längs vägen platsen ligger. */
  km: number
  /** Hur långt från leden. */
  avstand: number
}

export interface Ledvag {
  linje: Punkt[]
  /** Km från början till varje punkt i linjen. Över ett glapp är det samma km på båda sidor. */
  km: number[]
  langd: number
  glapp: Glapp[]
  /** I ordning längs vägen. */
  platser: Ledplats[]
  /** Leden går i en runda som är så här lång. Då ligger två varv efter varandra i linjen, så att man kan börja var som helst. */
  varv?: number
}

type Graf = Map<string, { punkt: Punkt; till: Map<string, number> }>

const nyckel = (p: Punkt) => `${Math.round(p[0] * 1e5)},${Math.round(p[1] * 1e5)}`

function koppla(graf: Graf, a: Punkt, b: Punkt) {
  const ka = nyckel(a)
  const kb = nyckel(b)
  if (ka === kb) return
  const km = avstandKm(a, b)
  for (const [k, p] of [[ka, a], [kb, b]] as const) if (!graf.has(k)) graf.set(k, { punkt: p, till: new Map() })
  graf.get(ka)!.till.set(kb, km)
  graf.get(kb)!.till.set(ka, km)
}

/** De sammanhängande bitarna av leden, var och en som sina punkters nycklar. */
function bitar(graf: Graf): string[][] {
  const sedda = new Set<string>()
  const ut: string[][] = []
  for (const start of graf.keys()) {
    if (sedda.has(start)) continue
    sedda.add(start)
    const bit = [start]
    for (let i = 0; i < bit.length; i++) {
      for (const g of graf.get(bit[i])!.till.keys()) {
        if (sedda.has(g)) continue
        sedda.add(g)
        bit.push(g)
      }
    }
    ut.push(bit)
  }
  return ut
}

/** Lagar små glapp mellan ändar i olika bitar. */
function laga(graf: Graf) {
  const bit = new Map(bitar(graf).flatMap((b, i) => b.map((k) => [k, i] as const)))
  const andar = [...graf].filter(([, n]) => n.till.size === 1)
  for (let i = 0; i < andar.length; i++) {
    for (let j = i + 1; j < andar.length; j++) {
      const [ka, a] = andar[i]
      const [kb, b] = andar[j]
      if (bit.get(ka) === bit.get(kb) || Math.abs(a.punkt[1] - b.punkt[1]) > 0.01) continue
      if (avstandKm(a.punkt, b.punkt) <= MAX_LAGNING_KM) koppla(graf, a.punkt, b.punkt)
    }
  }
}

/** Kortaste vägen från en punkt till alla andra inom max km (Dijkstra med en binär hög). */
export function vagarFran(grannar: (k: string) => Iterable<[string, number]>, start: string, max = Infinity) {
  const km = new Map([[start, 0]])
  const fore = new Map<string, string>()
  const hog: [number, string][] = [[0, start]]
  while (hog.length > 0) {
    const [d, k] = hog[0]
    const sist = hog.pop()!
    if (hog.length > 0) {
      let i = 0
      for (;;) {
        let barn = 2 * i + 1
        if (barn >= hog.length) break
        if (barn + 1 < hog.length && hog[barn + 1][0] < hog[barn][0]) barn++
        if (hog[barn][0] >= sist[0]) break
        hog[i] = hog[barn]
        i = barn
      }
      hog[i] = sist
    }
    if (d > km.get(k)!) continue
    for (const [g, w] of grannar(k)) {
      const ny = d + w
      if (ny > max || ny >= (km.get(g) ?? Infinity)) continue
      km.set(g, ny)
      fore.set(g, k)
      let i = hog.length
      hog.push([ny, g])
      while (i > 0) {
        const upp = (i - 1) >> 1
        if (hog[upp][0] <= ny) break
        hog[i] = hog[upp]
        i = upp
      }
      hog[i] = [ny, g]
    }
  }
  let langst = start
  for (const [k, d] of km) if (d > km.get(langst)!) langst = k
  return { km, fore, langst }
}

/** Bitens längsta väg: från den ena änden till den andra utan omvägar och återvändsgränder. */
function langstaVag(graf: Graf, bit: readonly string[]): Punkt[] {
  const grannar = (k: string) => graf.get(k)!.till
  const forsta = vagarFran(grannar, bit[0]).langst
  const { fore, langst } = vagarFran(grannar, forsta)
  const vag = [langst]
  while (vag[vag.length - 1] !== forsta) vag.push(fore.get(vag[vag.length - 1])!)
  return vag.map((k) => graf.get(k)!.punkt)
}

/** Så stor del av leden måste rundan vara, och så lång, för att den ska gå att dela på dagar. */
const MIN_RUNDA = 0.7
/** En lokal led (public/osm/slingor) har ofta genvägar och ett spår till parkeringen, och går ändå att gå runt. */
const MIN_RUNDA_LOKAL = 0.5
/** Så börjar namnet på filen för en lokal led, som har en egen fil i stället för att ligga i kartans rutor. */
export const LOKAL = 'slingor/'
/** Filen för en ruta eller en lokal led, under public/osm. */
export const rutfil = (ruta: string) => (ruta.startsWith(LOKAL) ? `${ruta}.json` : `rutor/${ruta}.json`)
const MIN_RUNDA_KM = 4
const MIN_RUNDA_LOKAL_KM = 3.5
/** I en lokal led som är ännu kortare räcker den här delen av leden, både till en runda och till en bit. */
const MIN_RUNDA_KORT = 0.8
const MIN_BIT_KORT = 0.4

/** Så långt får ett stickspår vara för att räknas in i rundan, och så nära dess slut ska platsen ligga, i km. */
const MAX_STICK_KM = 5
const VID_STICK_KM = 0.4

/**
 * Den längsta rundan i en bit, medurs från sin nordligaste punkt, eller null. Ett stickspår räknas in, fram och
 * tillbaka, när det leder till en stuga. Så är det på Jämtlandstriangeln, där både Storulvån och Sylarna ligger vid
 * sidan av rundan.
 */
function langstaRunda(graf: Graf, bit: readonly string[], stugor: readonly Punkt[]): Punkt[] | null {
  // Först bort med allt som slutar i en återvändsgränd.
  const kvar = new Map(bit.map((k) => [k, graf.get(k)!.till.size]))
  const losa = bit.filter((k) => kvar.get(k) === 1)
  while (losa.length > 0) {
    const k = losa.pop()!
    kvar.delete(k)
    for (const g of graf.get(k)!.till.keys()) {
      if (!kvar.has(g)) continue
      kvar.set(g, kvar.get(g)! - 1)
      if (kvar.get(g) === 1) losa.push(g)
    }
  }
  const karna = [...kvar.keys()]
  if (karna.length < 3) return null
  let bast: { km: number; vag: string[] } = { km: 0, vag: [] }
  for (let n = 0; n < 6; n++) {
    const start = karna[Math.floor((n * karna.length) / 6)]
    const { km, fore } = vagarFran((k) => [...graf.get(k)!.till].filter(([g]) => kvar.has(g)), start)
    // Vilken väg ut från starten varje punkt nås genom. Två punkter med olika väg som sitter ihop sluter en runda.
    const gren = new Map<string, string>()
    for (const k of [...km.keys()].sort((a, b) => km.get(a)! - km.get(b)!)) if (k !== start) gren.set(k, fore.get(k) === start ? k : gren.get(fore.get(k)!)!)
    let par: [string, string] | null = null
    for (const u of gren.keys())
      for (const [v, w] of graf.get(u)!.till) {
        if (!gren.has(v) || gren.get(u) === gren.get(v)) continue
        const langd = km.get(u)! + km.get(v)! + w
        if (langd > bast.km) [bast, par] = [{ km: langd, vag: [] }, [u, v]]
      }
    if (!par) continue
    const till = (k: string) => {
      const vag = [k]
      while (vag[0] !== start) vag.unshift(fore.get(vag[0])!)
      return vag
    }
    bast.vag = [...till(par[0]), ...till(par[1]).reverse().slice(0, -1)]
  }
  if (bast.vag.length < 3) return null
  const stickspar = (fran: string): string[] => {
    const { km, fore } = vagarFran((k) => [...graf.get(k)!.till].filter(([g]) => !kvar.has(g)), fran)
    let slut: string | null = null
    for (const [k, langd] of km) {
      if (k === fran || langd > MAX_STICK_KM || graf.get(k)!.till.size !== 1 || (slut && langd < km.get(slut)!)) continue
      if (stugor.some((s) => avstandKm(s, graf.get(k)!.punkt) <= VID_STICK_KM)) slut = k
    }
    if (!slut) return []
    const vag = [slut]
    while (vag[0] !== fran) vag.unshift(fore.get(vag[0])!)
    return [...vag.slice(1), ...vag.slice(0, -1).reverse()]
  }
  let runda = bast.vag.flatMap((k) => [k, ...stickspar(k)]).map((k) => graf.get(k)!.punkt)
  const yta = runda.reduce((s, [x, y], i) => {
    const [x2, y2] = runda[(i + 1) % runda.length]
    return s + x * y2 - x2 * y
  }, 0)
  if (yta > 0) runda = runda.reverse()
  const norr = runda.reduce((b, p, i) => (p[1] > runda[b][1] ? i : b), 0)
  runda = [...runda.slice(norr), ...runda.slice(0, norr)]
  return [...runda, runda[0]]
}

const langdAv = (l: readonly Punkt[]) => l.reduce((s, p, i) => (i ? s + avstandKm(l[i - 1], p) : 0), 0)

/** Lägger bitarna efter varandra: börjar med den längsta och tar hela tiden den bit som ligger närmast en ände. */
function kedja(vagar: Punkt[][]): Punkt[][] {
  const kvar = [...vagar].sort((a, b) => langdAv(b) - langdAv(a))
  const ut = kvar.splice(0, 1)
  while (kvar.length > 0) {
    const borjan = ut[0][0]
    const slut = ut[ut.length - 1].at(-1)!
    let bast = { d: Infinity, i: 0, forst: false, vand: false }
    kvar.forEach((v, i) => {
      const a = v[0]
      const b = v[v.length - 1]
      for (const [d, forst, vand] of [
        [avstandKm(slut, a), false, false],
        [avstandKm(slut, b), false, true],
        [avstandKm(borjan, b), true, false],
        [avstandKm(borjan, a), true, true],
      ] as const)
        if (d < bast.d) bast = { d, i, forst, vand }
    })
    if (bast.d > MAX_GLAPP_KM) break
    const [v] = kvar.splice(bast.i, 1)
    const ratt = bast.vand ? v.toReversed() : v
    if (bast.forst) ut.unshift(ratt)
    else ut.push(ratt)
  }
  return ut
}

/** Platserna inom räckhåll för vägen, med hur långt längs den de ligger. */
function platserLangs(linje: readonly Punkt[], km: readonly number[], platser: readonly Kartplats[]): Ledplats[] {
  // Punkterna i ett rutnät på ungefär en kilometer, så att varje plats bara jämförs med dem i närheten.
  const LAT = 0.01
  const LNG = 0.02
  const nat = new Map<string, number[]>()
  linje.forEach((p, i) => {
    const k = `${Math.floor(p[0] / LNG)}/${Math.floor(p[1] / LAT)}`
    const lista = nat.get(k)
    if (lista) lista.push(i)
    else nat.set(k, [i])
  })
  return platser
    .flatMap((p) => {
      const x = Math.floor(p.punkt[0] / LNG)
      const y = Math.floor(p.punkt[1] / LAT)
      let bast = Infinity
      let vid = 0
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (const i of nat.get(`${x + dx}/${y + dy}`) ?? []) {
            const d = avstandKm(p.punkt, linje[i])
            if (d < bast) [bast, vid] = [d, i]
          }
      return bast <= MAX_FRAN_LEDEN_KM ? [{ sort: p.sort, namn: p.namn, km: km[vid], avstand: bast }] : []
    })
    .sort((a, b) => a.km - b.km)
}

/**
 * Leden som en väg från ena änden till den andra, eller två varv när den går i en runda. null när den har många grenar
 * eller saknas i filerna. Vägen börjar i norr eller i väster, beroende på hur leden går.
 */
export function ledvag(filer: readonly { ruta: string; fil: Lagerfil }[], led: string): Ledvag | null {
  const graf: Graf = new Map()
  for (const { fil } of filer) for (const del of delarAvLed(fil, led)) for (let i = 1; i < del.length; i++) koppla(graf, del[i - 1], del[i])
  if (graf.size === 0) return null
  laga(graf)
  let hela = 0
  for (const n of graf.values()) for (const w of n.till.values()) hela += w / 2
  const lokal = filer.every((f) => f.ruta.startsWith(LOKAL))
  const minstaBit = lokal ? Math.min(MIN_BIT_KM, hela * MIN_BIT_KORT) : MIN_BIT_KM
  const vagar = bitar(graf)
    .map((b) => langstaVag(graf, b))
    .filter((v) => langdAv(v) >= minstaBit)
  if (vagar.length === 0) return null
  let delar = kedja(vagar)
  const a = delar[0][0]
  const b = delar[delar.length - 1].at(-1)!
  const minstaRunda = lokal ? Math.max(hela * MIN_RUNDA_LOKAL, Math.min(MIN_RUNDA_LOKAL_KM, hela * MIN_RUNDA_KORT)) : Math.max(hela * MIN_RUNDA, MIN_RUNDA_KM)
  const alla = filer.flatMap(({ ruta, fil }) => kartplatser(ruta, fil))
  // En lokal led som nästan möter sig själv är en runda, till exempel på var sin sida om en parkering.
  if (lokal && delar.length === 1 && avstandKm(a, b) <= Math.min(MAX_LAGNING_KM, hela / 8)) {
    koppla(graf, a, b)
    const runda = rundan(graf, minstaRunda, alla)
    if (runda) return runda
  }
  const norrut = Math.abs(a[1] - b[1]) * 2 >= Math.abs(a[0] - b[0])
  if (norrut ? a[1] < b[1] : a[0] > b[0]) delar = delar.toReversed().map((d) => d.toReversed())

  const linje: Punkt[] = []
  const km: number[] = []
  const glapp: Glapp[] = []
  let langd = 0
  for (const del of delar) {
    del.forEach((p, i) => {
      if (i > 0) langd += avstandKm(del[i - 1], p)
      else if (linje.length > 0) glapp.push({ km: langd, langd: avstandKm(linje[linje.length - 1], p) })
      linje.push(p)
      km.push(langd)
    })
  }
  if (langd < hela * MIN_ANDEL) return rundan(graf, minstaRunda, alla)
  return { linje, km, langd, glapp, platser: platserLangs(linje, km, alla) }
}

/** Leden som två varv av sin runda, eller null när den inte går i en som är minst så här lång, i km. */
function rundan(graf: Graf, minst: number, platser: readonly Kartplats[]): Ledvag | null {
  const stugor = platser.flatMap((p) => (p.sort === 'stuga' ? [p.punkt] : []))
  const runda = bitar(graf)
    .flatMap((b) => {
      const r = langstaRunda(graf, b, stugor)
      return r ? [r] : []
    })
    .sort((a, b) => langdAv(b) - langdAv(a))[0]
  if (!runda) return null
  const ett = kmLangs(runda)
  const varv = ett[ett.length - 1]
  if (varv < minst) return null
  const langs = platserLangs(runda, ett, platser)
  return {
    linje: [...runda, ...runda.slice(1)],
    km: [...ett, ...ett.slice(1).map((k) => k + varv)],
    langd: varv * 2,
    glapp: [],
    platser: [...langs, ...langs.map((p) => ({ ...p, km: p.km + varv }))],
    varv,
  }
}
