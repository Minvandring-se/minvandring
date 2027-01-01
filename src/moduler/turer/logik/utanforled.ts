// Hur mycket av en ritad linje som går utanför de markerade lederna på kartan, för varningen på dagen.
// Rena funktioner utan karta och nät.
import { kmLangs, type Punkt } from '@/moduler/turer/logik/karta'
import { packaUppLinje, type Lagerfil } from '@/moduler/turer/logik/kartlager'

/** Så långt från leden får en linje som är ritad för hand ligga och ändå räknas som på leden. */
export const NARA_LED_KM = 0.3
/** Kortare bitar än så utanför led, som fram till en stuga, ger ingen varning. */
export const MINST_UTANFOR_KM = 1
const STEG_KM = 0.2

/** Km av linjen som ligger längre bort från alla leder än NARA_LED_KM. */
export function utanforLed(filer: readonly Pick<Lagerfil, 'linjer'>[], linje: readonly Punkt[]): number {
  if (linje.length < 2) return 0
  const [kx, ky] = [111.32 * Math.cos((linje[0][1] * Math.PI) / 180), 111.2]
  const xy = ([lng, lat]: Punkt) => [lng * kx, lat * ky] as const
  const egna = linje.map(xy)
  const ram = [0, 1].map((i) => [Math.min(...egna.map((p) => p[i])) - NARA_LED_KM, Math.max(...egna.map((p) => p[i])) + NARA_LED_KM])
  const bitar = filer.flatMap((f) =>
    f.linjer.flatMap(([, delar]) =>
      delar.flatMap((del) => {
        const p = packaUppLinje(del).map(xy)
        return p.slice(1).flatMap((b, i) => {
          const a = p[i]
          return ram.every(([min, max], j) => Math.max(a[j], b[j]) >= min && Math.min(a[j], b[j]) <= max) ? [[a, b] as const] : []
        })
      }),
    ),
  )
  const pa = (x: number, y: number) =>
    bitar.some(([[ax, ay], [bx, by]]) => {
      const [dx, dy] = [bx - ax, by - ay]
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
      return Math.hypot(ax + t * dx - x, ay + t * dy - y) <= NARA_LED_KM
    })
  const km = kmLangs(linje)
  const langd = km[km.length - 1]
  const antal = Math.max(1, Math.round(langd / STEG_KM))
  let utanfor = 0
  let i = 0
  for (let n = 0; n < antal; n++) {
    const s = ((n + 0.5) * langd) / antal
    while (i < linje.length - 2 && km[i + 1] < s) i++
    const t = (s - km[i]) / (km[i + 1] - km[i] || 1)
    if (!pa(egna[i][0] + (egna[i + 1][0] - egna[i][0]) * t, egna[i][1] + (egna[i + 1][1] - egna[i][1]) * t)) utanfor++
  }
  return (utanfor * langd) / antal
}

/** Varningen när en bit av dagen går utanför led, eller null. */
export function utanforText(km: number | null, langd: number): string | null {
  if (km === null || km < MINST_UTANFOR_KM) return null
  return `${km > langd * 0.9 ? 'Här går ingen markerad led på vår karta.' : `Ungefär ${Math.round(km)} km går utanför de markerade lederna på vår karta.`} Kolla terräng, vattendrag och väder själva.`
}
