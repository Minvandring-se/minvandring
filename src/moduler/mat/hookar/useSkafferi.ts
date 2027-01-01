import { useCallback, useEffect, useState } from 'react'
import { bokningarFranRader, nyttAntal, type Bokning, type Bokningstur } from '@/moduler/mat/logik/skafferi'
import { turportioner } from '@/moduler/mat/logik/mat'
import { nyaPortioner, ratterMedNamn, type Receptfavoriter } from '@/moduler/mat/logik/skafferiratter'
import { lage, lokaltDatum } from '@/moduler/turer'
import { supabase } from '@/lib/supabase'
import type { Receptkoppling, Skafferiratt, Skafferirad } from '@/lib/typer'

/** Ens eget skafferi och ens favoriter. RLS gör att bara ens egna rader kommer tillbaka, även i en delad tur. */
export interface Skafferi {
  rader: Skafferirad[]
  /** Påsarnas id. */
  favoriter: Set<string>
  /** Egna rätter hemma. */
  ratter: Skafferiratt[]
  receptfavoriter: Receptfavoriter
}

export type Skafferilage = Skafferi | null | 'fel'

async function hamtaSkafferi(): Promise<Skafferi | 'fel'> {
  if (!supabase) return 'fel'
  const [rader, favoriter, ratter, receptfavoriter] = await Promise.all([
    supabase.from('skafferi').select('id, matprodukt_id, antal, bast_fore'),
    supabase.from('matfavoriter').select('matprodukt_id'),
    supabase.from('skafferiratter').select('id, namn, portioner, bast_fore, recept_id, receptkatalog_id').order('namn'),
    supabase.from('receptfavoriter').select('recept_id, receptkatalog_id'),
  ])
  if (rader.error || favoriter.error || ratter.error || receptfavoriter.error) return 'fel'
  const stjarnor = receptfavoriter.data as { recept_id: string | null; receptkatalog_id: string | null }[]
  return {
    rader: rader.data as Skafferirad[],
    favoriter: new Set((favoriter.data as { matprodukt_id: string }[]).map((f) => f.matprodukt_id)),
    ratter: ratter.data as Skafferiratt[],
    receptfavoriter: {
      egna: new Set(stjarnor.flatMap((f) => f.recept_id ?? [])),
      katalog: new Set(stjarnor.flatMap((f) => f.receptkatalog_id ?? [])),
    },
  }
}

/** Skafferiet. null medan det hämtas, 'fel' om det inte gick. laddaOm hämtar det igen efter en ändring. */
export function useSkafferi(): { skafferi: Skafferilage; laddaOm: () => Promise<void> } {
  const [skafferi, setSkafferi] = useState<Skafferilage>(null)

  const laddaOm = useCallback(async () => {
    setSkafferi(await hamtaSkafferi())
  }, [])

  useEffect(() => {
    let aktuell = true
    hamtaSkafferi().then((s) => {
      if (aktuell) setSkafferi(s)
    })
    return () => {
      aktuell = false
    }
  }, [])

  return { skafferi, laddaOm }
}

/** Påsarna i ens andra turer: för Senast använda och för det som redan går till andra turer ur skafferiet. */
export interface AndraTurer {
  turer: Bokningstur[]
  /** Påsarna i de andra turerna. */
  pasar: { turId: string; matproduktId: string }[]
  /** Påsarna man själv bär i andra turer som inte är avslutade (maltider.bars_av och ens del med Alla delar), med antal påsar. */
  bokningar: Bokning[]
}

const INGA_ANDRA: AndraTurer = { turer: [], pasar: [], bokningar: [] }

type Turrad = Bokningstur & { reservdagar: number }

async function hamtaAndraTurer(turId: string, userId: string): Promise<AndraTurer> {
  if (!supabase) return INGA_ANDRA
  // RLS (ar_medlem) gör att bara turer man är med i kommer med.
  const [turer, ratter, deltagare] = await Promise.all([
    supabase.from('turer').select('id, avresa, hemkomst, dagar, reservdagar, skapad'),
    supabase.from('ratter').select('id, tur_id, matprodukt_id').neq('tur_id', turId).not('matprodukt_id', 'is', null),
    supabase.from('deltagare').select('id, tur_id, typ, user_id').neq('tur_id', turId),
  ])
  if (turer.error || ratter.error || deltagare.error) return INGA_ANDRA
  const turrader = turer.data as Turrad[]
  const rattrader = ratter.data as { id: string; tur_id: string; matprodukt_id: string }[]
  const deltagarrader = deltagare.data as { id: string; tur_id: string; typ: string; user_id: string | null }[]
  const pasar = rattrader.map((r) => ({ turId: r.tur_id, matproduktId: r.matprodukt_id }))

  const idag = lokaltDatum()
  const aktiva = new Map(turrader.filter((t) => t.id !== turId && lage(t, idag) !== 'tidigare').map((t) => [t.id, t]))
  const mina = deltagarrader.filter((d) => d.user_id === userId && aktiva.has(d.tur_id)).map((d) => d.id)
  if (mina.length === 0) return { turer: turrader, pasar, bokningar: [] }

  // Raderna man själv bär i de andra turerna, också i Hela turen, och rader där var och en bär sin del (Alla delar).
  // Bara påsar kan ligga i skafferiet.
  const minaTurer = [...new Set(deltagarrader.filter((d) => mina.includes(d.id)).map((d) => d.tur_id))]
  const burna = await supabase
    .from('maltider')
    .select('id, tur_id, dag, reservdag, ratt_id, delas, per_tur, alla_delar')
    .or(`bars_av.in.(${mina.join(',')}),and(alla_delar.eq.true,tur_id.in.(${minaTurer.join(',')}))`)
  if (burna.error) return { turer: turrader, pasar, bokningar: [] }
  const pasratt = new Map(rattrader.map((r) => [r.id, r.matprodukt_id]))
  const rader = (burna.data as { id: string; tur_id: string; dag: number | null; reservdag: boolean; ratt_id: string; delas: boolean; per_tur: boolean; alla_delar: boolean }[]).filter((m) => {
    const tur = aktiva.get(m.tur_id)
    // Hela turen har ingen dag och hör alltid till turen.
    return tur && pasratt.has(m.ratt_id) && (m.dag === null || m.dag <= (m.reservdag ? tur.reservdagar : (tur.dagar ?? 0)))
  })
  if (rader.length === 0) return { turer: turrader, pasar, bokningar: [] }

  const [atare, portioner] = await Promise.all([
    supabase.from('maltid_atare').select('maltid_id, deltagare_id').in('maltid_id', rader.map((m) => m.id)),
    supabase.from('matprodukter').select('id, portioner').in('id', [...new Set(rader.map((m) => pasratt.get(m.ratt_id)!))]),
  ])
  if (atare.error || portioner.error) return { turer: turrader, pasar, bokningar: [] }
  const atarePerRad = new Map<string, string[]>()
  for (const a of atare.data as { maltid_id: string; deltagare_id: string }[]) atarePerRad.set(a.maltid_id, [...(atarePerRad.get(a.maltid_id) ?? []), a.deltagare_id])
  const burnaRader = rader.flatMap((m) => {
    // Utan ätare äter alla personer i turen. Hela turen gäller per person och vandringsdag, per person för hela turen eller för hela gruppen.
    const vilka = atarePerRad.get(m.id) ?? deltagarrader.filter((d) => d.tur_id === m.tur_id && d.typ === 'person').map((d) => d.id)
    const alla = m.dag === null ? turportioner(m, vilka.length, aktiva.get(m.tur_id)?.dagar ?? 0) : vilka.length
    const rad = { turId: m.tur_id, matproduktId: pasratt.get(m.ratt_id)! }
    if (!m.alla_delar) return [{ ...rad, portioner: alla }]
    // Med Alla delar bär man bara sin egen del, och bara när man äter raden.
    return vilka.some((v) => mina.includes(v)) ? [{ ...rad, portioner: alla / vilka.length }] : []
  })
  const perPase = new Map((portioner.data as { id: string; portioner: number }[]).map((p) => [p.id, p.portioner]))
  return { turer: turrader, pasar, bokningar: bokningarFranRader(burnaRader, perPase) }
}

/**
 * Ens andra turer, för Senast använda och bokningen ur skafferiet. Går det inte att hämta visas matplanen ändå,
 * utan de uppgifterna.
 */
export function useAndraTurer(turId: string, userId: string | null): AndraTurer {
  const [andra, setAndra] = useState<AndraTurer>(INGA_ANDRA)
  useEffect(() => {
    if (!userId) return
    let aktuell = true
    hamtaAndraTurer(turId, userId).then((a) => {
      if (aktuell) setAndra(a)
    })
    return () => {
      aktuell = false
    }
  }, [turId, userId])
  return andra
}

// ─── Spara ─────────────────────────────────────────────────────────────────
// Funktionerna svarar true när det gick. En ändring som RLS stoppar ger inget fel, bara noll rader,
// så de läser tillbaka raden och räknar.

/** Det som lades till: hur många man har hemma sammanlagt, och hur många av dem som har datumet. */
export interface Tillagt {
  totalt: number
  medDatum: number
  bastFore: string | null
}

/**
 * Lägger påsar i skafferiet. rader är alla rader man har. Finns påsen redan hemma med samma bäst före läggs antalet till
 * (högst 999), annars blir det en egen rad. Svarar null när det inte gick.
 */
export async function laggISkafferi(matproduktId: string, rader: readonly Skafferirad[], antal = 1, bastFore: string | null = null): Promise<Tillagt | null> {
  if (!supabase) return null
  const samma = rader.filter((r) => r.matprodukt_id === matproduktId)
  const befintlig = samma.find((r) => r.bast_fore === bastFore)
  const medDatum = nyttAntal(befintlig?.antal ?? 0, antal)
  const ok = befintlig ? await andraSkafferirad(befintlig.id, { antal: medDatum }) : !(await supabase.from('skafferi').insert({ matprodukt_id: matproduktId, antal: medDatum, bast_fore: bastFore })).error
  return ok ? { totalt: samma.reduce((s, r) => s + (r === befintlig ? 0 : r.antal), medDatum), medDatum, bastFore } : null
}

/**
 * Byter bäst före på en rad. Finns en annan rad av samma sak med det datumet läggs antalen ihop där, och den här raden
 * tas bort. Går det inte att ta bort den får den andra tillbaka sitt antal, så att inget räknas två gånger.
 */
async function bytDatum(
  rad: { id: string; antal: number },
  annan: { id: string; antal: number } | undefined,
  satt: (id: string, andring: { antal?: number; bast_fore?: string | null }) => Promise<boolean>,
  taBort: (id: string) => Promise<boolean>,
  bastFore: string | null,
): Promise<boolean> {
  if (!annan) return satt(rad.id, { bast_fore: bastFore })
  if (!(await satt(annan.id, { antal: nyttAntal(annan.antal, rad.antal) }))) return false
  if (await taBort(rad.id)) return true
  await satt(annan.id, { antal: annan.antal })
  return false
}

/** Byter bäst före på en rad med påsar. Se bytDatum. */
export function bytPasdatum(rad: Skafferirad, rader: readonly Skafferirad[], bastFore: string | null): Promise<boolean> {
  const annan = rader.find((r) => r.id !== rad.id && r.matprodukt_id === rad.matprodukt_id && r.bast_fore === bastFore)
  return bytDatum(rad, annan, andraSkafferirad, taBortUrSkafferi, bastFore)
}

/** Byter bäst före på en egen rätt. Se bytDatum. */
export function bytRattdatum(ratt: Skafferiratt, ratter: readonly Skafferiratt[], bastFore: string | null): Promise<boolean> {
  const annan = ratterMedNamn(ratter, ratt.namn).find((r) => r.id !== ratt.id && r.bast_fore === bastFore)
  return bytDatum(
    { id: ratt.id, antal: ratt.portioner },
    annan && { id: annan.id, antal: annan.portioner },
    (id, { antal, ...resten }) => andraSkafferiratt(id, { ...resten, ...(antal !== undefined && { portioner: antal }) }),
    taBortSkafferiratt,
    bastFore,
  )
}

/** Ändrar antalet eller bäst-före-datumet. null tar bort datumet. */
export async function andraSkafferirad(id: string, andring: { antal?: number; bast_fore?: string | null }): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('skafferi').update(andring).eq('id', id).select('id')
  return !error && data.length === 1
}

export async function taBortUrSkafferi(id: string): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('skafferi').delete().eq('id', id).select('id')
  return !error && data.length === 1
}

/** Gör påsen till en favorit eller tar bort stjärnan. */
export async function sattFavorit(matproduktId: string, favorit: boolean): Promise<boolean> {
  if (!supabase) return false
  if (favorit) {
    // Redan en favorit, till exempel från en annan flik, räknas som att det gick.
    const { error } = await supabase.from('matfavoriter').upsert({ matprodukt_id: matproduktId }, { onConflict: 'user_id,matprodukt_id', ignoreDuplicates: true })
    return !error
  }
  const { error } = await supabase.from('matfavoriter').delete().eq('matprodukt_id', matproduktId)
  return !error
}

// ─── Egna rätter hemma ─────────────────────────────────────────────────────

/**
 * Lägger portioner av en egen rätt i skafferiet. Finns en rätt med samma namn och bäst före hemma läggs portionerna till
 * (högst 999) och en ny koppling till ett recept ersätter den gamla, annars blir det en egen rad. Svarar null när det
 * inte gick.
 */
export async function laggRattISkafferi(namn: string, ratter: readonly Skafferiratt[], portioner: number, bastFore: string | null, koppling: Receptkoppling | null): Promise<Tillagt | null> {
  if (!supabase) return null
  const recept = koppling ? { recept_id: null, receptkatalog_id: null, ...koppling } : {}
  const samma = ratterMedNamn(ratter, namn)
  const befintlig = samma.find((r) => r.bast_fore === bastFore)
  const medDatum = nyaPortioner(befintlig?.portioner ?? 0, portioner)
  const ok = befintlig
    ? await andraSkafferiratt(befintlig.id, { portioner: medDatum, ...recept })
    : !(await supabase.from('skafferiratter').insert({ namn: namn.trim(), portioner: medDatum, bast_fore: bastFore, ...recept })).error
  return ok ? { totalt: samma.reduce((s, r) => s + (r === befintlig ? 0 : r.portioner), medDatum), medDatum, bastFore } : null
}

/** Ändrar portionerna eller bäst-före-datumet på en rätt hemma. null tar bort datumet. */
export async function andraSkafferiratt(
  id: string,
  andring: { portioner?: number; bast_fore?: string | null; recept_id?: string | null; receptkatalog_id?: string | null },
): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('skafferiratter').update(andring).eq('id', id).select('id')
  return !error && data.length === 1
}

export async function taBortSkafferiratt(id: string): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('skafferiratter').delete().eq('id', id).select('id')
  return !error && data.length === 1
}

/** Sätter eller tar bort stjärnan på ett eget recept eller ett av MinVandrings recept. */
export async function sattReceptfavorit(koppling: Receptkoppling, favorit: boolean): Promise<boolean> {
  if (!supabase) return false
  const [kolumn, id] = 'recept_id' in koppling ? (['recept_id', koppling.recept_id] as const) : (['receptkatalog_id', koppling.receptkatalog_id] as const)
  if (favorit) {
    const { error } = await supabase.from('receptfavoriter').insert({ recept_id: null, receptkatalog_id: null, ...koppling })
    // Redan en favorit, till exempel från en annan flik, räknas som att det gick (unik nyckel, 23505).
    return !error || error.code === '23505'
  }
  const { error } = await supabase.from('receptfavoriter').delete().eq(kolumn, id)
  return !error
}
