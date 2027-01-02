import { useCallback, useEffect, useRef, useState } from 'react'
import type { NyPackrad } from '@/moduler/packning/logik/packlista'
import { sattKoppling, sparaKopplingar } from '@/moduler/packning/hookar/kopplingar'
import type { Koppling } from '@/moduler/packning/logik/sakensTurer'
import type { NyaRader, Vemandring } from '@/moduler/packning/logik/behov'
import { RADEN_FINNS_INTE } from '@/moduler/packning/logik/bockar'
import type { Byte, Modell } from '@/moduler/packning/logik/byt'
import type { Radandring, Sakandring } from '@/moduler/packning/logik/radandring'
import { useHamtaIgen, useProvaIgen } from '@/hooks/useUppkopplad'
import { RESERV_MS } from '@/lib/hamtaMedReserv'
import { samla } from '@/lib/samla'
import { hamtaOchMinns, senastSett } from '@/lib/senastSett'
import { lyssnaPaTuren } from '@/lib/turkanal'
import { lasTur, sparaDel, telefonen } from '@/lib/utanNat'
import { supabase } from '@/lib/supabase'
import type { Forradssak, PackradRad, PackstatusRad } from '@/lib/typer'
import type { SakVarden } from '@/moduler/utrustning'

export interface Packlista {
  rader: PackradRad[]
  status: PackstatusRad[]
}

export type Packlage =
  | { lage: 'laddar' }
  | { lage: 'fel' }
  /** hamtad är när hämtningen började (performance.now()), så att en nyare bock inte skrivs över av den. */
  | {
      lage: 'klar'
      lista: Packlista
      hamtad: number
      /** När listan sparades på telefonen, när det är den kopian som visas. */
      sparad: string | null
    }

/** Det som skiljer två storlekar av samma modell åt. */
const VERSION = 'produkter(version, underkategori, egenskaper)'
const RAD = `id, tur_id, namn, kategori, underkategori, produkt_id, antal, vikt_g, typ, bars_av, alla, gemensam, dubblett_ok, med, notering, sortering, storlek, ${VERSION}`
const STATUS = `packrad_id, deltagare_id, tur_id, packad, namn, vikt_g, produkt_id, behovs_inte, ${VERSION}`

/** Turens rader och allas bockar och egna modeller, eller null när det inte gick att hämta. */
export async function hamtaPacklista(turId: string): Promise<Packlista | null> {
  if (!supabase) return null
  const [rader, status] = await Promise.all([
    supabase.from('packrader').select(RAD).eq('tur_id', turId),
    supabase.from('packstatus').select(STATUS).eq('tur_id', turId),
  ])
  if (rader.error || status.error) return null
  return { rader: rader.data as unknown as PackradRad[], status: status.data as unknown as PackstatusRad[] }
}

/** Packlistan som ligger på telefonen. hamtad är 0, så att det man bockar av alltid gäller före den. */
function sparat(anvandarId: string, turId: string): Packlage | null {
  const l = lasTur(telefonen(), anvandarId, turId)?.lista
  return l ? { lage: 'klar', lista: { rader: l.rader, status: l.status }, hamtad: 0, sparad: l.hamtad } : null
}

/**
 * Turens packlista. Hämtas igen när någon i turen ändrar eller tar bort en rad eller en bock och när man kommer
 * tillbaka till appen, så att alla ser samma lista. Många
 * ändringar i följd ger en hämtning. laddaOm hämtar allt igen efter en egen ändring.
 *
 * Listan sparas på telefonen när turen är sparad där (TurRam). Utan nät visas den kopian, och appen provar igen tills
 * den når databasen. Visar turens ram redan sin kopia (turenSparad) väntar listan inte på nätet en gång till.
 */
export function usePacklista(turId: string, anvandarId: string, turenSparad = false): { lage: Packlage; laddaOm: () => Promise<void> } {
  // Det man såg senast visas direkt, medan listan hämtas igen.
  const minnesnyckel = `packlista:${turId}`
  const [lage, setLage] = useState<Packlage>(() => {
    const sett = senastSett<{ lista: Packlista; hamtad: number }>(minnesnyckel)
    return sett ? { lage: 'klar', ...sett, sparad: null } : { lage: 'laddar' }
  })

  // Hämtningarna numreras i den ordning de började. De kan bli klara i en annan ordning, och en äldre får aldrig skriva
  // över en nyare som redan visas.
  const nummer = useRef({ senaste: 0, visad: 0 })
  // Bara läget när listan öppnas spelar roll.
  const kopiaDirekt = useRef(turenSparad)

  const hamta = useCallback(
    async (bakgrund: boolean) => {
      const n = nummer.current
      const min = ++n.senaste
      const hamtad = performance.now()
      const svar = await hamtaOchMinns(minnesnyckel, async () => {
        const nyLista = await hamtaPacklista(turId)
        return nyLista && { lista: nyLista, hamtad }
      })
      if (min <= n.visad) return
      n.visad = min
      // Går en hämtning i bakgrunden inte fram står listan kvar som den är.
      if (svar) {
        const { lista } = svar
        sparaDel(telefonen(), anvandarId, turId, { lista: { ...lista, hamtad: new Date().toISOString() } })
        setLage({ lage: 'klar', lista, hamtad, sparad: null })
        return
      }
      setLage((forut) => (forut.lage === 'klar' && (bakgrund || forut.sparad) ? forut : (sparat(anvandarId, turId) ?? { lage: 'fel' })))
    },
    [turId, anvandarId, minnesnyckel],
  )
  const laddaOm = useCallback(() => hamta(false), [hamta])
  const iBakgrunden = useCallback(() => void hamta(true), [hamta])
  const visade = useRef<readonly PackradRad[]>([])
  useEffect(() => {
    visade.current = lage.lage === 'klar' ? lage.lista.rader : []
  }, [lage])

  useEffect(() => {
    const n = nummer.current
    queueMicrotask(() => void hamta(false))
    // På ett långsamt nät visas det sparade tills svaret kommer.
    const reserv = window.setTimeout(() => setLage((forut) => (forut.lage === 'laddar' ? (sparat(anvandarId, turId) ?? forut) : forut)), navigator.onLine && !kopiaDirekt.current ? RESERV_MS : 0)
    const andring = samla(() => void hamta(true))
    const visas = (id: unknown) => visade.current.some((r) => r.id === id)
    const sluta = lyssnaPaTuren(
      'packlista',
      turId,
      [
        { tabell: 'packrader', visas: (n) => visas(n.id) },
        { tabell: 'packstatus', visas: (n) => visas(n.packrad_id) },
      ],
      andring.anropa,
    )
    return () => {
      // En hämtning som är på väg hör till turen man lämnade.
      n.visad = n.senaste
      window.clearTimeout(reserv)
      andring.avbryt()
      sluta()
    }
  }, [turId, anvandarId, hamta])

  const visarKopia = lage.lage === 'klar' && lage.sparad !== null
  useProvaIgen(visarKopia, iBakgrunden)
  useHamtaIgen(iBakgrunden, !visarKopia)

  return { lage, laddaOm }
}

const SAK = `id, produkt_id, namn, kategori, underkategori, antal, vikt_g, typ, notering, storlek, ${VERSION}`

/** En av ens egna saker i förrådet, eller null när den inte gick att hämta. */
export async function hamtaSak(id: string): Promise<Forradssak | null> {
  if (!supabase) return null
  const { data } = await supabase.from('forradssaker').select(SAK).eq('id', id).maybeSingle()
  return data as unknown as Forradssak | null
}

/** Ens eget förråd, för att lägga till saker i packlistan. null medan det hämtas, 'fel' om det inte gick. */
export function useMittForrad(): { saker: Forradssak[] | null | 'fel'; forsokIgen: () => void } {
  const [saker, setSaker] = useState<Forradssak[] | null | 'fel'>(null)
  const [omgang, setOmgang] = useState(0)
  useEffect(() => {
    let aktuell = true
    supabase
      ?.from('forradssaker')
      .select(SAK)
      .order('namn')
      .then(({ data, error }) => {
        if (aktuell) setSaker(error ? 'fel' : ((data as unknown as Forradssak[] | null) ?? []))
      })
    return () => {
      aktuell = false
    }
  }, [omgang])
  return { saker, forsokIgen: () => setOmgang((n) => n + 1) }
}

export async function laggTillPackrader(rader: NyPackrad[]): Promise<boolean> {
  if (!supabase || rader.length === 0) return false
  const { error } = await supabase.from('packrader').insert(rader)
  return !error
}

/**
 * Lägger till raderna och sedan min egen modell på dem alla har var sin av. Går bara modellerna fel ligger raderna kvar
 * i listan, så att ett nytt försök inte lägger dem dubbelt, och svaret är 'utan-modell'.
 */
export async function laggTillNyaRader({ rader, modeller, kopplingar }: NyaRader): Promise<'ok' | 'fel' | 'utan-modell'> {
  if (!(await laggTillPackrader(rader))) return 'fel'
  if (modeller.length > 0) {
    const { error } = (await supabase?.from('packstatus').insert(modeller)) ?? { error: true }
    if (error) return 'utan-modell'
  }
  await sparaKopplingar(kopplingar)
  return 'ok'
}

/**
 * Sparar ändringen från radens panel. Modellen sparas först, eftersom den inte syns förrän raden är något alla har var
 * sin av: går raden sedan inte att spara är allt som förut.
 */
export async function sparaVemandring(radId: string, { andring, modell }: { andring: Vemandring; modell: Modell | null }): Promise<boolean> {
  if (modell && !(await sparaEgenModell(modell))) return false
  return andraPackrad(radId, andring)
}

export async function taBortPackrad(id: string): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.from('packrader').delete().eq('id', id)
  return !error
}

/**
 * Bocken för en deltagare på en rad. Skapar raden i packstatus om den inte finns. Har någon tagit bort saken under
 * tiden finns inget att bocka av, och det är inget fel.
 */
export async function satPackad(rad: PackradRad, deltagareId: string, packad: boolean): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase
    .from('packstatus')
    .upsert({ packrad_id: rad.id, deltagare_id: deltagareId, tur_id: rad.tur_id, packad }, { onConflict: 'packrad_id,deltagare_id' })
  return !error || error.code === RADEN_FINNS_INTE
}

/** Ens egen modell på en rad som alla ska ha, med bocken i samma rad. */
async function sparaEgenModell(modell: Modell): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.from('packstatus').upsert({ ...modell, behovs_inte: false }, { onConflict: 'packrad_id,deltagare_id' })
  return !error
}

/** Behövs inte för mig, eller ångra det, på en rad alla har var sin av. Min egen modell och bocken försvinner. Fungerar även för läsare. */
export async function sattBehovsInte(rad: Pick<PackradRad, 'id' | 'tur_id'>, deltagareId: string, behovsInte: boolean): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase
    .from('packstatus')
    .upsert({ packrad_id: rad.id, deltagare_id: deltagareId, tur_id: rad.tur_id, packad: false, namn: null, vikt_g: null, produkt_id: null, behovs_inte: behovsInte }, { onConflict: 'packrad_id,deltagare_id' })
  return !error
}

/**
 * Lägger in det egna från en packlista: mina val på gruppens rader först, sedan raderna som läggs till hos mig. Går bara
 * det sista fel är svaret 'delvis', och valen ligger kvar.
 */
export async function laggInMinLista(modeller: readonly Modell[], valkopplingar: readonly Koppling[], nya: NyaRader): Promise<'ok' | 'fel' | 'delvis'> {
  if (!supabase) return 'fel'
  if (modeller.length > 0) {
    const { error } = await supabase.from('packstatus').upsert(modeller.map((m) => ({ ...m, behovs_inte: false })), { onConflict: 'packrad_id,deltagare_id' })
    if (error) return 'fel'
    await sparaKopplingar(valkopplingar)
  }
  if (nya.rader.length === 0) return 'ok'
  return (await laggTillNyaRader(nya)) === 'fel' ? (modeller.length > 0 ? 'delvis' : 'fel') : 'ok'
}

/** Ändrar en rad i listan: namn, sort, antal, vikt, vem som tar med den eller modellen. Bara ägare och redigerare (RLS). */
export async function andraPackrad(id: string, andring: Radandring & Partial<Pick<PackradRad, 'produkt_id'>>): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('packrader').update(andring).eq('id', id).select('id')
  return !error && (data?.length ?? 0) === 1
}

/**
 * Sparar ett byte, eller ger tillbaka läget före. Bocken och raden sparas var för sig. Bocken tas bort först, så att en
 * ny sak aldrig står som packad, och går bytet sedan inte att spara sätts den tillbaka.
 */
export async function sparaByte(byte: Byte, deltagareId: string): Promise<boolean> {
  const ok = await sparaSaken(byte, deltagareId)
  // Kopplingen sist: databasen tar bort den gamla när raden blir en annan sak.
  if (ok) await sattKoppling(byte.typ === 'rad' ? byte.rad : { id: byte.modell.packrad_id, tur_id: byte.modell.tur_id }, byte.sakId)
  return ok
}

async function sparaSaken(byte: Byte, deltagareId: string): Promise<boolean> {
  if (byte.typ === 'modell') return sparaEgenModell(byte.modell)
  const { rad, andring, packad } = byte
  if (packad.fore && !(await satPackad(rad, deltagareId, false))) return false
  if (!(await andraPackrad(rad.id, andring))) {
    if (packad.fore) await satPackad(rad, deltagareId, true)
    return false
  }
  return packad.efter ? satPackad(rad, deltagareId, true) : true
}

/** Sparar en ny egen sak också i ens förråd (Spara också i Mitt förråd), och minns att raden är den. Förrådet är personligt (RLS). */
export async function sparaIForradet(varden: SakVarden, rad: { id: string; tur_id: string }): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('forradssaker').insert({ ...varden, produkt_id: null }).select('id').single()
  if (error) return false
  await sattKoppling(rad, (data as { id: string }).id)
  return true
}

/** Sparar nya saker i ens förråd, alla eller ingen. Id:na är bestämda i förväg, så ett nytt försök lägger inte dit dem igen. */
export async function sparaNyaSaker(saker: readonly Forradssak[]): Promise<boolean> {
  if (!supabase) return false
  const rader = saker.map(({ id, produkt_id, namn, kategori, underkategori, antal, vikt_g, typ, notering, storlek }) => ({ id, produkt_id, namn, kategori, underkategori, antal, vikt_g, typ, notering, storlek: storlek ?? null }))
  const { error } = await supabase.from('forradssaker').upsert(rader)
  return !error
}

/**
 * Sparar radens ändring och ger min sak i förrådet samma namn och vikt. Förrådet först: databasen behåller kopplingen när
 * raden heter som saken. Kopplingen sparas om sist, så att raden räknas som orörd nästa gång turen kopieras.
 */
export async function sparaRadOchSak(rad: Pick<PackradRad, 'id' | 'tur_id'>, sakId: string, sak: Sakandring, sparaRaden: () => Promise<boolean>): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('forradssaker').update(sak).eq('id', sakId).select('id')
  if (error || (data?.length ?? 0) !== 1 || !(await sparaRaden())) return false
  await sattKoppling(rad, sakId)
  return true
}

/** Tar på sig en gemensam rad som ingen bär, eller släpper en rad man själv bär. Fungerar även för läsare. */
export async function taMedGemensam(radId: string, ta: boolean): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.rpc('ta_med_gemensam', { rad: radId, ta })
  return !error
}

/** Sätter eller tar bort (null) gränsen för hur mycket någon vill bära: sin egen, eller en hunds eller någons utan konto. */
export async function sattViktgrans(deltagareId: string, kg: number | null): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.rpc('satt_viktgrans', { d: deltagareId, kg })
  return !error && data === true
}

/** Svaret att alla rader av samma sort behövs. */
export async function dubbletterBehovs(radIds: string[]): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.from('packrader').update({ dubblett_ok: true }).in('id', radIds)
  return !error
}
