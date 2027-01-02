import { readdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { arVattenruta, laggIBanan, type Vattenruta } from '@/moduler/turer/logik/vattenruta'

const las = (x: number, y: number) => JSON.parse(gunzipSync(readFileSync(`public/vatten/${x}_${y}.bin`)).toString()) as Vattenruta

/** Hörnen i en rad. */
function punkter(rad: readonly number[], fran = 0): [number, number][] {
  const ut: [number, number][] = []
  laggIBanan({ moveTo: (x, y) => ut.push([x, y]), lineTo: (x, y) => ut.push([x, y]), closePath: () => {} }, rad, fran, false)
  return ut
}

/** Om en plats ligger i vatten, räknat med varannan-regeln. */
function iVatten([lng, lat]: [number, number]): boolean {
  const s = Math.sin((lat * Math.PI) / 180)
  const [x, y] = [((lng + 180) / 360) * 1024, (0.5 - Math.log((1 + s) / (1 - s)) / 4 / Math.PI) * 1024]
  const [px, py] = [(x % 1) * 4096, (y % 1) * 4096]
  let inne = false
  for (const ring of las(Math.floor(x), Math.floor(y)).ytor) {
    const p = punkter(ring)
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [[ax, ay], [bx, by]] = [p[i], p[j]]
      if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inne = !inne
    }
  }
  return inne
}

describe('filerna i public/vatten', () => {
  it('har en fil för varje höjdruta', () => {
    const { rutor } = JSON.parse(readFileSync('public/hojd/index.json', 'utf8')) as { rutor: string[] }
    const finns = new Set(readdirSync('public/vatten'))
    expect(rutor.filter((r) => !finns.has(`${r.replace('/', '_')}.bin`))).toEqual([])
    expect(arVattenruta(las(562, 252))).toBe(true)
  })

  it('har både älvar, sjöar och hav', () => {
    // Mitt i Tarraätno vid båtplatsen Bobäcken, Virihaure och Ofotfjorden.
    expect(iVatten([17.6555, 66.9446])).toBe(true)
    expect(iVatten([16.55, 67.35])).toBe(true)
    expect(iVatten([17.3, 68.44])).toBe(true)
    // Kvikkjokks kyrka och Kebnekaise.
    expect(iVatten([17.7208, 66.9546])).toBe(false)
    expect(iVatten([18.516, 67.9])).toBe(false)
  })
})
