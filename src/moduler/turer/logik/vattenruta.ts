// Sjöar, älvar och bäckar som linjer, så att stränderna blir skarpa när man zoomar in. Filerna i public/vatten görs av
// scripts/terrang/vatten.py, en för varje höjdruta. Rena funktioner utan nät.
import { HOJDZOOM } from '@/moduler/turer/logik/hojdrutor'

/** Steg per ruta vid HOJDZOOM. */
const STEG = 4096

/** 3 är älvar och stora jokkar, 2 större bäckar och 1 resten. */
type Storlek = 1 | 2 | 3

export interface Vattenruta {
  /** Ringar som fylls med varannan-regeln: [x, y, dx, dy ...]. En ö är en ring inne i en annan. */
  ytor: number[][]
  /** [storlek, x, y, dx, dy ...]. */
  linjer: number[][]
}

export function arVattenruta(v: unknown): v is Vattenruta {
  const r = v as Vattenruta | null
  return typeof r === 'object' && r !== null && Array.isArray(r.ytor) && Array.isArray(r.linjer)
}

/** Vattenrutan som en kartruta ligger i, som "x/y", och hur den flyttas och förstoras till bildpunkter i kartrutan. */
export function vattenlage(z: number, x: number, y: number, storlek: number): { nyckel: string; skala: number; dx: number; dy: number } {
  const delar = 2 ** (z - HOJDZOOM)
  const [rx, ry] = [Math.floor(x / delar), Math.floor(y / delar)]
  return { nyckel: `${rx}/${ry}`, skala: (storlek * delar) / STEG, dx: (rx * delar - x) * storlek, dy: (ry * delar - y) * storlek }
}

/** Ett vattendrags bredd i bildpunkter. 0 är för litet för att synas på den zoomen. */
export function backbredd(storlek: number, z: number): number {
  const nara = Math.min(14, z) - 11
  const fran = { 3: 0, 2: 1, 1: 2 }[storlek as Storlek] ?? Infinity
  return nara < fran ? 0 : storlek * (0.6 + nara * 0.2)
}

interface Bana {
  moveTo: (x: number, y: number) => void
  lineTo: (x: number, y: number) => void
  closePath: () => void
}

/** Lägger en rad i en bana. fran är var i raden den första punkten står. */
export function laggIBanan(bana: Bana, rad: readonly number[], fran: number, sluten: boolean) {
  let [x, y] = [rad[fran], rad[fran + 1]]
  bana.moveTo(x, y)
  for (let i = fran + 2; i + 1 < rad.length; i += 2) {
    x += rad[i]
    y += rad[i + 1]
    bana.lineTo(x, y)
  }
  if (sluten) bana.closePath()
}
