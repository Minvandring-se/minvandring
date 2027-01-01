// Grunden i förrådet: de sex sakerna nästan alla behöver på en tur. Hem visar vilka som finns och vilka som är kvar.
import type { IkonNamn } from '@/components/ikoner/Ikon'

export interface Grunddel {
  nyckel: string
  /** Som i "Vilken sovsäck har du?". */
  namn: string
  fraga: string
  ikon: IkonNamn
  kategori: string
  /** Sorterna som räknas. Den första är den man söker bland i katalogen. */
  sorter: readonly string[]
}

const GRUNDEN: readonly Grunddel[] = [
  { nyckel: 'ryggsack', namn: 'Ryggsäck', fraga: 'Vilken ryggsäck har du?', ikon: 'mitt-forrad', kategori: 'packning', sorter: ['ryggsack'] },
  { nyckel: 'talt', namn: 'Tält', fraga: 'Vilket tält har du?', ikon: 'talt', kategori: 'talt', sorter: ['talt', 'tarp', 'vindsack', 'hangmatta'] },
  { nyckel: 'sovsack', namn: 'Sovsäck', fraga: 'Vilken sovsäck har du?', ikon: 'sovsack', kategori: 'sova', sorter: ['sovsack', 'quilt'] },
  { nyckel: 'kok', namn: 'Kök', fraga: 'Vilket kök har du?', ikon: 'kok', kategori: 'kok', sorter: ['komplett_kok', 'brannare'] },
  { nyckel: 'jacka', namn: 'Jacka', fraga: 'Vilken jacka har du?', ikon: 'jacka', kategori: 'klader', sorter: ['regnklader', 'isolering', 'vindklader'] },
  { nyckel: 'kangor', namn: 'Kängor', fraga: 'Vilka kängor har du?', ikon: 'skor', kategori: 'skor', sorter: ['kangor'] },
]

/** De sex sakerna i grunden, och om var och en finns bland sakerna i förrådet. */
export function grundlage(saker: readonly { underkategori: string | null }[]): (Grunddel & { finns: boolean })[] {
  const har = new Set(saker.map((s) => s.underkategori))
  return GRUNDEN.map((g) => ({ ...g, finns: g.sorter.some((s) => har.has(s)) }))
}

/** Utrustningskatalogen med saken vald, och frivilligt det man har sökt på. */
export function grundAdress(g: Pick<Grunddel, 'kategori' | 'sorter'>, sok = ''): string {
  // Flera sorter söks på kategorin, så att till exempel en brännare också hittas.
  const p = new URLSearchParams({ kategori: g.kategori, ...(g.sorter.length === 1 || !sok ? { sort: g.sorter[0] } : {}), ...(sok.trim() ? { sok: sok.trim() } : {}) })
  return `/utrustning?${p}`
}
