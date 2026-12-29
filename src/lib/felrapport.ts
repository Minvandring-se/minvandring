// Rapporterar fel till fellistan (public.rapportera_fel), så att vi får veta när något går fel hos användarna.
// Bara sorten, felkoden, platsen i koden eller tabellen, sidan utan id och versionen skickas. Aldrig felets text,
// eftersom den kan innehålla det någon har skrivit, och aldrig vem det gällde.

export interface Felrapport {
  typ: 'sida' | 'skript' | 'databas' | 'server'
  kod: string
  plats: string
  sida: string
  version: string
}

/** Högst så många olika fel rapporteras tills appen laddas om. */
export const MAX_FEL = 10

/**
 * Svar som appen räknar med och visar själv: namnet finns redan, raden är borta, en adress med ett trasigt id, ingen
 * rad och felen som databasens egna regler ger. PGRST301 och 303 är en inloggning som har gått ut.
 */
const VANTADE = new Set(['23505', '23503', '22P02', 'P0001', 'PGRST116', 'PGRST301', 'PGRST303'])

/** Sidan utan id och koder. Bara korta delar med små bokstäver är namn på sidor, resten blir ":id". */
export function sidmall(sokvag: string): string {
  const mall = sokvag
    .split('/')
    .filter(Boolean)
    .map((del) => (/^[a-z-]{1,20}$/.test(del) ? del : ':id'))
    .join('/')
  return `/${mall}`.slice(0, 120)
}

/** Var i appens kod felet kom, till exempel "TurPackning-Bx1.js:3:1200". null när felet inte är vårt, till exempel ett tillägg.
 * Vår egen fil går före React och Supabase, som ligger i egna filer (codeSplitting i vite.config.ts). */
export function kodplats(stack: string | undefined): string | null {
  const platser = [...(stack ?? '').matchAll(/\/assets\/([\w.-]{1,80}\.js:\d{1,6}:\d{1,7})/g)].map((m) => m[1])
  return platser.find((p) => !/^(react|supabase)-/.test(p)) ?? platser[0] ?? null
}

export function felkod(fel: unknown): string {
  if (!(fel instanceof Error)) return 'Okant'
  // En fil som inte gick att hämta, oftast för att en ny version har publicerats.
  if (/dynamically imported module|module script failed/i.test(fel.message)) return 'FilSaknas'
  return /^\w{1,60}$/.test(fel.name) ? fel.name : 'Error'
}

/** Ett svar från Supabase som är ett fel vi vill veta om, annars null. kropp är svarets JSON när det finns. */
export function felFranSvar(adress: string, metod: string, status: number, kropp: unknown): Pick<Felrapport, 'typ' | 'kod' | 'plats'> | null {
  if (status < 400 || status === 401) return null
  const del = new URL(adress).pathname.match(/^\/(rest|functions)\/v1\/((?:rpc\/)?[\w-]{1,80})/)
  if (!del || del[2] === 'rpc/rapportera_fel') return null
  const kod = (kropp as { code?: unknown } | null)?.code
  if (typeof kod === 'string' && VANTADE.has(kod)) return null
  return {
    typ: del[1] === 'rest' ? 'databas' : 'server',
    kod: typeof kod === 'string' && /^\w{1,60}$/.test(kod) ? kod : `http${status}`,
    plats: `${metod.toUpperCase()} ${del[2]}`,
  }
}

const VERSION = /^[a-z0-9]{1,12}$/.test(__APPVERSION__) ? __APPVERSION__ : 'okand'
const skickade = new Set<string>()
let skicka: ((rapport: Felrapport) => void) | null = null

/** Bestämmer hur en rapport skickas. Innan dess, och där den inte anropas, rapporteras inget. */
export function kopplaFelrapport(skickare: ((rapport: Felrapport) => void) | null) {
  skicka = skickare
  skickade.clear()
}

function rapportera(fel: Pick<Felrapport, 'typ' | 'kod' | 'plats'>) {
  const rapport: Felrapport = { ...fel, sida: sidmall(window.location.pathname), version: VERSION }
  const nyckel = JSON.stringify(rapport)
  if (!skicka || skickade.has(nyckel) || skickade.size >= MAX_FEL) return
  skickade.add(nyckel)
  try {
    skicka(rapport)
  } catch {
    // Rapporten får aldrig ge ett eget fel.
  }
}

/** Ett fel i koden. Kommer det inte från vår kod rapporteras det bara när hela sidan föll (sida). */
export function rapporteraKodfel(typ: 'sida' | 'skript', fel: unknown) {
  const plats = kodplats(fel instanceof Error ? fel.stack : undefined)
  const kod = felkod(fel)
  // Utan nät går filer inte att hämta, och det vet användaren redan.
  if (kod === 'AbortError' || (kod === 'FilSaknas' && !navigator.onLine)) return
  if (!plats && typ === 'skript' && kod !== 'FilSaknas') return
  rapportera({ typ, kod, plats: plats ?? 'okand' })
}

/** Webbläsarens fetch för Supabase, som också rapporterar svar med fel. Svaret lämnas orört. */
export async function fetchMedRapport(indata: RequestInfo | URL, val?: RequestInit): Promise<Response> {
  const svar = await fetch(indata, val)
  if (!svar.ok && skicka) {
    const adress = indata instanceof Request ? indata.url : String(indata)
    const metod = val?.method ?? (indata instanceof Request ? indata.method : 'GET')
    void svar
      .clone()
      .json()
      .catch(() => null)
      .then((kropp) => {
        const fel = felFranSvar(adress, metod, svar.status, kropp)
        if (fel) rapportera(fel)
      })
      .catch(() => {})
  }
  return svar
}

/** Lyssnar på fel som ingen annan tar hand om. */
export function lyssnaPaFel() {
  window.addEventListener('error', (e) => rapporteraKodfel('skript', e.error))
  window.addEventListener('unhandledrejection', (e) => rapporteraKodfel('skript', e.reason))
}
