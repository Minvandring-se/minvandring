// Menyns delar, samlade på ett ställe. Ny tur ligger alltid i menyn: överst på dator och i mitten i mobil.
// Resten ligger som flikar överst på sidan den hör till (UNDERSIDOR), och Inställningar nås från profilbilden.

export type Sida = 'hem' | 'turer' | 'matplanering' | 'forrad' | 'vanner' | 'installningar' | 'dagbok' | 'statistik'

export interface Menysida {
  sida: Sida
  namn: string
  /** Sökvägen, utan å, ä och ö. */
  till: string
  /** En mening om vad sidan blir, för sidor som inte är byggda. De visar "Kommer snart" och står inte i menyn. */
  blir?: string
}

export const SIDOR: Record<Sida, Menysida> = {
  hem: { sida: 'hem', namn: 'Hem', till: '/hem' },
  turer: { sida: 'turer', namn: 'Mina turer', till: '/turer' },
  matplanering: { sida: 'matplanering', namn: 'Matplanering', till: '/matplanering' },
  forrad: { sida: 'forrad', namn: 'Mitt förråd', till: '/forrad' },
  vanner: { sida: 'vanner', namn: 'Vänner', till: '/vanner' },
  installningar: { sida: 'installningar', namn: 'Inställningar', till: '/installningar' },
  dagbok: { sida: 'dagbok', namn: 'Dagbok', till: '/dagbok', blir: 'En tidslinje per tur med anteckningar och bilder från varje dag.' },
  statistik: {
    sida: 'statistik',
    namn: 'Statistik',
    till: '/statistik',
    blir: 'Era turer och er utrustning över tid: kilometer, nätter ute och vad som faktiskt används.',
  },
}

/** Sidorna i menyn, i ordning. Sidomenyn på dator visar alla. */
export const MENY: readonly Sida[] = ['hem', 'turer', 'matplanering', 'forrad', 'vanner']

/** Bottenmenyn i mobil: två sidor på var sida om Ny tur. Vänner nås från ikonen överst. */
export const BOTTENMENY: readonly { sida: Sida; kort: string }[] = [
  { sida: 'hem', kort: 'Hem' },
  { sida: 'turer', kort: 'Turer' },
  { sida: 'matplanering', kort: 'Mat' },
  { sida: 'forrad', kort: 'Förråd' },
]

/** En del av en sida i menyn, till exempel Sparade listor under Mitt förråd. */
export interface Undersida {
  namn: string
  /** Sökvägen, utan å, ä och ö. Den första delen har samma sökväg som sidan. */
  till: string
}

/** Sidor som har flera delar. De står som en flikrad överst på delarna (Sidflikar) och inte i menyn. */
export const UNDERSIDOR: Partial<Record<Sida, readonly Undersida[]>> = {
  turer: [
    { namn: 'Turer', till: '/turer' },
    { namn: 'Kom ihåg', till: '/kom-ihag' },
  ],
  matplanering: [
    { namn: 'Mina matplaner', till: '/matplanering' },
    { namn: 'Matkatalog', till: '/matplanering/katalog' },
    { namn: 'Recept', till: '/matplanering/recept' },
    { namn: 'Skafferi', till: '/matplanering/skafferi' },
    { namn: 'Tips', till: '/matplanering/tips' },
  ],
  forrad: [
    { namn: 'Mina saker', till: '/forrad' },
    { namn: 'Sparade listor', till: '/packlistor' },
    { namn: 'Katalog', till: '/utrustning' },
  ],
}

/** Vilken sida en adress hör till, för att markera rätt rad i menyn. Turens sidor hör till Mina turer, och delarna till sin sida. */
export function aktivSida(pathname: string): Sida | null {
  const sokvag = pathname.replace(/\/+$/, '') || '/'
  if (sokvag === '/turer' || sokvag.startsWith('/tur/')) return 'turer'
  const sida = Object.values(SIDOR).find((s) => s.till === sokvag)?.sida
  if (sida) return sida
  const del = aktivUndersida(sokvag)
  const med = del ? (Object.keys(UNDERSIDOR) as Sida[]).find((s) => UNDERSIDOR[s]!.some((u) => u.till === del)) : undefined
  if (med) return med
  // En sida under en sida utan delar hör till sidan och får appens ram. Sidor med delar känner bara igen sina delar.
  return Object.values(SIDOR).find((s) => s.till !== '/' && !UNDERSIDOR[s.sida] && sokvag.startsWith(`${s.till}/`))?.sida ?? null
}

/** Vilken del av en sida en adress är. null när adressen inte är en av delarna. */
export function aktivUndersida(pathname: string): string | null {
  const sokvag = pathname.replace(/\/+$/, '') || '/'
  const delar = Object.values(UNDERSIDOR).flatMap((d) => d!.map((u) => u.till))
  if (delar.includes(sokvag)) return sokvag
  // En sida under en del, till exempel en artikel under Tips eller en packlista, hör till delen. Inte under sidan själv (/matplanering).
  const sidor = new Set(Object.values(SIDOR).map((s) => s.till))
  return delar.find((till) => !sidor.has(till) && sokvag.startsWith(`${till}/`)) ?? null
}
