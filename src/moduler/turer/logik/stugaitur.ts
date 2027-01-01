// Gå till en stuga som turen inte går till: var man lämnar turen, stugorna på vägen dit och var man är tillbaka. Räknas
// i nätet av leder, och både en natt till på vägen och en omväg på flera dagar blir samma sak. Rena funktioner.
import { avstandKm, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'
import { bytesrad, bytesrader, bytesval, dagensPlatser, garAttByta, nastaDag, etappkm, LANG_DAG_KM, ledFor, MAX_DAG_KM, nyNotering, tomRad, type Bytesrad } from '@/moduler/turer/logik/bytstuga'
import type { Turandring } from '@/moduler/turer/logik/dagval'
import { MAX_TEXT, stannarKvar, type Etappdag } from '@/moduler/turer/logik/etapper'
import { helaProfilen, hojdText, type Hojdprofil } from '@/moduler/turer/logik/ledhojd'
import { avstandFran, vagMellan, type Nat, type Natplats, type Vag } from '@/moduler/turer/logik/lednat'
import { MAX_DAGAR } from '@/moduler/turer/logik/ledplan'

/** Så långt från stugan på kartan får stugan i nätet ligga. */
const SAMMA_KM = 0.8
/** Fler dagar än så går man inte åt något håll för att nå stugan. */
const MAX_DAGAR_DIT = 4
/** Längre omvägar än så är en annan tur. */
const MAX_NYA = 6
/** Så många dagar mer än det första förslaget får ett annat förslag ta. */
const MAX_FLER_AN_FORST = 2
/** Så många förslag att välja mellan. */
const MAX_FORSLAG = 3
/**
 * Platser där turen lika gärna kan börja eller sluta, för att man kommer därifrån. Båten från Ritsem går både till
 * Änonjálmme och till Vaisaluokta (se ledfakta.ts).
 */
const ANDRA_ANDAR: Record<string, readonly string[]> = { Änonjálmme: ['Vaisaluokta'], Akka: ['Vaisaluokta'], Vaisaluokta: ['Änonjálmme'] }
/** Så många av turens dagar får bytas ut när turen börjar eller slutar någon annanstans. */
const MAX_DAGAR_ANDE = 2
/** Det kostar att byta ut en dag som man redan har planerat, räknat i km. */
const PRIS_BYTT_DAG = 18
/** En dag kostar lika mycket som så många km, så att få och lagom långa dagar kommer först. */
const KM_PER_DAG = 12

/** En dag i förslaget. */
export interface NyEtapp {
  fran: Natplats
  till: Natplats
  vag: Vag
}

export interface Stugforslag {
  id: string
  mal: Natplats
  /** Den nya turens dag när man börjar gå dit. */
  forsta: number
  dagar: NyEtapp[]
  /** Dagarna i turen som förslaget ersätter, som de är nu. */
  ersatter: number[]
  /** Platserna där turen inte stannar längre. */
  hoppar: string[]
  /** Där turen börjar eller slutar i stället för där den gör det nu, annars null. */
  borjar: string | null
  slutar: string | null
  /** Hur många dagar längre turen blir. Kortare är under noll. */
  fler: number
  andring: Turandring & { bokningar: number[] }
}

interface Stopp {
  plats: Natplats
  /** Dagen som slutar här, 0 där turen börjar. */
  ankomst: number
  /** Sista dagen man är här, efter vilodagar. */
  kvar: number
}

const kostnad = (km: number) => KM_PER_DAG + km + Math.max(0, km - LANG_DAG_KM) * 3

/** Ställena där turens dagar börjar och slutar, så länge dagarna hänger ihop på kartan. */
function turensStopp(nat: Nat, linjer: readonly Dagslinje[]): Stopp[] {
  const ut: Stopp[] = []
  for (const l of linjer) {
    if (stannarKvar(l.dag.etapp) && ut.length > 0) {
      ut[ut.length - 1].kvar = l.dag.dag
      continue
    }
    const { fran, till } = dagensPlatser(nat, l)
    if (ut.length === 0) ut.push({ plats: fran, ankomst: l.dag.dag - 1, kvar: l.dag.dag - 1 })
    ut.push({ plats: till, ankomst: l.dag.dag, kvar: l.dag.dag })
  }
  return ut
}

/** Dagarna från målet till varje plats man når, med natt i stugor på vägen. Varje dags väg går bort från målet. */
function dagarFran(nat: Nat, mal: Natplats, stopp: readonly Natplats[]): Map<Natplats, { pris: number; dagar: NyEtapp[] }> {
  const klara = new Map<Natplats, { pris: number; dagar: NyEtapp[] }>()
  const ko = new Map<Natplats, { pris: number; forra: Natplats | null; vag: Vag | null }>([[mal, { pris: 0, forra: null, vag: null }]])
  const mojliga = [...new Set([...nat.platser.filter((p) => p.sort === 'stuga'), ...stopp])]
  while (ko.size > 0) {
    const [plats, steg] = [...ko].reduce((a, b) => (b[1].pris < a[1].pris ? b : a))
    ko.delete(plats)
    const dagar = steg.forra ? [...klara.get(steg.forra)!.dagar, { fran: steg.forra, till: plats, vag: steg.vag! }] : []
    klara.set(plats, { pris: steg.pris, dagar })
    // Är man framme vid turen går man inte vidare förbi den.
    if (dagar.length >= MAX_DAGAR_DIT || (plats !== mal && stopp.some((s) => s === plats))) continue
    const avstand = avstandFran(nat, plats, MAX_DAG_KM + 10)
    for (const till of mojliga) {
      if (klara.has(till) || avstandKm(plats.punkt, till.punkt) > MAX_DAG_KM) continue
      const vag = vagMellan(nat, plats, till, avstand)
      if (!vag || vag.langd < 1 || vag.langd > MAX_DAG_KM) continue
      const pris = steg.pris + kostnad(vag.langd)
      if (pris < (ko.get(till)?.pris ?? Infinity)) ko.set(till, { pris, forra: plats, vag })
    }
  }
  return klara
}

/** Samma väg åt andra hållet, dag för dag. */
function ditat(nat: Nat, dagar: readonly NyEtapp[]): NyEtapp[] | null {
  const ut: NyEtapp[] = []
  for (const { fran, till, vag } of dagar.toReversed()) {
    // Räknas om och vänds inte, så att texter om båtar och vägen följer riktningen.
    const tillbaka = vagMellan(nat, till, fran, avstandFran(nat, till, vag.langd + 5))
    if (!tillbaka) return null
    ut.push({ fran: till, till: fran, vag: tillbaka })
  }
  return ut
}

const korta = (namn: string) => namn.slice(0, MAX_TEXT)

/** Dagarna att spara. Dagarna före är orörda, och dagarna efter flyttas lika många steg som turen blir längre. */
function andringen(nat: Nat, dagar: readonly Etappdag[], efter: number, igen: number | null, nya: readonly NyEtapp[], kanda: ReadonlySet<string>): Stugforslag['andring'] {
  const iTuren = dagar.filter((d) => !d.efterTuren)
  const slut = igen ?? iTuren.length
  const steg = efter + nya.length - slut
  const gamla = iTuren.filter((d) => d.dag > efter && d.dag <= slut)
  const turens = gamla.find((d) => d.etapp?.led)?.etapp?.led ?? iTuren.find((d) => d.etapp?.led)?.etapp?.led ?? null
  const sista = iTuren.at(-1)?.etapp
  const bokningar: number[] = []
  const kvar = new Set<number>()
  const rader = nya.map(({ fran, till, vag }, i): Bytesrad => {
    const dag = efter + 1 + i
    const nasta = i === nya.length - 1
    const gammal = nasta && igen !== null ? gamla.find((d) => d.dag === igen)?.etapp : null
    const grund = { fran: korta(fran.ort), km: etappkm(vag), led: ledFor(vag, kanda, turens), linje: null }
    if (gammal) {
      const samma = gammal.dag === dag
      if (samma && gammal.bokad) kvar.add(dag)
      return { ...bytesrad(gammal), dag, ...grund, bokad: samma && gammal.bokad, notering: nyNotering(nat, gammal.notering, vag) }
    }
    const hem = nasta && igen === null && sista?.boende === 'ingen'
    return { ...tomRad(dag), ...grund, till: korta(till.ort), ...(hem ? { boende: 'ingen' as const } : { natt: korta(till.namn), boende: till.sort === 'stuga' ? ('stuga' as const) : null }), notering: nyNotering(nat, null, vag) }
  })
  for (const d of gamla) if (d.etapp?.bokad && !kvar.has(d.dag)) bokningar.push(d.dag)
  if (igen !== null && steg !== 0) {
    for (const d of iTuren.filter((d) => d.dag > slut)) {
      if (d.etapp?.bokad) bokningar.push(d.dag)
      rader.push({ ...(d.etapp ? bytesrad(d.etapp) : tomRad(d.dag)), dag: d.dag + steg, bokad: false })
    }
  }
  const antal = iTuren.length + steg
  return { rader, bokningar, dagar: antal, taBort: iTuren.filter((d) => d.dag > antal && d.etapp).map((d) => d.dag) }
}

/**
 * Sätten att sova i stugan på punkten och komma tillbaka till turen, det enklaste först. Tom när ingen led går dit.
 * Dagar man har ritat själv, vilodagar och dagar som saknas på kartan ersätts aldrig.
 */
export function stugforslag(nat: Nat, dagar: readonly Etappdag[], linjer: readonly Dagslinje[], punkt: Punkt, kanda: ReadonlySet<string>): Stugforslag[] {
  const mal = nat.platser
    .filter((p) => avstandKm(p.punkt, punkt) < SAMMA_KM)
    .sort((a, b) => avstandKm(a.punkt, punkt) - avstandKm(b.punkt, punkt))[0]
  const iTuren = linjer.filter((l) => !l.dag.efterTuren)
  const stopp = turensStopp(nat, iTuren)
  const antal = dagar.filter((d) => !d.efterTuren).length
  if (!mal || stopp.length < 2 || stopp.some((s) => s.plats === mal)) return []
  const vagar = dagarFran(nat, mal, stopp.map((s) => s.plats))
  const garAttErsatta = (fran: number, till: number) => {
    for (let n = fran; n <= till; n++) {
      const l = iTuren.find((l) => l.dag.dag === n)
      if (!l || l.dag.etapp?.linje || stannarKvar(l.dag.etapp)) return false
    }
    return true
  }
  /** Det man slipper gå av turen som den är nu. Det räknas av med lite mindre för varje dag som byts ut, så att förslagen inte ändrar mer än de behöver. */
  const gamla = (fran: number, till: number, perDag = PRIS_BYTT_DAG) =>
    iTuren.filter((l) => l.dag.dag >= fran && l.dag.dag <= till).reduce((s, l) => s + kostnad(l.vag?.km.at(-1) ?? (l.lage ? Math.abs(l.lage.till - l.lage.fran) : 0)) - perDag, 0)
  const sist = stopp.length - 1
  const andar = (stoppet: Stopp) => nat.platser.filter((p) => ANDRA_ANDAR[stoppet.plats.ort]?.includes(p.ort) && !stopp.some((s) => s.plats === p))
  const dagarTill = (plats: Natplats) => (plats === mal ? { pris: 0, dagar: [] } : vagar.get(plats))
  interface Funnen {
    /** Dagarna före och till och med efter är orörda, och igen är dagen som slutar där turen är tillbaka, eller null. */
    efter: number
    igen: number | null
    dit: readonly NyEtapp[]
    fran: readonly NyEtapp[]
    pris: number
    /** Ett förslag till ska ge något annat: ett annat antal dagar, eller en annan väg till ett annat slut. */
    slag: string
    hoppar: Stopp[]
    borjar: string | null
    slutar: string | null
  }
  const funna = stopp.flatMap((a, i): Funnen[] => {
    const hit = vagar.get(a.plats)
    if (!hit?.dagar.length) return []
    const hem = stopp.flatMap((b, j): Funnen[] => {
      const fran = vagar.get(b.plats)
      // Från starten och tillbaka till den, eller förbi målet och tillbaka, är en annan tur.
      if (j < i || (j === i && (i === 0 || i === sist)) || !fran?.dagar.length || !garAttErsatta(a.kvar + 1, b.ankomst)) return []
      const igen = j === i ? a.kvar : b.ankomst
      return [{ efter: a.kvar, igen, dit: hit.dagar, fran: fran.dagar, pris: hit.pris + fran.pris - gamla(a.kvar + 1, b.ankomst), slag: `${a.kvar + hit.dagar.length + fran.dagar.length - igen}`, hoppar: stopp.slice(i + 1, j), borjar: null, slutar: null }]
    })
    const via = hit.dagar.slice(1).map((d) => d.fran.ort)
    // Hellre ett förslag där turen börjar och slutar som förut, om man inte har tryckt på just den andra änden.
    const slut = andar(stopp[sist]).flatMap((b): Funnen[] => {
      const fran = dagarTill(b)
      if (!fran || (i === sist && b !== mal) || antal - a.kvar > MAX_DAGAR_ANDE || !garAttErsatta(a.kvar + 1, antal)) return []
      return [{ efter: a.kvar, igen: null, dit: hit.dagar, fran: fran.dagar, pris: hit.pris + fran.pris - (b === mal ? gamla(a.kvar + 1, antal, 0) : gamla(a.kvar + 1, antal) - KM_PER_DAG), slag: `slut ${b.ort} ${via}`, hoppar: stopp.slice(i + 1), borjar: null, slutar: b.ort }]
    })
    const start = andar(stopp[0]).flatMap((b): Funnen[] => {
      const dit = dagarTill(b)
      if (!dit || i === 0 || stopp[0].kvar > 0 || a.ankomst > MAX_DAGAR_ANDE || !garAttErsatta(1, a.ankomst)) return []
      return [{ efter: 0, igen: a.ankomst, dit: dit.dagar, fran: hit.dagar, pris: dit.pris + hit.pris - (b === mal ? gamla(1, a.ankomst, 0) : gamla(1, a.ankomst) - KM_PER_DAG), slag: `start ${b.ort} ${via}`, hoppar: stopp.slice(0, i), borjar: b.ort, slutar: null }]
    })
    return [...hem, ...slut, ...start]
  })
  const ut: Stugforslag[] = []
  const tagna = new Set<string>()
  for (const { efter, igen, dit, fran, slag, hoppar, borjar, slutar } of funna.sort((a, b) => a.pris - b.pris)) {
    if (ut.length === MAX_FORSLAG) break
    const nya = dit.length + fran.length
    const fler = efter + nya - (igen ?? antal)
    if (tagna.has(slag) || nya > MAX_NYA || antal + fler > MAX_DAGAR || fler > (ut[0]?.fler ?? Infinity) + MAX_FLER_AN_FORST) continue
    const vagenDit = ditat(nat, dit)
    if (!vagenDit) continue
    tagna.add(slag)
    const etapper = [...vagenDit, ...fran]
    const orter = new Set(etapper.flatMap((e) => [e.fran.ort, e.till.ort]))
    ut.push({
      id: `${efter}-${igen}-${slag}`,
      mal,
      forsta: efter + 1,
      dagar: etapper,
      ersatter: iTuren.map((l) => l.dag.dag).filter((d) => d > efter && d <= (igen ?? antal)),
      hoppar: hoppar.map((s) => s.plats.ort).filter((o) => !orter.has(o)),
      borjar,
      slutar,
      fler,
      andring: andringen(nat, dagar, efter, igen, etapper, kanda),
    })
  }
  return ut
}

/** Dagen som slutar i stugan på punkten och går att byta, eller null. */
export function bytbarDag(dagar: readonly Etappdag[], linjer: readonly Dagslinje[], punkt: Punkt): number | null {
  return linjer.find((l) => !l.vila && avstandKm(l.linje[l.linje.length - 1], punkt) < SAMMA_KM && garAttByta(dagar, linjer, l.dag.dag))?.dag.dag ?? null
}

/** Stugorna man kan sova i en natt i stället för den som dagen slutar i, den som ger den bästa vägen först. */
export function bytesforslag(nat: Nat, dagar: readonly Etappdag[], linjer: readonly Dagslinje[], dag: number, kanda: ReadonlySet<string>): Stugforslag[] {
  const byte = bytesval(nat, dagar, linjer, dag)
  if (!byte) return []
  const efter = nastaDag(dagar, dag)
  const etapp = dagar.find((d) => d.dag === dag)?.etapp
  const stopp = linjer.filter((l) => !l.vila).map((l) => l.linje[l.linje.length - 1])
  return byte.val
    .flatMap((val): { pris: number; f: Stugforslag }[] => {
      const { plats, vag, nasta, utanLed } = val
      // Den sista dagen byter man bara mot ett ställe där man kan ta sig hem.
      if (utanLed || plats.sort !== 'stuga' || stopp.some((p) => avstandKm(p, plats.punkt) < SAMMA_KM) || (!efter && !ANDRA_ANDAR[byte.nu.ort]?.includes(plats.ort))) return []
      if (efter && (!nasta || !byte.nasta || nasta.langd < 1 || nasta.langd > MAX_DAG_KM)) return []
      const nya = [{ fran: byte.fran, till: plats, vag }, ...(efter && nasta && byte.nasta ? [{ fran: plats, till: byte.nasta, vag: nasta }] : [])]
      return [
        {
          pris: nya.reduce((s, d) => s + kostnad(d.vag.langd), 0),
          f: {
            id: `byt ${val.id}`,
            mal: plats,
            forsta: dag,
            dagar: nya,
            ersatter: [dag, ...(efter ? [efter.dag] : [])],
            hoppar: [byte.nu.ort],
            borjar: null,
            slutar: efter ? null : plats.ort,
            fler: 0,
            andring: { rader: bytesrader(nat, dagar, dag, val, kanda), bokningar: etapp?.bokad ? [dag] : [] },
          },
        },
      ]
    })
    .sort((a, b) => a.pris - b.pris)
    .slice(0, MAX_FORSLAG)
    .map(({ f }) => f)
}

/** Vart förslaget går, till exempel "Från Njunjes till Stáloluokta". */
export function forslagsnamn({ dagar }: Pick<Stugforslag, 'dagar'>): string {
  const fran = dagar[0].fran.ort
  const till = dagar[dagar.length - 1].till.ort
  return fran === till ? `Från ${fran} och tillbaka dit` : `Från ${fran} till ${till}`
}

/** Var man sover på vägen, till exempel "via Vaimok och Pieskehaure". Tomt när det bara är en dag. */
export function forslagsvia({ dagar }: Pick<Stugforslag, 'dagar'>): string {
  const orter = dagar.slice(1).map((d) => d.fran.ort)
  return orter.length ? `via ${new Intl.ListFormat('sv').format(orter)}` : ''
}

/** Hur turen ändras, till exempel "4 dagar, 88 km. Turen blir 1 dag längre.". */
export function dagskillnad({ dagar, fler, borjar, slutar }: Pick<Stugforslag, 'dagar' | 'fler' | 'borjar' | 'slutar'>): string {
  const d = (n: number) => `${n} ${n === 1 ? 'dag' : 'dagar'}`
  const km = Math.round(dagar.reduce((s, e) => s + e.vag.langd, 0))
  const ande = borjar ? `börjar i ${borjar} och ` : slutar ? `slutar i ${slutar} och ` : ''
  return `${d(dagar.length)}, ${km} km. Turen ${ande}blir ${fler === 0 ? 'lika lång' : `${d(Math.abs(fler))} ${fler > 0 ? 'längre' : 'kortare'}`}.`
}

/** Höjdkurvan för hela förslaget, eller null när höjderna saknas för någon dag. */
export function forslagsprofil({ dagar }: Pick<Stugforslag, 'dagar'>): Hojdprofil | null {
  const profiler = dagar.flatMap((d) => d.vag.profil ?? [])
  return profiler.length === dagar.length ? helaProfilen(profiler) : null
}

/** Det som skiljer förslagen åt utom längden, till exempel "2 600 m upp och 2 långa dagar". Tomt när inget är känt. */
export function svart(forslag: Pick<Stugforslag, 'dagar'>): string {
  const profil = forslagsprofil(forslag)
  const langa = forslag.dagar.filter((d) => d.vag.langd > LANG_DAG_KM).length
  return [profil && `${hojdText(profil.upp)} upp`, langa > 0 && `${langa} ${langa === 1 ? 'lång dag' : 'långa dagar'}`].filter(Boolean).join(' och ')
}
