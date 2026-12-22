// Bockar som syns direkt och sparas i bakgrunden. Ren logik utan databas och React.
import { statusnyckel } from '@/moduler/packning/logik/packlista'
import type { PackstatusRad } from '@/lib/typer'
import { uppraknade } from '@/lib/texter'

/** Det senaste man tryckt på en ruta. */
export interface Vantande {
  varde: boolean
  /** När bocken sparades (performance.now()), eller null medan den är på väg. */
  sparad: number | null
}

export type Bockar = ReadonlyMap<string, Vantande>

export interface Bock {
  nyckel: string
  /** Sakens namn, till felet om bocken inte går att spara. */
  namn: string
  varde: boolean
  /** Sparar värdet. Falskt när det inte gick. */
  spara: (varde: boolean) => Promise<boolean>
}

/**
 * Kön för bockarna. Varje ruta sparas för sig, och två tryck på samma ruta skickas i ordning, så att det sista gäller.
 * Går en bock inte att spara går rutan tillbaka till det som senast sparades.
 */
export function skapaBockko(onAndring: (bockar: Bockar) => void, onFel: (bock: Bock) => void, nu: () => number = () => performance.now()) {
  const senaste = new Map<string, Bock>()
  const sparade = new Map<string, Vantande>()
  const pagar = new Set<string>()
  let bockar: Bockar = new Map()

  function visa(nyckel: string, v: Vantande | undefined) {
    const nya = new Map(bockar)
    if (v) nya.set(nyckel, v)
    else nya.delete(nyckel)
    bockar = nya
    onAndring(nya)
  }

  async function skicka(nyckel: string) {
    pagar.add(nyckel)
    for (;;) {
      const bock = senaste.get(nyckel)!
      const ok = await bock.spara(bock.varde).catch(() => false)
      if (ok) sparade.set(nyckel, { varde: bock.varde, sparad: nu() })
      // Tryckte man igen medan bocken var på väg skickas det nya värdet nu.
      if (senaste.get(nyckel)!.varde !== bock.varde) continue
      pagar.delete(nyckel)
      visa(nyckel, sparade.get(nyckel))
      if (!ok) onFel(bock)
      return
    }
  }

  return function bocka(bock: Bock) {
    senaste.set(bock.nyckel, bock)
    visa(bock.nyckel, { varde: bock.varde, sparad: null })
    if (!pagar.has(bock.nyckel)) void skicka(bock.nyckel)
  }
}

/**
 * Om rutan är ikryssad. Det man tryckt gäller tills det finns en hämtning som började efter att bocken sparades, så
 * att en gammal hämtning aldrig skriver över en ny bock.
 */
export function arBockad(bockar: Bockar, nyckel: string, hamtat: boolean, hamtad: number): boolean {
  const v = bockar.get(nyckel)
  return v && (v.sparad === null || v.sparad > hamtad) ? v.varde : hamtat
}

/** Turens bockar med det jag nyss tryckt på. En rad utan status får en, som den i databasen. */
export function medBockar(status: readonly PackstatusRad[], bockar: Bockar, hamtad: number, turId: string, mina: readonly { id: string }[], mittId: string | null): PackstatusRad[] {
  if (!mittId || bockar.size === 0) return [...status]
  const finns = new Set(status.map((s) => statusnyckel(s.packrad_id, s.deltagare_id)))
  const nya = mina
    .filter((r) => bockar.has(statusnyckel(r.id, mittId)) && !finns.has(statusnyckel(r.id, mittId)))
    .map((r): PackstatusRad => ({ packrad_id: r.id, deltagare_id: mittId, tur_id: turId, packad: false, namn: null, vikt_g: null, produkt_id: null }))
  return [...status, ...nya].map((s) => {
    const packad = arBockad(bockar, statusnyckel(s.packrad_id, s.deltagare_id), s.packad, hamtad)
    return packad === s.packad ? s : { ...s, packad }
  })
}

/** Felet när bockar inte gick att spara: "Bocken för Tält sparades inte. …" eller "3 bockar sparades inte: …". */
export function bockfelText(namn: readonly string[]): string {
  const slut = 'Kontrollera uppkopplingen och försök igen.'
  if (namn.length === 1) return `Bocken för ${namn[0]} sparades inte. ${slut}`
  const visas = namn.length > 3 ? [...namn.slice(0, 2), `${namn.length - 2} till`] : namn
  return `${namn.length} bockar sparades inte: ${uppraknade(visas)}. ${slut}`
}
