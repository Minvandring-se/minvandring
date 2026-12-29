// Siffrorna på turens översikt: vikten per deltagare, den gemensamma utrustningen och matplanen i veckor.
// De räknas med samma funktioner som packlistan och matplanen, så att översikten visar samma tal.
import { viktrader, basPerKategori, medPrivatVikt, startvikter, type Deltagare, type Kategorivikt, type Matbord, type PrivatVikt, type Startvikt } from '@/moduler/packning'
import type { PackradRad, PackstatusRad } from '@/lib/typer'

export interface Deltagarvikt {
  vikt: Startvikt
  /** Basvikten per kategori, tyngst först. */
  kategorier: Kategorivikt[]
}

/**
 * Startvikten och basvikten per kategori för varje deltagare, med den gemensamma utrustningen och maten inräknad.
 * matvikt är maten varje deltagare bär (tom när matplanen inte är hämtad). privat är Alltid med per deltagare,
 * som räknas i basvikten (bara summan för andra).
 */
export function viktPerDeltagare(
  rader: readonly PackradRad[],
  status: readonly PackstatusRad[],
  deltagare: readonly Pick<Deltagare, 'id' | 'typ'>[],
  matvikt: ReadonlyMap<string, Matbord>,
  privat: ReadonlyMap<string, PrivatVikt> = new Map(),
): Map<string, Deltagarvikt> {
  const vrader = viktrader(rader, status)
  const viktdeltagare: Deltagare[] = deltagare.map((d) => ({ id: d.id, typ: d.typ, matandel: null }))
  const vikter = startvikter(vrader, viktdeltagare, matvikt)
  return new Map(viktdeltagare.map((d) => [d.id, { vikt: medPrivatVikt(vikter.get(d.id)!, privat.get(d.id)), kategorier: basPerKategori(vrader, d) }]))
}

export interface GemensamSak {
  id: string
  namn: string
  /** Hela radens vikt i gram (antal gånger vikt), eller null när vikten saknas. */
  viktG: number | null
  /** Deltagaren som bär saken åt gruppen, eller null när ingen gör det än. */
  barsAv: string | null
}

/** Det gruppen delar på: raderna som en person bär åt alla och som ska med, tyngst först och de utan vikt sist. */
export function gemensamUtrustning(rader: readonly PackradRad[]): GemensamSak[] {
  return rader
    .filter((r) => r.gemensam && r.med)
    .map((r) => ({ id: r.id, namn: r.namn, viktG: r.vikt_g === null ? null : r.antal * r.vikt_g, barsAv: r.bars_av }))
    .sort((a, b) => (b.viktG ?? -1) - (a.viktG ?? -1) || a.namn.localeCompare(b.namn, 'sv'))
}

/** En lista delad i bitar om högst `storlek`, till exempel turens dagar i veckor om sju. */
export function iBitar<T>(lista: readonly T[], storlek: number): T[][] {
  const bitar: T[][] = []
  for (let i = 0; i < lista.length; i += storlek) bitar.push(lista.slice(i, i + storlek))
  return bitar
}
