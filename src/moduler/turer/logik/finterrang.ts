// Terrängkartan när man har zoomat in längre än rutorna i public/terrang räcker. Den räknas då ut ur höjdrutorna, på samma
// sätt som gra i scripts/terrang/terrang.py, med tätare höjdkurvor ju närmare man kommer. Rena funktioner utan nät och canvas.
import { HOJDZOOM, hojdUrFarg } from '@/moduler/turer/logik/hojdrutor'

/** Härifrån räknas rutorna ut. Närmare än FINAST förstoras de. */
export const FIN_FRAN = 12
export const FINAST = 14
const KALLA_PX = 256

/** Bildpunkterna i höjdrutorna som en kartruta behöver: från och med x och y, så många åt varje håll. */
function omradet(z: number, x: number, y: number) {
  const bredd = KALLA_PX / 2 ** (z - HOJDZOOM)
  // En kubisk kurva behöver två punkter utanför på varje sida.
  return { x: Math.floor(x * bredd - 0.5) - 1, y: Math.floor(y * bredd - 0.5) - 1, antal: Math.ceil(bredd) + 4, bredd }
}

/** Höjdrutorna, som "x/y", som en kartruta behöver. */
export function finrutor(z: number, x: number, y: number): string[] {
  const o = omradet(z, x, y)
  const [x0, x1, y0, y1] = [o.x, o.x + o.antal - 1, o.y, o.y + o.antal - 1].map((v) => Math.floor(v / KALLA_PX))
  const ut: string[] = []
  for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) ut.push(`${i}/${j}`)
  return ut
}

/** Vikterna i en kubisk B-spline och deras lutning, för en punkt t (0 till 1) mellan två bildpunkter. */
function vikter(t: number): [number[], number[]] {
  const u = 1 - t
  return [
    [u ** 3 / 6, (3 * t ** 3 - 6 * t ** 2 + 4) / 6, (3 * u ** 3 - 6 * u ** 2 + 4) / 6, t ** 3 / 6],
    [-(u ** 2) / 2, (3 * t ** 2 - 4 * t) / 2, (4 * u - 3 * u ** 2) / 2, t ** 2 / 2],
  ]
}

const mellan = (v: number, lagst: number, hogst: number) => Math.min(hogst, Math.max(lagst, v))

/** Hur ljus marken är på en höjd. Samma steg som i terrang.py. */
function hojdton(h: number): number {
  const steg = [[0, 0.8], [400, 0.83], [900, 0.9], [1500, 0.96], [2300, 1]]
  for (let i = 1; i < steg.length; i++) {
    const [[a, fa], [b, fb]] = [steg[i - 1], steg[i]]
    if (h <= b) return fa + (fb - fa) * mellan((h - a) / (b - a), 0, 1)
  }
  return 1
}

/** Meter mellan höjdkurvorna, och hur starka de är. Var 100:e meter är alltid tydligast. */
function kurvor(z: number): { ekv: number; bredd: number; styrka: number }[] {
  return [
    { ekv: z >= 14 ? 10 : z === 13 ? 20 : 50, bredd: 1, styrka: 0.13 },
    { ekv: 100, bredd: 1.2, styrka: 0.17 },
    { ekv: 500, bredd: 1.5, styrka: 0.17 },
  ]
}

/**
 * En kartruta i gråskala (land 100 till 255), storlek × storlek bildpunkter, eller null när någon höjdruta saknas.
 * rutor är höjdrutornas bildpunkter (rött, grönt, blått, alfa).
 */
export function finTerrang(z: number, x: number, y: number, storlek: number, rutor: ReadonlyMap<string, ArrayLike<number>>): Uint8ClampedArray | null {
  const o = omradet(z, x, y)
  const n = o.antal
  const hojd = new Float32Array(n * n)
  for (let j = 0; j < n; j++) {
    const ky = o.y + j
    for (let i = 0; i < n; i++) {
      const kx = o.x + i
      const d = rutor.get(`${Math.floor(kx / KALLA_PX)}/${Math.floor(ky / KALLA_PX)}`)
      if (!d) return null
      const p = ((ky % KALLA_PX) * KALLA_PX + (kx % KALLA_PX)) * 4
      hojd[j * n + i] = Math.max(0, hojdUrFarg(d[p], d[p + 1], d[p + 2]))
    }
  }

  // Så många meter är en bildpunkt i höjdrutan, mitt i kartrutan.
  const lat = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / 2 ** z)))
  const meter = (40075016 * Math.cos(lat)) / (KALLA_PX * 2 ** HOJDZOOM)
  const perPx = o.bredd / storlek
  const lagen = (fran: number, borjan: number) =>
    Array.from({ length: storlek }, (_, i) => {
      const p = fran * o.bredd + (i + 0.5) * perPx - 0.5 - borjan
      const h = Math.floor(p)
      const [v, lutning] = vikter(p - h)
      return { h: h - 1, v, lutning }
    })
  const [kol, rad] = [lagen(x, o.x), lagen(y, o.y)]

  // Först längs raderna, sedan ner genom dem.
  const langs = new Float32Array(n * storlek)
  const langsLutning = new Float32Array(n * storlek)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < storlek; i++) {
      const { h, v, lutning } = kol[i]
      let [a, b] = [0, 0]
      for (let k = 0; k < 4; k++) {
        const m = hojd[j * n + h + k]
        a += m * v[k]
        b += m * lutning[k]
      }
      langs[j * storlek + i] = a
      langsLutning[j * storlek + i] = b
    }

  const linjer = kurvor(z)
  // Små lutningar syns mindre ju närmare man är, så de överdrivs mer.
  const overdrift = 1.7 * 1.25 ** (z - HOJDZOOM)
  const S = Math.SQRT1_2
  const ut = new Uint8ClampedArray(storlek * storlek)
  for (let j = 0; j < storlek; j++) {
    const { h: h0, v, lutning } = rad[j]
    for (let i = 0; i < storlek; i++) {
      let [h, dx, dy] = [0, 0, 0]
      for (let k = 0; k < 4; k++) {
        const p = (h0 + k) * storlek + i
        h += langs[p] * v[k]
        dx += langsLutning[p] * v[k]
        dy += langs[p] * lutning[k]
      }
      const brant = Math.hypot(dx, dy)
      const lut = (overdrift * brant) / meter
      // Ljuset kommer från nordväst, 45 grader upp.
      const s = mellan((S + (lut === 0 ? 0 : ((S * lut) / brant) * (dx + dy) * S)) / Math.sqrt(1 + lut * lut), 0, 1) - S
      const mark = hojdton(h)
      let ton = s < 0 ? mark * (1 + s * 0.62) : mark + (1 - mark) * s * 2.2
      // På nästan platt mark blir kurvorna bara fläckar av bruset i höjderna.
      const synlig = mellan((brant / meter - 0.006) / 0.02, 0, 1)
      if (synlig > 0 && h >= 5)
        for (const { ekv, bredd, styrka } of linjer) {
          const g = (brant * perPx) / ekv
          if (g > 0.33) continue
          const q = h / ekv
          ton *= 1 - mellan(bredd - Math.abs(q - Math.round(q)) / g, 0, 1) * styrka * synlig
        }
      ut[j * storlek + i] = 100 + 155 * mellan((ton - 0.3) / 0.7, 0, 1)
    }
  }
  return ut
}
