import { describe, expect, it } from 'vitest'
import { finrutor, finTerrang } from '@/moduler/turer/logik/finterrang'

/** En höjdruta där höjden räknas ur bildpunktens läge i rutan. */
function ruta(hojd: (x: number, y: number) => number): number[] {
  const ut: number[] = []
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const h = 32768 + hojd(x, y)
      ut.push(Math.floor(h / 256), Math.floor(h) % 256, Math.floor((h % 1) * 256), 255)
    }
  return ut
}
const medel = (a: Uint8ClampedArray) => a.reduce((s, v) => s + v, 0) / a.length

describe('terrängkartan nära', () => {
  it('hämtar bara de höjdrutor som kartrutan når', () => {
    // Mitt i höjdrutan 1093/558.
    expect(finrutor(13, 1093 * 4 + 1, 558 * 4 + 1)).toEqual(['1093/558'])
    // Hörnet uppe till vänster behöver en kant av grannarna.
    expect(finrutor(13, 1093 * 4, 558 * 4)).toEqual(['1092/557', '1092/558', '1093/557', '1093/558'])
  })

  const [z, x, y] = [13, 1093 * 4 + 1, 558 * 4 + 1]
  const rita = (hojd: (x: number, y: number) => number) => finTerrang(z, x, y, 64, new Map([['1093/558', ruta(hojd)]]))!

  it('är jämn på platt mark', () => {
    const platt = rita(() => 610)
    expect(new Set(platt).size).toBe(1)
    expect(platt[0]).toBeGreaterThan(200)
  })

  it('är ljus mot nordväst och mörk mot sydost', () => {
    const [platt, nordvast, sydost] = [rita(() => 700), rita((x, y) => 500 + (x + y) * 4), rita((x, y) => 2500 - (x + y) * 4)]
    expect(medel(nordvast)).toBeGreaterThan(medel(platt))
    expect(medel(sydost)).toBeLessThan(medel(platt))
  })

  it('ritar en höjdkurva var tjugonde meter', () => {
    // 1 meter upp per bildpunkt åt öster ger 64 meter över rutan, alltså tre eller fyra kurvor.
    const rad = [...finTerrang(z, x, y, 256, new Map([['1093/558', ruta((x) => 505 + x)]]))!.slice(0, 256)]
    const morka = rad.filter((v, i) => i > 0 && v < Math.max(...rad) - 3 && rad[i - 1] >= Math.max(...rad) - 3)
    expect(morka.length).toBeGreaterThanOrEqual(3)
    expect(morka.length).toBeLessThanOrEqual(4)
  })

  it('ger inget när en höjdruta saknas', () => expect(finTerrang(z, x, y, 64, new Map())).toBeNull())
})
