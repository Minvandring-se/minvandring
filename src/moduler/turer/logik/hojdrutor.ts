// Höjderna för dagar utanför lederna, till exempel en egen väg som är ritad eller kommer från en GPX-fil. De läses ur
// öppna höjdrutor (Terrarium), där varje bildpunkt är en höjd. Rena funktioner utan nät och canvas.
import { kmLangs, type Punkt } from '@/moduler/turer/logik/karta'
import { profilAv, punkterVarje, type Hojdprofil } from '@/moduler/turer/logik/ledhojd'

/**
 * Zoomen som hämtas. En bildpunkt är då ungefär 50 till 85 meter i Sverige. Zoom 11 går inte att använda: där är en del av norra Sverige från ArcticDEM, som räknar höjden från en annan nollnivå och ligger ungefär
 * 30 meter för högt, så att det blir kanter i kartan och backar som inte finns i höjdkurvan.
 */
export const HOJDZOOM = 10
const RUTA_PX = 256
/** Så tätt läses höjden, i km. Sedan jämnas den ut och sparas var 100:e meter, som för lederna. */
const STEG_KM = 0.05

/** Punkten i bildpunkter från kartans övre vänstra hörn. */
function pixel([lng, lat]: Punkt): [number, number] {
  const s = Math.sin((lat * Math.PI) / 180)
  const bredd = RUTA_PX * 2 ** HOJDZOOM
  return [((lng + 180) / 360) * bredd, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * bredd]
}

/** Bildpunkterna runt en punkt, med hur mycket var och en väger. */
function runt(p: Punkt): { x: number; y: number; vikt: number }[] {
  const [px, py] = pixel(p).map((v) => v - 0.5)
  const [x, y] = [Math.floor(px), Math.floor(py)]
  const [tx, ty] = [px - x, py - y]
  return [
    { x, y, vikt: (1 - tx) * (1 - ty) },
    { x: x + 1, y, vikt: tx * (1 - ty) },
    { x, y: y + 1, vikt: (1 - tx) * ty },
    { x: x + 1, y: y + 1, vikt: tx * ty },
  ]
}

const nyckel = (x: number, y: number) => `${Math.floor(x / RUTA_PX)}/${Math.floor(y / RUTA_PX)}`

const punkterna = (linje: readonly Punkt[]) => punkterVarje(linje, kmLangs(linje), STEG_KM)

/** Rutorna som behövs för en linje, som "x/y". */
export function hojdrutorFor(linje: readonly Punkt[]): string[] {
  return [...new Set(punkterna(linje).flatMap((p) => runt(p).map(({ x, y }) => nyckel(x, y))))]
}

/** Höjden i meter ur en bildpunkts färg. */
export function hojdUrFarg(r: number, g: number, b: number): number {
  return r * 256 + g + b / 256 - 32768
}

/** Ett glidande medel över 250 meter tar bort brus, och sedan behålls var 100:e meter. Som jamna i scripts/terrang/terrang.py. */
function jamna(h: readonly number[]): number[] {
  const vid = (i: number) => h[Math.min(h.length - 1, Math.max(0, i))]
  return h.flatMap((_, i) => (i % 2 ? [] : [(vid(i - 2) + vid(i - 1) + vid(i) + vid(i + 1) + vid(i + 2)) / 5]))
}

/** Höjdkurvan för en linje. rutor är bildpunkterna (rött, grönt, blått, alfa) per ruta. null när någon ruta saknas. */
export function profilForLinje(linje: readonly Punkt[], rutor: ReadonlyMap<string, ArrayLike<number>>): Hojdprofil | null {
  const hojder: number[] = []
  for (const p of punkterna(linje)) {
    let h = 0
    for (const { x, y, vikt } of runt(p)) {
      const d = rutor.get(nyckel(x, y))
      if (!d) return null
      const i = ((y % RUTA_PX) * RUTA_PX + (x % RUTA_PX)) * 4
      h += hojdUrFarg(d[i], d[i + 1], d[i + 2]) * vikt
    }
    // Havet har djup i rutorna.
    hojder.push(Math.max(0, h))
  }
  const jamn = jamna(hojder).map(Math.round)
  return jamn.length < 2 ? null : profilAv(jamn, kmLangs(linje).at(-1)!)
}
