import { useCallback, useEffect, useRef, useState } from 'react'
import { sparaKopplingar } from '@/moduler/packning/hookar/kopplingar'
import { hamtaPacklista, sparaNyaSaker } from '@/moduler/packning/hookar/usePacklista'
import { attSpara, forstaValen, kopplingarFor, kvittotext, sakforslag, type Andring, type Forhandsval, type Sakforslag, type Sparplan, type Turlista, type Valen } from '@/moduler/packning/logik/tillPacklistan'
import { supabase } from '@/lib/supabase'
import type { Koppling } from '@/moduler/packning/logik/sakensTurer'
import type { DeltagareRad, Forradssak, PackradRad } from '@/lib/typer'

/** Turen sakerna ska till, och min egen rad i den. */
export interface Maltur {
  turId: string
  deltagareId: string
}

/** Packlistan, deltagarna och mina kopplingar i turen. null när något av det saknas, eftersom förslagen då kan bli fel. */
async function hamtaTurlista({ turId, deltagareId }: Maltur): Promise<Turlista | null> {
  if (!supabase) return null
  const [lista, deltagare, kopplingar] = await Promise.all([
    hamtaPacklista(turId),
    supabase.from('deltagare').select('id, namn, typ, roll, user_id').eq('tur_id', turId).order('sortering'),
    supabase.from('packrad_sak').select('packrad_id, sak_id').eq('tur_id', turId),
  ])
  if (!lista || deltagare.error || kopplingar.error) return null
  return {
    turId,
    mittId: deltagareId,
    deltagare: deltagare.data as unknown as DeltagareRad[],
    ...lista,
    kopplingar: new Map((kopplingar.data as unknown as { packrad_id: string; sak_id: string }[]).map((k) => [k.packrad_id, k.sak_id])),
  }
}

/** 'andrad' betyder att listan inte ser ut som när förslagen visades. */
type Sparsvar = 'ok' | 'andrad' | 'fel'

/** Postgres: en främmande nyckel pekar på något som inte finns. */
const RADEN_SAKNAS = '23503'

/**
 * Ändrar en rad bara om den ser ut som när förslaget visades, så att en rad som någon annan hann fylla aldrig skrivs
 * över. Är raden redan så som den skulle bli, som när samma bekräftelse skickas igen, är det klart.
 */
async function sparaAndring({ fore, till }: Andring): Promise<Sparsvar> {
  if (!supabase) return 'fel'
  let fraga = supabase.from('packrader').update(till).eq('id', fore.id).eq('namn', fore.namn).eq('alla', fore.alla).eq('antal', fore.antal)
  for (const kolumn of ['vikt_g', 'produkt_id', 'bars_av'] as const) {
    const varde = fore[kolumn]
    fraga = varde === null ? fraga.is(kolumn, null) : fraga.eq(kolumn, varde)
  }
  const { data, error } = await fraga.select('id')
  if (error) return 'fel'
  if (data.length > 0) return 'ok'
  const nu = await supabase.from('packrader').select(Object.keys(till).join(', ')).eq('id', fore.id).maybeSingle()
  if (nu.error) return 'fel'
  const rad = nu.data as unknown as Record<string, unknown> | null
  return rad && Object.entries(till).every(([kolumn, varde]) => rad[kolumn] === varde) ? 'ok' : 'andrad'
}

/**
 * Lägger till de nya raderna. Kom de fram förra gången, fast svaret försvann, läggs de inte till igen. Har man ändrat
 * antalet eller bäraren sedan dess stämmer de inte längre med valen.
 */
async function sparaNya(rader: Sparplan['nya']['rader']): Promise<Sparsvar> {
  if (!supabase) return 'fel'
  if (rader.length === 0) return 'ok'
  const { data, error } = await supabase.from('packrader').upsert(rader, { onConflict: 'id', ignoreDuplicates: true }).select('id')
  if (error) return 'fel'
  if (data.length === rader.length) return 'ok'
  const nu = await supabase.from('packrader').select('id, antal, bars_av, gemensam, alla').in('id', rader.map((r) => r.id))
  if (nu.error) return 'fel'
  const sparade = new Map((nu.data as unknown as Pick<PackradRad, 'id' | 'antal' | 'bars_av' | 'gemensam' | 'alla'>[]).map((r) => [r.id, r]))
  const stammer = rader.every((r) => {
    const s = sparade.get(r.id)
    return s && s.antal === r.antal && s.bars_av === r.bars_av && s.gemensam === r.gemensam && s.alla === r.alla
  })
  return stammer ? 'ok' : 'andrad'
}

/**
 * Sparar planen: raderna som ändras, sedan de nya raderna och sist mina egna modeller. Kopplingen till min sak sparas efter
 * raden, eftersom databasen tar bort den när raden blir en annan sak. Allt går att skicka igen utan dubbletter, eftersom
 * de nya raderna har sina id från början. Sakerna i utanForrad finns inte i förrådet och får ingen koppling.
 */
export async function sparaPlan(plan: Sparplan, turId: string, utanForrad: ReadonlySet<string>): Promise<Sparsvar> {
  if (!supabase) return 'fel'
  const koppla = (kopplingar: readonly Koppling[]) => sparaKopplingar(kopplingar.filter((k) => !utanForrad.has(k.sak_id)))
  const svar = await Promise.all(plan.andringar.map(sparaAndring))
  const kopplade = await koppla(kopplingarFor({ andringar: plan.andringar.filter((_, i) => svar[i] === 'ok'), modeller: [] }, turId))
  if (svar.includes('fel')) return 'fel'
  if (svar.includes('andrad')) return 'andrad'
  if (!kopplade) return 'fel'
  const nya = await sparaNya(plan.nya.rader)
  if (nya === 'fel') return 'fel'
  if (nya === 'andrad') {
    // Raderna är mina, så nästa förslag ska känna igen dem.
    await koppla(plan.nya.kopplingar)
    return 'andrad'
  }
  const modeller = [...plan.modeller.map((m) => m.modell), ...plan.nya.modeller].map((m) => ({ ...m, behovs_inte: false }))
  if (modeller.length > 0) {
    const { error } = await supabase.from('packstatus').upsert(modeller, { onConflict: 'packrad_id,deltagare_id' })
    // Gruppens rad kan ha tagits bort medan man valde.
    if (error) return error.code === RADEN_SAKNAS ? 'andrad' : 'fel'
  }
  // Utan kopplingen känns saken inte igen nästa gång, så då är det inte klart.
  return (await koppla([...kopplingarFor({ andringar: [], modeller: plan.modeller }, turId), ...plan.nya.kopplingar])) ? 'ok' : 'fel'
}

export type Packplanlage =
  | { lage: 'laddar' }
  | { lage: 'fel' }
  | { lage: 'klar'; lista: Turlista; forslag: Sakforslag[]; valen: Valen }

/** Sakerna som valdes ur katalogen, och om de också ska sparas i Mitt förråd. */
export interface UrKatalogen {
  saker: readonly Forradssak[]
  iForradet: boolean
}

export interface Packplan {
  lage: Packplanlage
  sparar: boolean
  /** Varför det inte gick att spara. */
  fel: string | null
  setValen: (valen: Valen) => void
  /** Hämtar turens packlista och räknar ut förslagen igen. */
  hamtaOm: () => void
  /**
   * Sparar och ger texten om det som hände, eller null när det inte gick. Saker ur katalogen sparas i förrådet först, med
   * antalet man tar med, så att raderna kan minnas dem.
   */
  spara: (urKatalogen?: UrKatalogen) => Promise<string | null>
}

/**
 * Saker ur förrådet på väg till en turs packlista: hämtar listan, räknar ut vad som händer med varje sak och sparar det man
 * har valt. Visas med Packplanrader. Utan tur händer inget. Har man redan valt antal eller rad utgår förslagen från det.
 */
export function useTillPacklistan(saker: readonly Forradssak[], tur: Maltur | null, forhandsval?: Forhandsval): Packplan {
  const [lage, setLage] = useState<Packplanlage>({ lage: 'laddar' })
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState<string | null>(null)
  // De nya radernas id. De är samma tills det är sparat, så att ett nytt försök inte ger två rader.
  const ider = useRef(new Map<string, string>())
  const senaste = useRef(0)
  const valt = useRef({ saker, forhandsval })
  useEffect(() => {
    valt.current = { saker, forhandsval }
  })
  const turId = tur?.turId
  const deltagareId = tur?.deltagareId

  const hamta = useCallback(async () => {
    const nummer = ++senaste.current
    if (!turId || !deltagareId) return
    setLage({ lage: 'laddar' })
    const lista = await hamtaTurlista({ turId, deltagareId })
    if (nummer !== senaste.current) return
    if (!lista) return setLage({ lage: 'fel' })
    ider.current = new Map()
    const forslag = sakforslag(valt.current.saker, lista, valt.current.forhandsval)
    setLage({ lage: 'klar', lista, forslag, valen: forstaValen(forslag, lista) })
  }, [turId, deltagareId])

  useEffect(() => {
    queueMicrotask(() => {
      setFel(null)
      void hamta()
    })
    const nummer = senaste
    return () => {
      // En hämtning som är på väg hör till turen man bytte från.
      nummer.current++
    }
  }, [hamta])

  async function spara(urKatalogen?: UrKatalogen): Promise<string | null> {
    if (lage.lage !== 'klar' || sparar) return null
    const plan = attSpara(lage.forslag, lage.valen, lage.lista, (sakId) => {
      const id = ider.current.get(sakId) ?? crypto.randomUUID()
      ider.current.set(sakId, id)
      return id
    })
    setFel(null)
    setSparar(true)
    const nya = urKatalogen?.saker ?? []
    const iForradet = urKatalogen?.iForradet ?? false
    const sparade = !iForradet || nya.length === 0 || (await sparaNyaSaker(nya.map((s) => ({ ...s, antal: lage.valen.get(s.id)?.antal ?? s.antal }))))
    const svar = sparade ? await sparaPlan(plan, lage.lista.turId, new Set(iForradet ? [] : nya.map((s) => s.id))) : 'fel'
    setSparar(false)
    if (svar === 'ok') return kvittotext(plan)
    if (svar === 'fel') setFel('Det gick inte att spara allt. Kontrollera uppkopplingen och försök igen. Inget läggs till två gånger.')
    else {
      setFel('Packlistan ändrades under tiden. Titta igenom förslagen igen.')
      await hamta()
    }
    return null
  }

  return {
    lage,
    sparar,
    fel,
    setValen: (valen) => setLage((l) => (l.lage === 'klar' ? { ...l, valen } : l)),
    hamtaOm: () => void hamta(),
    spara,
  }
}
