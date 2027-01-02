// Delsidorna i en tur och deras adresser: /tur/:id (Översikt) och /tur/:id/<del> för de andra flikarna.
// Bara byggda delar visas som flikar. Adresser till de andra leder till översikten.

export type Turdel = 'oversikt' | 'etapper' | 'packning' | 'mat' | 'gruppen' | 'kostnader' | 'sakerhet' | 'anteckningar'

export interface TurdelInfo {
  del: Turdel
  namn: string
  /** Delen av adressen efter turens id. Tom för översikten. Utan å, ä och ö. */
  sokvag: string
  /** false tills delen är byggd. Då finns ingen flik. */
  byggd: boolean
}

export const TURDELAR: readonly TurdelInfo[] = [
  { del: 'oversikt', namn: 'Översikt', sokvag: '', byggd: true },
  { del: 'etapper', namn: 'Etapper', sokvag: 'etapper', byggd: true },
  { del: 'packning', namn: 'Packning', sokvag: 'packning', byggd: true },
  { del: 'mat', namn: 'Mat', sokvag: 'mat', byggd: true },
  { del: 'gruppen', namn: 'Gruppen', sokvag: 'gruppen', byggd: false },
  { del: 'kostnader', namn: 'Kostnader', sokvag: 'kostnader', byggd: false },
  { del: 'sakerhet', namn: 'Säkerhet', sokvag: 'sakerhet', byggd: false },
  { del: 'anteckningar', namn: 'Anteckningar', sokvag: 'anteckningar', byggd: true },
]

/** Informationen om en del. */
export function turdel(del: Turdel): TurdelInfo {
  return TURDELAR.find((d) => d.del === del)!
}

/** Adressen till en del av turen. */
export function turdelAdress(turId: string, del: Turdel): string {
  const { sokvag } = turdel(del)
  return sokvag ? `/tur/${turId}/${sokvag}` : `/tur/${turId}`
}

/** Parametern på översikten som öppnar frågorna efter turen. */
export const EFTERAT_PARAM = 'efterat'

/** Adressen till frågorna efter turen, till exempel från Hem. */
export function efteratAdress(turId: string): string {
  return `${turdelAdress(turId, 'oversikt')}?${EFTERAT_PARAM}=1`
}

/** Adressen till packningen i ett bestämt läge, så att länken visar rätt sak oavsett vad man valde senast i turen. */
export function packningsAdress(turId: string, lage: 'planera' | 'packa'): string {
  return `${turdelAdress(turId, 'packning')}?lage=${lage}`
}

/**
 * Vilken del av turen en adress visar, för fliken som markeras och sidans titel. Okända adresser under turen
 * räknas som översikten, och gamla adresser (packa, rutt) som sina nya flikar, precis som sidan som visas.
 */
export function aktivTurdel(pathname: string): Turdel {
  return delFranSokvag(/^\/tur\/[^/]+\/([^/]+)/.exec(pathname)?.[1])
}

/** Den del som en okänd delsökväg ska visa. Gamla adresser (packa, rutt) leder till sina nya flikar. */
export function delFranSokvag(sokvag: string | undefined): Turdel {
  if (sokvag === 'packa') return 'packning'
  if (sokvag === 'rutt') return 'etapper'
  return TURDELAR.find((d) => d.sokvag !== '' && d.sokvag === sokvag)?.del ?? 'oversikt'
}

/** Flikarna som visas i turen: bara de delar som är byggda. */
export const BYGGDA_TURDELAR: readonly TurdelInfo[] = TURDELAR.filter((d) => d.byggd)

/** Vart en adress under turen som inte är en flik leder: en byggd del till sin flik, allt annat till översikten. */
export function malForGammalAdress(turId: string, sokvag: string | undefined): string {
  const del = delFranSokvag(sokvag)
  return turdel(del).byggd ? turdelAdress(turId, del) : turdelAdress(turId, 'oversikt')
}
