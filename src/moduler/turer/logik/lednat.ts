// Nätet av alla leder i kartans rutor: kortaste vägen längs markerade leder mellan två stugor, också när den byter led
// på vägen. Används för att byta stuga i etappvyn och för dagar som lämnar leden de är planerade efter. Som i ledvag
// sparas aldrig linjen i turen (se Licensen i docs/kartlager.md). Rena funktioner utan karta och nät.
import { arVila, kmFran, type Etappdag } from '@/moduler/turer/logik/etapper'
import { avstandKm, kmLangs, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'
import { kartplatser, packaUppLinje, RUTA_LAT, RUTA_LNG, type Lagerfil } from '@/moduler/turer/logik/kartlager'
import { stugtext } from '@/moduler/turer/logik/ledfakta'
import { HOJDSTEG_KM, packaUppHojder, profilAv, profilMellan, type Hojdprofil } from '@/moduler/turer/logik/ledhojd'
import { vagarFran } from '@/moduler/turer/logik/ledvag'
import { bitAvPlan, HUSBIL, ortnamn, RASTSTUGA, texterMellan, type Hinder, type Ledplan } from '@/moduler/turer/logik/ledplan'

/** En fil i public/osm/nat (görs av npm run ledhojder), med samma ordning på linjer och delar som rutans egen fil. */
export interface Natfil {
  /** Höjderna var 100:e meter för varje del av varje linje, packade som i public/osm/hojd. */
  hojder: number[][][]
  /** Delarna som går över vatten: linje, del, och från och till i steg om 100 meter. Där går en båt. */
  vatten: [linje: number, del: number, fran: number, till: number][]
}

export function arNatfil(v: unknown): v is Natfil {
  const f = v as Natfil | null
  return typeof f === 'object' && f !== null && Array.isArray(f.hojder) && Array.isArray(f.vatten)
}

/** Så långt från närmaste led får en stuga ligga. */
const MAX_FRAN_LED_KM = 1
/** En lös ände så här nära en annan led hör ihop med den. */
const MAX_LAGNING_KM = 0.15
/** Så långt ifrån varandra kan två platser med samma namn ligga och ändå vara samma. */
const SAMMA_PLATS_KM = 3

interface Kant {
  km: number
  leder: readonly string[]
  /** Höjderna för biten kanten hör till, och var på den kanten börjar och slutar. */
  hojd: { hojder: readonly number[]; fran: number; till: number } | null
}

interface Nod {
  punkt: Punkt
  till: Map<string, Kant>
}

/** En plats man kan gå till: en stuga på kartan eller ett ställe på leden, som en ände. */
export interface Natplats {
  /** Kort namn, till exempel Kutjaure. */
  ort: string
  namn: string
  sort: 'ande' | 'stuga' | 'annat'
  punkt: Punkt
  /** Punkten på lederna som ligger närmast. */
  nod: string | null
  /** Var på lederna med en plan platsen ligger. */
  lagen: ReadonlyMap<Ledplan, number>
}

export interface Nat {
  graf: ReadonlyMap<string, Nod>
  platser: readonly Natplats[]
  planer: readonly Ledplan[]
  ledhojder: ReadonlyMap<string, readonly number[]>
}

/** En väg mellan två platser, längs en led eller flera. */
export interface Vag {
  linje: Punkt[]
  /** Km från början till varje punkt i linjen. */
  km: number[]
  /** Hur långt man går, utan båt. */
  langd: number
  profil: Hojdprofil | null
  /** Lederna och hur många km som går längs dem, den längsta först. */
  leder: string[]
  hinder: Hinder[]
  texter: { fran: string; till: string; text: string }[]
}

const nyckel = (p: Punkt) => `${Math.round(p[0] * 1e5)},${Math.round(p[1] * 1e5)}`

/** Punkterna i ett rutnät på ungefär en kilometer, för att hitta den närmaste. */
class Rutnat {
  private readonly nat = new Map<string, [string, Punkt][]>()

  constructor(graf: ReadonlyMap<string, Nod>) {
    for (const [k, { punkt }] of graf) {
      const r = this.ruta(punkt).join('/')
      const lista = this.nat.get(r)
      if (lista) lista.push([k, punkt])
      else this.nat.set(r, [[k, punkt]])
    }
  }

  private ruta([lng, lat]: Punkt): [number, number] {
    return [Math.floor(lng / 0.02), Math.floor(lat / 0.01)]
  }

  narmast(p: Punkt, max: number, utom?: (k: string) => boolean): { k: string; d: number } | null {
    const [x, y] = this.ruta(p)
    let bast: { k: string; d: number } | null = null
    for (let dx = -2; dx <= 2; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const [k, q] of this.nat.get(`${x + dx}/${y + dy}`) ?? []) {
          const d = avstandKm(p, q)
          if (d <= max && (!bast || d < bast.d) && !utom?.(k)) bast = { k, d }
        }
    return bast
  }
}

function koppla(graf: Map<string, Nod>, a: Punkt, b: Punkt, kant: Kant) {
  const [ka, kb] = [nyckel(a), nyckel(b)]
  if (ka === kb) return
  for (const [k, punkt] of [[ka, a], [kb, b]] as const) if (!graf.has(k)) graf.set(k, { punkt, till: new Map() })
  const finns = graf.get(ka)!.till.get(kb)
  if (finns && finns.km <= kant.km) return
  graf.get(ka)!.till.set(kb, kant)
  graf.get(kb)!.till.set(ka, { ...kant, hojd: kant.hojd && { hojder: kant.hojd.hojder, fran: kant.hojd.till, till: kant.hojd.fran } })
}

function byggGraf(rutor: readonly { fil: Lagerfil; nat: Natfil | null }[]): Map<string, Nod> {
  const graf = new Map<string, Nod>()
  for (const { fil, nat } of rutor)
    fil.linjer.forEach(([nummer, delar], l) => {
      const leder = nummer.flatMap((i) => (fil.leder[i] ? [fil.leder[i][0]] : []))
      delar.forEach((del, d) => {
        const linje = packaUppLinje(del)
        const km = kmLangs(linje)
        const packade = nat?.hojder[l]?.[d]
        // Har kartan gjorts om utan nya höjder stämmer inte antalet, och då används de inte.
        const stammer = packade && Math.abs(packade.length - (Math.floor(km[km.length - 1] / HOJDSTEG_KM) + 1)) <= 1
        const hojder = stammer ? packaUppHojder(packade) : null
        const vatten = stammer ? nat!.vatten.filter(([vl, vd]) => vl === l && vd === d).map(([, , fran, till]) => [fran * HOJDSTEG_KM, till * HOJDSTEG_KM]) : []
        for (let i = 1; i < linje.length; i++) {
          if (vatten.some(([fran, till]) => km[i] > fran && km[i - 1] < till)) continue
          koppla(graf, linje[i - 1], linje[i], { km: km[i] - km[i - 1], leder, hojd: hojder && { hojder, fran: km[i - 1], till: km[i] } })
        }
      })
    })
  const rutnat = new Rutnat(graf)
  for (const [k, nod] of graf) {
    if (nod.till.size !== 1) continue
    const granne = rutnat.narmast(nod.punkt, MAX_LAGNING_KM, (n) => n === k || nod.till.has(n))
    if (granne) koppla(graf, nod.punkt, graf.get(granne.k)!.punkt, { km: granne.d, leder: [], hojd: null })
  }
  return graf
}

const samma = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Ställena på leden med en plan och stugorna på kartan. Samma plats kommer bara med en gång. */
function byggPlatser(rutor: readonly { ruta: string; fil: Lagerfil }[], planer: readonly Ledplan[], graf: ReadonlyMap<string, Nod>): Natplats[] {
  const rutnat = rutnatFor(graf)
  const platser: (Natplats & { lagen: Map<Ledplan, number> })[] = []
  const laggTill = (ort: string, namn: string, sort: Natplats['sort'], punkt: Punkt, lage?: [Ledplan, number]) => {
    const finns = platser.find((p) => {
      const d = avstandKm(p.punkt, punkt)
      return d < 0.2 || (d < SAMMA_PLATS_KM && samma(p.ort, ort))
    })
    if (finns) {
      if (lage && !finns.lagen.has(lage[0])) finns.lagen.set(...lage)
      return
    }
    platser.push({ ort, namn, sort, punkt, nod: rutnat.narmast(punkt, MAX_FRAN_LED_KM)?.k ?? null, lagen: new Map(lage ? [lage] : []) })
  }
  for (const plan of planer)
    for (const s of plan.stallen) {
      if (s.sort !== 'ande' && s.sort !== 'stuga' && s.sort !== 'annat') continue
      const i = plan.pos.reduce((b, p, i) => (Math.abs(p - s.pos) < Math.abs(plan.pos[b] - s.pos) ? i : b), 0)
      laggTill(s.ort, s.namn, s.sort, plan.linje[i], [plan, s.pos])
    }
  for (const { ruta, fil } of rutor)
    for (const p of kartplatser(ruta, fil)) {
      if ((p.sort !== 'stuga' && p.sort !== 'obemannad') || !p.namn || RASTSTUGA.test(p.namn) || HUSBIL.test(p.namn)) continue
      laggTill(ortnamn(p.namn), p.namn, 'stuga', p.punkt)
    }
  return platser
}

/** Nätet ur rutorna, med planerna för lederna som turen går längs och deras höjder. */
export function byggNat(
  rutor: readonly { ruta: string; fil: Lagerfil; nat: Natfil | null }[],
  planer: readonly Ledplan[] = [],
  ledhojder: ReadonlyMap<string, readonly number[]> = new Map(),
): Nat {
  const graf = byggGraf(rutor)
  return { graf, platser: byggPlatser(rutor, planer, graf), planer, ledhojder }
}

/** Rutorna inom ett antal km från punkterna, bara de som finns. */
export function rutorRunt(punkter: readonly Punkt[], km: number, finns: ReadonlySet<string>): string[] {
  const ut = new Set<string>()
  for (const [lng, lat] of punkter) {
    const dy = km / 111.2
    const dx = dy / Math.cos((lat * Math.PI) / 180)
    for (let y = Math.floor((lat - dy) / RUTA_LAT); y <= Math.floor((lat + dy) / RUTA_LAT); y++)
      for (let x = Math.floor((lng - dx) / RUTA_LNG); x <= Math.floor((lng + dx) / RUTA_LNG); x++) if (finns.has(`${x}_${y}`)) ut.add(`${x}_${y}`)
  }
  return [...ut].sort()
}

/** Platsen med namnet, den som ligger närmast punkten när flera heter likadant. */
export function platsMedNamn(nat: Nat, namn: string | null | undefined, nara: Punkt | null): Natplats | null {
  if (!namn?.trim()) return null
  const heter = nat.platser.filter((p) => samma(p.ort, namn) || samma(p.namn, namn) || samma(p.ort, ortnamn(namn)))
  if (!nara) return heter[0] ?? null
  return heter.sort((a, b) => avstandKm(a.punkt, nara) - avstandKm(b.punkt, nara))[0] ?? null
}

const rutnaten = new WeakMap<Nat['graf'], Rutnat>()

function rutnatFor(graf: Nat['graf']): Rutnat {
  const finns = rutnaten.get(graf)
  if (finns) return finns
  const nytt = new Rutnat(graf)
  rutnaten.set(graf, nytt)
  return nytt
}

/** En punkt på kartan som en plats, till exempel där en ritad dag slutar. */
export function platsVid(nat: Nat, ort: string, punkt: Punkt, namn = ort, sort: Natplats['sort'] = 'annat'): Natplats {
  return { ort, namn, sort, punkt, nod: rutnatFor(nat.graf).narmast(punkt, MAX_FRAN_LED_KM)?.k ?? null, lagen: new Map() }
}

/** Avståndet längs lederna från en plats till alla punkter inom max km, och vägen dit. */
export interface Avstand {
  km: ReadonlyMap<string, number>
  fore: ReadonlyMap<string, string>
}

export function avstandFran(nat: Nat, plats: Natplats, max = Infinity): Avstand {
  if (plats.nod === null) return { km: new Map(), fore: new Map() }
  return vagarFran((k) => [...nat.graf.get(k)!.till].map(([g, kant]): [string, number] => [g, kant.km]), plats.nod, max)
}

function vagINatet(nat: Nat, fran: Natplats, till: Natplats, { km: avstand, fore }: Avstand): Vag | null {
  if (till.nod === null || till.nod === fran.nod || !avstand.has(till.nod)) return null
  const noder = [till.nod]
  while (noder[0] !== fran.nod) noder.unshift(fore.get(noder[0])!)
  const linje = noder.map((k) => nat.graf.get(k)!.punkt)
  const km = noder.map((k) => avstand.get(k)!)
  const langd = km[km.length - 1]
  const kanter = noder.slice(1).map((k, i) => nat.graf.get(noder[i])!.till.get(k)!)
  const perLed = new Map<string, number>()
  for (const kant of kanter) for (const led of new Set(kant.leder)) perLed.set(led, (perLed.get(led) ?? 0) + kant.km)
  const hojder: number[] = []
  let i = 0
  for (let n = 0; n * HOJDSTEG_KM <= langd + 1e-9; n++) {
    const s = n * HOJDSTEG_KM
    while (i < kanter.length - 1 && km[i + 1] < s) i++
    const { hojd, km: bredd } = kanter[i]
    if (!hojd) {
      // De korta lagningarna saknar höjd, och får den förra.
      if (hojder.length > 0) hojder.push(hojder[hojder.length - 1])
      continue
    }
    const vid = (hojd.fran + (hojd.till - hojd.fran) * Math.min(1, Math.max(0, (s - km[i]) / bredd))) / HOJDSTEG_KM
    const a = Math.min(hojd.hojder.length - 1, Math.max(0, Math.floor(vid)))
    const b = Math.min(hojd.hojder.length - 1, a + 1)
    hojder.push(Math.round(hojd.hojder[a] + (hojd.hojder[b] - hojd.hojder[a]) * (vid - a)))
  }
  // Saknas höjder på mer än en liten bit visas ingen kurva.
  const utan = kanter.reduce((s, k) => s + (k.hojd ? 0 : k.km), 0)
  return {
    linje,
    km,
    langd,
    profil: hojder.length > 1 && utan < 0.5 ? profilAv(hojder, langd) : null,
    leder: [...perLed].sort((a, b) => b[1] - a[1]).map(([led]) => led),
    hinder: [],
    texter: [],
  }
}

function vagEfterPlan(nat: Nat, plan: Ledplan, fran: number, till: number): Vag | null {
  const { linje, km } = bitAvPlan(plan, fran, till)
  if (linje.length < 2) return null
  const vagKm = (pos: number) => (plan.vand ? plan.slut - pos : pos)
  const hojder = nat.ledhojder.get(plan.led)
  const [a, b] = [Math.min(fran, till), Math.max(fran, till)]
  return {
    linje,
    km,
    langd: Math.abs(plan.gangKm(till) - plan.gangKm(fran)),
    profil: hojder ? profilMellan(hojder, vagKm(fran), vagKm(till)) : null,
    leder: [plan.led],
    hinder: plan.hinder.filter((h) => h.pos > a && h.pos <= b),
    texter: texterMellan(plan, fran, till),
  }
}

/** Så mycket kortare måste vägen över andra leder vara för att gå före leden, som vi vet mer om. */
const GENVAG = 0.85

/** Vägen mellan två platser: längs en led med en plan när båda ligger på den, annars den kortaste i nätet. */
export function vagMellan(nat: Nat, fran: Natplats, till: Natplats, avstand: Avstand = avstandFran(nat, fran)): Vag | null {
  const iNatet = vagINatet(nat, fran, till, avstand)
  const efterPlan = nat.planer
    .flatMap((plan) => {
      const [a, b] = [fran.lagen.get(plan), till.lagen.get(plan)]
      const vag = a === undefined || b === undefined ? null : vagEfterPlan(nat, plan, a, b)
      return vag ? [vag] : []
    })
    .sort((a, b) => a.langd - b.langd)[0]
  const vag = efterPlan && (!iNatet || iNatet.langd > efterPlan.langd * GENVAG) ? efterPlan : iNatet
  const egen = stugtext(fran.ort, till.ort)
  return vag && egen && vag.texter.length === 0 ? { ...vag, texter: [{ fran: fran.ort, till: till.ort, text: egen.text }] } : vag
}

/** Om en väg stämmer med kilometrarna som står i etappen, med samma marginal som ledlinjerForDagar. */
const stammer = (vag: Vag, km: number | null) => km === null || Math.abs(vag.langd - km) <= Math.max(3, km * 0.3)

/**
 * Linjerna för dagarna som inte går att lägga ut längs sin egen led, ur namnen i etapperna. nara är en punkt på turen,
 * för att välja rätt när flera platser heter likadant. En dag utan väg, eller där kilometrarna säger något annat, hoppas över. Dagarna i ocksa
 * tas med vad kilometrarna än säger, eftersom de annars bara får en gissning efter kilometrarna.
 */
export function natlinjerForDagar(nat: Nat, dagar: readonly Etappdag[], nara: Punkt | null, ocksa: ReadonlySet<number> = new Set()): Dagslinje[] {
  return dagar.flatMap((dag) => {
    const { etapp } = dag
    if (!etapp?.led || etapp.linje || arVila(etapp)) return []
    const fran = platsMedNamn(nat, etapp.fran, nara)
    const till = platsMedNamn(nat, etapp.till, fran?.punkt ?? nara) ?? platsMedNamn(nat, etapp.natt, fran?.punkt ?? nara)
    const vag = fran && till && vagMellan(nat, fran, till)
    if (!vag || (!ocksa.has(dag.dag) && !stammer(vag, kmFran(etapp.km)))) return []
    return [{ dag, linje: vag.linje, efterLed: true as const, vag: { profil: vag.profil, km: vag.km } }]
  })
}
