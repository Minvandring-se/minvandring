// Bockar som syns direkt och sparas i bakgrunden. Ren logik utan databas och React.
import { statusnyckel } from '@/moduler/packning/logik/packlista'
import type { PackstatusRad } from '@/lib/typer'
import { uppraknade } from '@/lib/texter'
import type { VantandeBock } from '@/lib/utanNat'

/** Det senaste man tryckt på en ruta. */
export interface Vantande {
  varde: boolean
  /** När bocken sparades (performance.now()), eller null medan den är på väg. */
  sparad: number | null
}

export type Bockar = ReadonlyMap<string, Vantande>

/** En bock på en rad i packlistan eller på en sak i Alltid med, för en deltagare i en tur. */
export interface Bock extends VantandeBock {
  /** Sakens namn, till felet om bocken inte går att spara. Tomt på en sak i Alltid med som väntat sedan appen stängdes. */
  namn: string | null
}

/** Vad databasen svarade: sparad, inget svar (prova igen) eller nej (bocken går tillbaka). */
export type Svar = 'sparad' | 'natfel' | 'nekad'

export interface Kolage {
  bockar: Bockar
  /** Bockarna som inte gick fram och väntar på nät, också de som man har bockat i och ur igen. */
  vantar: readonly Bock[]
  /** Bockarna som databasen sa nej till. */
  fel: readonly Bock[]
}

/** Var bockarna ligger tills de är sparade, så att de överlever att appen stängs. */
export interface Bockminne {
  las: () => readonly Bock[]
  laggTill: (bock: Bock) => void
  /** Bocken är sparad i databasen, eller nekad. */
  klar: (bock: Bock, sparad: boolean) => void
}

/**
 * Kön för bockarna. Varje ruta sparas för sig, och två tryck på samma ruta skickas i ordning, så att det sista gäller.
 * Utan nät väntar bocken och skickas igen med provaIgen. Säger databasen nej går rutan tillbaka till det som senast sparades.
 */
export function skapaBockko(spara: (bock: Bock) => Promise<Svar>, minne: Bockminne, onAndring: () => void, nu: () => number = () => performance.now()) {
  /** Det senaste trycket per ruta, tills det är sparat. */
  const senaste = new Map<string, Bock>()
  const sparade = new Map<string, Vantande>()
  const pagar = new Set<string>()
  const utanNat = new Set<string>()
  const nekade = new Map<string, Bock>()
  let provar = false
  let stoppad = false
  let lage: Kolage

  for (const b of minne.las()) {
    senaste.set(b.nyckel, b)
    utanNat.add(b.nyckel)
  }
  raknaLage()

  function raknaLage() {
    lage = {
      bockar: new Map([...sparade, ...[...senaste.values()].map((b): [string, Vantande] => [b.nyckel, { varde: b.varde, sparad: null }])]),
      vantar: [...senaste.values()].filter((b) => utanNat.has(b.nyckel)),
      fel: [...nekade.values()],
    }
  }

  function andrat() {
    raknaLage()
    onAndring()
  }

  function lagg(bock: Bock) {
    senaste.set(bock.nyckel, bock)
    minne.laggTill(bock)
  }

  async function skicka(nyckel: string): Promise<Svar> {
    pagar.add(nyckel)
    for (;;) {
      const bock = senaste.get(nyckel)!
      const svar = await spara(bock).catch((): Svar => 'natfel')
      if (stoppad) return svar
      if (svar === 'sparad') sparade.set(nyckel, { varde: bock.varde, sparad: nu() })
      // Tryckte man igen medan bocken var på väg skickas det nya värdet nu.
      const nasta = senaste.get(nyckel)!
      if (svar !== 'natfel' && nasta.varde !== bock.varde) {
        if (svar === 'sparad') lagg({ ...nasta, fore: bock.varde })
        continue
      }
      pagar.delete(nyckel)
      if (svar === 'natfel') utanNat.add(nyckel)
      else {
        senaste.delete(nyckel)
        utanNat.delete(nyckel)
        minne.klar(bock, svar === 'sparad')
        if (svar === 'nekad') nekade.set(nyckel, bock)
      }
      andrat()
      return svar
    }
  }

  /** Skickar det som väntar, en i taget. Svarar inte nätet får resten vänta till nästa gång. */
  async function provaIgen() {
    if (provar || stoppad) return
    provar = true
    for (const nyckel of [...utanNat]) {
      if (pagar.has(nyckel) || !utanNat.has(nyckel)) continue
      if ((await skicka(nyckel)) === 'natfel' || stoppad) break
    }
    provar = false
  }

  return {
    lage: () => lage,
    provaIgen,
    bocka(bock: Bock) {
      // Väntar inget tryck på rutan sedan förut visade den det som är sparat.
      const forra = senaste.get(bock.nyckel)
      lagg({ ...bock, fore: forra ? forra.fore : !bock.varde })
      // Ett nytt försök med saken tar bort felet om den.
      nekade.delete(bock.nyckel)
      andrat()
      if (!pagar.has(bock.nyckel))
        void skicka(bock.nyckel).then((svar) => {
          if (svar === 'sparad' && utanNat.size > 0) void provaIgen()
        })
    },
    stangFel() {
      nekade.clear()
      andrat()
    },
    /** När någon loggar ut. Inget mer skickas eller sparas på telefonen. */
    stoppa() {
      stoppad = true
    },
  }
}

/**
 * Tolkar databasens svar på en bock. Har någon tagit bort saken under tiden (23503) finns inget att bocka av, och det är
 * inget fel. 401 är en inloggning som inte har hunnit förnyas.
 */
export function bocksvar({ error, status }: { error: { code?: string } | null; status: number }): Svar {
  if (!error || error.code === RADEN_FINNS_INTE) return 'sparad'
  return !status || status >= 500 || [401, 408, 429].includes(status) ? 'natfel' : 'nekad'
}

/** Postgres-kod när raden som det pekas på inte finns. */
export const RADEN_FINNS_INTE = '23503'

/** Nyckeln för en sak i Alltid med. Samma sak bockas av för sig i varje tur. */
export const alltidMedNyckel = (sakId: string, deltagareId: string) => `alltid:${sakId}:${deltagareId}`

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

/** Felet när databasen sa nej: "Bocken för Tält sparades inte. …" eller "3 bockar sparades inte: …". */
export function bockfelText(fel: readonly Pick<Bock, 'namn'>[]): string {
  const slut = 'Ladda om sidan och försök igen.'
  const namn = fel.map((b) => b.namn ?? 'en sak i Alltid med')
  if (namn.length === 1) return `Bocken för ${namn[0]} sparades inte. ${slut}`
  const visas = namn.length > 3 ? [...namn.slice(0, 2), `${namn.length - 2} till`] : namn
  return `${namn.length} bockar sparades inte: ${uppraknade(visas)}. ${slut}`
}

/**
 * Hur många saker som får ett nytt värde när bockarna sparas. Varje sak räknas en gång, och inte alls när man har bockat
 * i och ur igen. Bocken skickas ändå, eftersom ett tidigare tryck kan ha kommit fram utan att svaret gjorde det.
 */
export function antalAndringar(vantar: readonly Pick<Bock, 'varde' | 'fore'>[]): number {
  return vantar.filter((b) => b.varde !== b.fore).length
}

/** "1 ändring sparas när du är uppkopplad igen." */
export function vantarText(antal: number): string {
  return `${antal} ${antal === 1 ? 'ändring' : 'ändringar'} sparas när du är uppkopplad igen.`
}
