import { useCallback, useEffect, useMemo, useState } from 'react'
import { useHamtad } from '@/hooks/useHamtad'
import { barkolumner, bararval, dagIDatabasen, iHelaTuren, ingredienserTillDatabasen, paDagar, pasnamn, turkolumner, turlage, type TolkadIngrediens, type Turlage } from '@/moduler/mat/logik/mat'
import type { Kopierad } from '@/moduler/mat/logik/kopieraDag'
import { supabase } from '@/lib/supabase'
import { laddaVanligaIngredienser } from '@/moduler/mat/hookar/useVanligaIngredienser'
import { vanligMedNamn } from '@/moduler/mat/logik/vanligaIngredienser'
import type { Deltagare, Ingrediens, InkopKlart, Inkopsvara, Kostbehov, Livsmedel, Maltid, Maltidsrad, Matatare, Matprodukt, Ratt, Turmatrad, Vara, Varukatalogvara } from '@/lib/typer'

/** Allt i turens matplan. Påsarna är de som turens rätter pekar på. */
export interface Matplan {
  ratter: Ratt[]
  ingredienser: Ingrediens[]
  varor: Vara[]
  maltider: Maltidsrad[]
  /** Hela turen: snacks, fika och basvaror som inte hör till en måltid. */
  turmat: Turmatrad[]
  /** Vem som äter raderna. Inga rader för en måltid: alla äter. */
  atare: Matatare[]
  /** Bockarna i inköpslistan: vem som har köpt vad och vem som tar med det hemifrån. */
  klart: InkopKlart[]
  /** Varorna som har lagts till i inköpslistan för hand. */
  handvaror: Inkopsvara[]
  pasar: Map<string, Matprodukt>
  /** Varorna i varukatalogen som turens varor valdes från, för allergenerna i egna rätter. */
  varukatalog: Map<string, Varukatalogvara>
  /**
   * Livsmedel som en vara utan koppling heter likadant som (med små bokstäver), som när man väljer ett förslag. Ger
   * varningar för det livsmedlet innehåller.
   */
  /**
   * Livsmedlen som varor utan koppling heter likadant som, eller som en vanlig ingrediens med varans namn pekar på
   * ("Ägg"), efter varans namn med små bokstäver. laktosfri gäller en vanlig ingrediens som laktosfri mjölk.
   */
  livsmedel?: Map<string, Pick<Livsmedel, 'namn' | 'grupp' | 'allergener' | 'fler_allergener'> & { laktosfri?: boolean }>
  kostbehov: Kostbehov[]
  /** Deltagarna med matandel och hundmat, för vikten per person. */
  matdeltagare: Deltagare[]
}

export type Matlage = { lage: 'laddar' } | { lage: 'fel' } | { lage: 'klar'; plan: Matplan }

const MATPRODUKT = 'id, marke, namn, andra_namn, svenskt_namn, maltid, torkning, vikt_torr_g, portioner, kcal, protein_g, fett_g, kolhydrater_g, vatten_ml, tillagning_vatten, tillagning_min, vegetarisk, vegansk, glutenfri, laktosfri, allergener, spar, fler_allergener, pris_sek_ca, pris_kalla, kalla, kontrollerad'

async function hamtaMatplan(turId: string): Promise<Matplan | null> {
  if (!supabase) return null
  const [ratter, ingredienser, varor, maltider, deltagare, atare, klart, handvaror] = await Promise.all([
    supabase.from('ratter').select('id, namn, matprodukt_id, ansvarig, klart').eq('tur_id', turId).order('namn'),
    supabase.from('ingredienser').select('id, ratt_id, vara_id, mangd, enhet, gram_per_portion').eq('tur_id', turId),
    supabase.from('varor').select('id, namn, kcal_per_100g, protein_per_100g, extra_g, varifran, ansvarig, klart, avdelning, varukatalog_id').eq('tur_id', turId).order('namn'),
    supabase.from('maltider').select('id, dag, reservdag, maltid, ratt_id, sortering, bars_av, alla_delar, delas, per_tur').eq('tur_id', turId).order('sortering'),
    supabase.from('deltagare').select('id, typ, matandel, hundmat_per_dag_g').eq('tur_id', turId),
    supabase.from('maltid_atare').select('maltid_id, deltagare_id').eq('tur_id', turId),
    supabase.from('inkop_klart').select('deltagare_id, vara_id, ratt_id, mangd, hemifran').eq('tur_id', turId),
    supabase.from('inkopsvaror').select('id, namn, mangd, avdelning, kopare, klar, hemifran').eq('tur_id', turId).order('skapad'),
  ])
  if (ratter.error || ingredienser.error || varor.error || maltider.error || deltagare.error || atare.error || klart.error || handvaror.error) return null

  const rattrader = ratter.data as Ratt[]
  const maltidsrader = maltider.data as (Omit<Maltidsrad, 'dag' | 'maltid'> & { dag: number | null; reservdag: boolean; maltid: string; delas: boolean; per_tur: boolean })[]
  const deltagarrader = deltagare.data as { id: string; typ: 'person' | 'hund'; matandel: number | null; hundmat_per_dag_g: number | null }[]
  const pasIds = [...new Set(rattrader.map((r) => r.matprodukt_id).filter((id): id is string => id !== null))]
  const varukatalogIds = [...new Set((varor.data as Vara[]).map((v) => v.varukatalog_id).filter((id): id is string => !!id))]
  const utanKoppling = [...new Set((varor.data as Vara[]).filter((v) => !v.varukatalog_id).map((v) => v.namn))]
  // En vanlig ingrediens ("Ägg") har sitt livsmedel ("Ägg rått") för allergenerna. Går listan inte att läsa blir
  // varorna okända som förut.
  const vanliga = await laddaVanligaIngredienser().catch(() => [])
  const varorsVanliga = utanKoppling.flatMap((namn) => {
    const v = vanligMedNamn(vanliga, namn)
    return v ? [{ namn: namn.toLowerCase(), v }] : []
  })
  const [pasar, kostbehov, katalogvaror, livsmedel, vanligaLivsmedel] = await Promise.all([
    pasIds.length ? supabase.from('matprodukter').select(MATPRODUKT).in('id', pasIds) : Promise.resolve({ data: [], error: null }),
    // Turens egna rader, annars profilens om personen inte har dolt dem i turen.
    supabase.rpc('kostbehov_i_tur', { tur: turId }),
    varukatalogIds.length ? supabase.from('varukatalog').select('*').in('id', varukatalogIds) : Promise.resolve({ data: [], error: null }),
    utanKoppling.length ? supabase.from('livsmedel').select('namn, grupp, allergener, fler_allergener').in('namn', utanKoppling) : Promise.resolve({ data: [], error: null }),
    varorsVanliga.length
      ? supabase.from('livsmedel').select('nummer, namn, grupp, allergener, fler_allergener').in('nummer', [...new Set(varorsVanliga.map((x) => x.v.livsmedel))])
      : Promise.resolve({ data: [], error: null }),
  ])
  const perNummer = new Map(vanligaLivsmedel.error ? [] : (vanligaLivsmedel.data as (Pick<Livsmedel, 'namn' | 'grupp' | 'allergener' | 'fler_allergener'> & { nummer: number })[]).map((l) => [l.nummer, l]))
  if (pasar.error || kostbehov.error || katalogvaror.error) return null

  return {
    ratter: rattrader,
    // Postgres numeric kommer som text.
    ingredienser: (ingredienser.data as Ingrediens[]).map((i) => ({ ...i, mangd: i.mangd === null ? null : Number(i.mangd) })),
    varor: varor.data as Vara[],
    maltider: paDagar(maltidsrader).map(({ delas: _d, per_tur: _p, ...m }) => m),
    turmat: iHelaTuren(maltidsrader),
    atare: atare.data as Matatare[],
    klart: klart.data as InkopKlart[],
    handvaror: handvaror.data as Inkopsvara[],
    pasar: new Map((pasar.data as Matprodukt[]).map((p) => [p.id, p])),
    varukatalog: new Map((katalogvaror.data as Varukatalogvara[]).map((v) => [v.id, v])),
    // Går livsmedlen inte att hämta blir varorna okända, som förut.
    livsmedel: new Map([
      ...varorsVanliga.flatMap(({ namn, v }) => {
        const l = perNummer.get(v.livsmedel)
        return l ? [[namn, { namn: l.namn, grupp: l.grupp, allergener: l.allergener, fler_allergener: l.fler_allergener, laktosfri: v.laktosfri }] as const] : []
      }),
      // Ett livsmedel som heter exakt som varan går före.
      ...(livsmedel.error ? [] : (livsmedel.data as Pick<Livsmedel, 'namn' | 'grupp' | 'allergener' | 'fler_allergener'>[]).map((l) => [l.namn.toLowerCase(), l] as const)),
    ]),
    kostbehov: kostbehov.data as Kostbehov[],
    matdeltagare: deltagarrader.map((d) => ({ id: d.id, typ: d.typ, matandel: d.matandel, hundmatPerDagG: d.hundmat_per_dag_g })),
  }
}

/** Turens matplan. Hämtas igen när man kommer tillbaka till appen. laddaOm hämtar allt igen efter en egen ändring. */
export function useMatplan(turId: string): { lage: Matlage; laddaOm: () => Promise<void> } {
  const { lage, laddaOm } = useHamtad(useCallback(() => hamtaMatplan(turId), [turId]), `matplan:${turId}`)
  return { lage: useMemo(() => (lage.lage === 'klar' ? { lage: 'klar', plan: lage.data } : lage), [lage]), laddaOm }
}

/** Hela matkatalogen, hämtad när man väljer en rätt. null medan den hämtas, 'fel' om det inte gick. */
export function useMatkatalog(): { katalog: Matprodukt[] | null | 'fel'; forsokIgen: () => void } {
  const [katalog, setKatalog] = useState<Matprodukt[] | null | 'fel'>(null)
  // Räknas upp av Försök igen, så att katalogen hämtas igen.
  const [omgang, setOmgang] = useState(0)
  useEffect(() => {
    if (!supabase) return
    let aktuell = true
    supabase
      .from('matprodukter')
      .select(MATPRODUKT)
      .order('marke')
      .order('namn')
      .then(({ data, error }) => {
        if (aktuell) setKatalog(error ? 'fel' : (data as Matprodukt[]))
      })
    return () => {
      aktuell = false
    }
  }, [omgang])
  const forsokIgen = useCallback(() => {
    setKatalog(null)
    setOmgang((n) => n + 1)
  }, [])
  return { katalog, forsokIgen }
}

// ─── Spara ─────────────────────────────────────────────────────────────────
// Funktionerna svarar true när det gick. Databasen avgör vem som får ändra (RLS). En ändring eller borttagning som
// RLS stoppar ger inget fel, bara noll rader, så de funktionerna läser tillbaka raderna och räknar dem.

/**
 * Lägger tillbaka en rad som just togs bort, med samma id, plats, bärare och ätare, för Ångra. Ätarna försvann med raden,
 * så de läggs in igen.
 */
export async function aterstallRad(turId: string, rad: Maltidsrad, atare: readonly string[]): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase
    .from('maltider')
    .insert({ id: rad.id, tur_id: turId, ...dagIDatabasen(rad.dag), maltid: rad.maltid, ratt_id: rad.ratt_id, sortering: rad.sortering, ...barkolumner(bararval(rad)) })
  if (error) return false
  if (atare.length === 0) return true
  const svar = await supabase.from('maltid_atare').insert(atare.map((deltagare_id) => ({ tur_id: turId, maltid_id: rad.id, deltagare_id })))
  return !svar.error
}

/** Lägger tillbaka en sak i Hela turen som just togs bort, med samma id, bärare, mängd och ätare, för Ångra. */
export async function aterstallTurrad(turId: string, rad: Turmatrad, atare: readonly string[]): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase
    .from('maltider')
    .insert({ id: rad.id, tur_id: turId, dag: null, reservdag: false, maltid: 'turen', ratt_id: rad.ratt_id, sortering: rad.sortering, ...barkolumner(bararval(rad)), ...turkolumner(turlage(rad)) })
  if (error) return false
  if (atare.length === 0) return true
  const svar = await supabase.from('maltid_atare').insert(atare.map((deltagare_id) => ({ tur_id: turId, maltid_id: rad.id, deltagare_id })))
  return !svar.error
}

/**
 * Lägger en rätt som redan finns i turen i en måltid, sist. Med barsAv bärs raden av den deltagaren, eller med
 * ALLA_DELAR av var och en som äter. Svarar med den nya radens id, eller null när det inte gick.
 */
export async function laggIMaltid(turId: string, rattId: string, dag: number, maltid: Maltid, sortering: number, barsAv: string | null = null): Promise<string | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('maltider')
    .insert({ tur_id: turId, ...dagIDatabasen(dag), maltid, ratt_id: rattId, sortering, ...barkolumner(barsAv) })
    .select('id')
    .single()
  return error ? null : (data.id as string)
}

/**
 * Rätten för en påse ur katalogen i turen. Den skapas första gången påsen används i turen. Svarar med rättens id, eller
 * null när det inte gick.
 */
export async function rattForPase(turId: string, pase: Matprodukt, befintlig: Ratt | undefined): Promise<string | null> {
  if (befintlig) return befintlig.id
  if (!supabase) return null
  const { data, error } = await supabase.from('ratter').insert({ tur_id: turId, namn: pasnamn(pase), matprodukt_id: pase.id }).select('id').single()
  return error ? null : (data.id as string)
}

/** Raden i matplanen för en rätt som just har sparats med en måltid (spara_egen_ratt), eller null. */
export async function radForNyRatt(rattId: string): Promise<string | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('maltider').select('id').eq('ratt_id', rattId).limit(1)
  return error || data.length === 0 ? null : (data[0].id as string)
}

/**
 * Väljer vem som bär raderna: en deltagare, ALLA_DELAR (var och en som äter bär sin del) eller null när ingen bär dem.
 * Med lage sparas också vad mängden gäller (Hela turen), i samma uppdatering, eftersom en rad för hela gruppen aldrig
 * har Alla delar. Bara ägare och redigerare (RLS).
 */
export async function sattBarare(maltidIds: readonly string[], barsAv: string | null, lage?: Turlage): Promise<boolean> {
  if (!supabase || maltidIds.length === 0) return false
  const { data, error } = await supabase
    .from('maltider')
    .update({ ...barkolumner(barsAv), ...(lage === undefined ? {} : turkolumner(lage)) })
    .in('id', maltidIds)
    .select('id')
  return !error && data.length === maltidIds.length
}

/** Tar raderna själv, även som läsare (ta_ratt). Svarar true när man bär alla efteråt. */
export async function taRader(maltidIds: readonly string[]): Promise<boolean> {
  const db = supabase
  if (!db) return false
  const svar = await Promise.all(maltidIds.map((rad) => db.rpc('ta_ratt', { rad })))
  return svar.every((r) => !r.error && r.data === true)
}

/** Släpper rader man själv bär (slapp_ratt). */
export async function slappRader(maltidIds: readonly string[]): Promise<boolean> {
  const db = supabase
  if (!db) return false
  const svar = await Promise.all(maltidIds.map((rad) => db.rpc('slapp_ratt', { rad })))
  return svar.every((r) => !r.error && r.data === true)
}

/**
 * Väljer vem som äter raderna. En tom lista betyder att alla äter. De gamla ätarna tas bort först, så går det
 * andra steget inte igenom äter alla, vilket syns i planen.
 */
export async function sattAtare(turId: string, maltidIds: readonly string[], atare: readonly string[]): Promise<boolean> {
  if (!supabase || maltidIds.length === 0) return false
  const bort = await supabase.from('maltid_atare').delete().in('maltid_id', maltidIds)
  if (bort.error) return false
  if (atare.length === 0) return true
  const rader = maltidIds.flatMap((maltid_id) => atare.map((deltagare_id) => ({ tur_id: turId, maltid_id, deltagare_id })))
  const { error } = await supabase.from('maltid_atare').insert(rader)
  return !error
}

/**
 * Lägger in raderna från en kopierad dag (kopieradDag), alla på en gång. Går ätarna inte att spara tas raderna bort
 * igen, så att ingen får mat som inte var tänkt för hen.
 */
export async function laggInKopierade(turId: string, rader: readonly Kopierad[]): Promise<boolean> {
  if (!supabase || rader.length === 0) return false
  const { error } = await supabase.from('maltider').insert(rader.map(({ atare: _a, dag, ...r }) => ({ ...r, tur_id: turId, ...dagIDatabasen(dag) })))
  if (error) return false
  const atare = rader.flatMap((r) => r.atare.map((deltagare_id) => ({ tur_id: turId, maltid_id: r.id, deltagare_id })))
  if (atare.length === 0) return true
  const svar = await supabase.from('maltid_atare').insert(atare)
  if (!svar.error) return true
  await taBortRader(rader.map((r) => r.id))
  return false
}

/** Tar bort flera rader ur måltiderna, för Ångra efter en kopierad dag. Rader som redan är borta räknas som klara. */
export async function taBortRader(ids: readonly string[]): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.from('maltider').delete().in('id', ids)
  return !error
}

export async function taBortUrMaltid(maltidId: string): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('maltider').delete().eq('id', maltidId).select('id')
  return !error && data.length === 1
}

/**
 * Sparar en egen rätt med ingredienser och svarar med rättens id, eller null om det inte gick. Görs av funktionen
 * spara_egen_ratt i databasen, i en transaktion: allt sparas eller ingenting. Varor som redan finns i turen (samma
 * namn) används igen och får de nya uppgifterna om kcal och protein när de är ifyllda. En rätt som ändras får alla
 * sina ingredienser på nytt. Med maltid läggs en ny rätt också i måltiden, i samma transaktion.
 */
export async function sparaEgenRatt(
  turId: string,
  rattId: string | null,
  namn: string,
  rader: readonly TolkadIngrediens[],
  maltid?: { dag: number; maltid: Maltid; sortering: number },
): Promise<string | null> {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('spara_egen_ratt', {
    t: turId,
    r: rattId,
    ratt_namn: namn,
    rader: ingredienserTillDatabasen(rader),
    dag_nr: maltid ? dagIDatabasen(maltid.dag).dag : null,
    maltid_typ: maltid?.maltid ?? null,
    plats: maltid?.sortering ?? 0,
    reserv: maltid ? dagIDatabasen(maltid.dag).reservdag : false,
  })
  return error || typeof data !== 'string' ? null : data
}

/**
 * Lägger en ny sak i Hela turen: en egen rätt med raden i maltider utan dag, i en transaktion (spara_egen_ratt med
 * maltid 'turen'). lage: vad mängden gäller. Sedan bär barsAv den, som när man lägger till en rätt i en
 * måltid. Svarar med rättens id, eller null när det inte gick att spara.
 */
export async function laggIHelaTuren(
  turId: string,
  namn: string,
  rader: readonly TolkadIngrediens[],
  lage: Turlage,
  sortering: number,
  barsAv: string | null,
  /** De som ska ha saken. Tom: alla. */
  atare: readonly string[] = [],
): Promise<string | null> {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('spara_egen_ratt', {
    t: turId,
    r: null,
    ratt_namn: namn,
    rader: ingredienserTillDatabasen(rader),
    dag_nr: null,
    maltid_typ: 'turen',
    plats: sortering,
    reserv: false,
    delad: lage === 'grupp',
    for_turen: lage === 'tur',
  })
  if (error || typeof data !== 'string') return null
  if (barsAv || atare.length > 0) {
    const rad = await radForNyRatt(data)
    if (rad && barsAv) await sattBarare([rad], barsAv)
    if (rad && atare.length > 0) await sattAtare(turId, [rad], atare)
  }
  return data
}

/**
 * Bockar av, eller tar bort bocken för, en vara eller en påse som en deltagare köper, med mängden som den står i
 * listan. Ägare och redigerare bockar åt alla, och var och en, även en läsare, åt sig själv (RLS). Görs av funktionen
 * bocka_inkop i databasen, som tar bort en gammal bock och lägger den nya i en transaktion.
 */
export async function bockaInkop(turId: string, deltagareId: string, typ: 'vara' | 'pase', id: string, klart: boolean, mangd: string, hemifran: string | null = null): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.rpc('bocka_inkop', {
    t: turId,
    deltagare: deltagareId,
    vara: typ === 'vara' ? id : null,
    ratt: typ === 'pase' ? id : null,
    klart,
    ny_mangd: mangd,
    hemifran,
  })
  return !error
}

/** Lägger till en vara i inköpslistan för hand. Bara ägare och redigerare (RLS). */
export async function laggTillHandvara(turId: string, vara: Pick<Inkopsvara, 'namn' | 'mangd' | 'avdelning' | 'kopare'>): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.from('inkopsvaror').insert({ tur_id: turId, ...vara })
  return !error
}

/** Ändrar en vara för hand: namn, mängd, avdelning, köpare, bocken och vem som tar med den. Bara ägare och redigerare (RLS). */
export async function andraHandvara(id: string, andring: Partial<Omit<Inkopsvara, 'id'>>): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('inkopsvaror').update(andring).eq('id', id).select('id')
  return !error && data.length === 1
}

/** Köparen, även en läsare, bockar av sin egen vara för hand eller säger vem som tar med den hemifrån. */
export async function bockaHandvara(id: string, klar: boolean, hemifran: string | null): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.rpc('bocka_inkopsvara', { v: id, ar_klar: klar, hemifran_av: hemifran })
  return !error && data === true
}

/** Tar bort en vara för hand. Bara ägare och redigerare (RLS). */
export async function taBortHandvara(id: string): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('inkopsvaror').delete().eq('id', id).select('id')
  return !error && data.length === 1
}

/** Väljer butiksavdelning för en vara. Bara ägare och redigerare (RLS). */
export async function sattAvdelning(varaId: string, avdelning: string | null): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('varor').update({ avdelning }).eq('id', varaId).select('id')
  return !error && data.length === 1
}

/**
 * Sparar den inloggades kostbehov med tiden för samtycket. Anropas bara när kryssrutan för samtycke är ikryssad.
 * En rad utan några val sparas också: den betyder att personen har sagt att den inte har några kostbehov, till
 * skillnad från ingen rad alls. Samtycket återkallas med taBortKostbehov.
 */
export async function sparaKostbehov(behov: Omit<Kostbehov, 'samtycke_tid'>): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.from('kostbehov').upsert({ ...behov, samtycke_tid: new Date().toISOString() })
  return !error
}

/** Tar bort den inloggades kostbehov i turen. Samtycket är då återkallat. */
export async function taBortKostbehov(deltagareId: string): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('kostbehov').delete().eq('deltagare_id', deltagareId).select('deltagare_id')
  return !error && data.length === 1
}

/**
 * Raderar en egen rätt ur turen, med måltiderna den ligger i och varorna som ingen annan rätt använder.
 * Görs av funktionen ta_bort_egen_ratt i databasen, i en transaktion och utifrån databasens läge.
 */
export async function taBortEgenRatt(rattId: string): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.rpc('ta_bort_egen_ratt', { r: rattId })
  return !error
}
