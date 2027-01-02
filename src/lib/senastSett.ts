// Det man nyss såg i en tur, så att flikarna visas direkt när man byter mellan dem medan det hämtas på nytt. Ligger bara i
// minnet, aldrig på telefonen, och raderas vid utloggning. Allt man sparar glömmer det som kan ha ändrats, så att en flik
// aldrig visar något från före ens egen ändring.

/** Äldre än så visas inte. */
const GALLER_MS = 10 * 60_000

/** Tabeller och funktioner som bara ändrar en sorts data. En ändring i allt annat glömmer allt. */
const ANDRAR: Readonly<Record<string, string>> = {
  packrader: 'packlista',
  packstatus: 'packlista',
  'rpc/ta_med_gemensam': 'packlista',
  etapper: 'etapper',
  anteckningar: 'anteckningar',
  lardomar: 'lardomar',
  uppgifter: 'uppgifter',
  paminnelser: 'paminnelser',
  'rpc/bocka_uppgift': 'uppgifter',
  'rpc/rosta': 'omrostningar',
  ...Object.fromEntries(
    ['maltider', 'maltid_atare', 'ratter', 'varor', 'ingredienser', 'inkopsvaror', 'rpc/bocka_inkop', 'rpc/bocka_inkopsvara', 'rpc/ta_ratt', 'rpc/slapp_ratt', 'rpc/spara_egen_ratt', 'rpc/ta_bort_egen_ratt'].map((t) => [t, 'matplan']),
  ),
}

/** Det som anropas med POST utan att något som visas i turen ändras. */
const ANDRAR_INGET = new Set(['rpc/kostbehov_i_tur', 'rpc/privat_vikt_i_tur', 'rpc/rapportera_fel', 'packrad_sak'])

let klocka = 0
let allt = 0
const glomda = new Map<string, number>()
const sett = new Map<string, { data: unknown; borjade: number; tid: number }>()

const sort = (nyckel: string) => nyckel.split(':')[0]

/** Det senaste för nyckeln, till exempel "etapper:<tur>", eller undefined. */
export function senastSett<T>(nyckel: string, nu = Date.now()): T | undefined {
  const s = sett.get(nyckel)
  return s && nu - s.tid < GALLER_MS ? (s.data as T) : undefined
}

/**
 * Hämtar och minns svaret. En hämtning som började före en ändring eller före en nyare hämtning som redan är klar minns
 * inget, eftersom den kan ha det gamla. null betyder att hämtningen inte gick.
 */
export async function hamtaOchMinns<T>(nyckel: string, hamta: () => Promise<T | null>): Promise<T | null> {
  const borjade = ++klocka
  const data = await hamta()
  const senast = Math.max(allt, glomda.get(sort(nyckel)) ?? 0, sett.get(nyckel)?.borjade ?? 0)
  if (data !== null && borjade > senast) sett.set(nyckel, { data, borjade, tid: Date.now() })
  return data
}

export function glomAlltSett() {
  allt = ++klocka
  sett.clear()
}

function glomSort(s: string) {
  glomda.set(s, ++klocka)
  for (const nyckel of sett.keys()) if (sort(nyckel) === s) sett.delete(nyckel)
}

/** Glömmer det som ett anrop till databasen kan ändra. */
export function glomEfterAnrop(adress: string, metod: string) {
  if (metod === 'GET' || metod === 'HEAD') return
  const del = /\/rest\/v1\/((?:rpc\/)?\w+)/.exec(adress)?.[1]
  if (!del || ANDRAR_INGET.has(del)) return
  const s = Object.hasOwn(ANDRAR, del) ? ANDRAR[del] : undefined
  if (s) glomSort(s)
  else glomAlltSett()
}

/** Glömmer både när en ändring skickas och när den är klar, så att en hämtning däremellan inte minns det gamla. */
export function glomVidAndring(hamta: typeof fetch): typeof fetch {
  return async (indata, val) => {
    const adress = typeof indata === 'string' ? indata : indata instanceof URL ? indata.href : indata.url
    const metod = (val?.method ?? (indata instanceof Request ? indata.method : 'GET')).toUpperCase()
    glomEfterAnrop(adress, metod)
    try {
      return await hamta(indata, val)
    } finally {
      glomEfterAnrop(adress, metod)
    }
  }
}
