import { describe, expect, it } from 'vitest'
import { ljusbild, packaUppTerrang, sattIhop, urGrovre } from '@/moduler/turer/logik/terrang3d'

/** Packar höjder som scripts/terrang/kart3d.py gör. */
function packa(hojder: number[], bredd: number, vatten: number[]): Uint8Array {
  const x = hojder.map((h) => Math.round(h * 2))
  const d = x.map((v, i) => {
    const [kol, rad] = [i % bredd, Math.floor(i / bredd)]
    const s = v - (kol && rad ? x[i - 1] + x[i - bredd] - x[i - bredd - 1] : kol ? x[i - 1] : rad ? x[i - bredd] : 0)
    return (s << 1) ^ (s >> 31)
  })
  return new Uint8Array([...d.map((v) => v & 255), ...d.map((v) => v >> 8), ...vatten])
}

describe('kartrutorna', () => {
  it('packar upp höjderna och vattnet', () => {
    const t = packaUppTerrang(packa([500, 498.5, 1200, 0, 300, 301], 3, [0, 0, 0, 255, 0, 17]), 3, 2)
    expect([...t.hojder]).toEqual([500, 498.5, 1200, 0, 300, 301])
    expect([...t.vatten]).toEqual([0, 0, 0, 255, 0, 17])
  })

  it('säger nej till en ruta med fel storlek', () => {
    expect(() => packaUppTerrang(new Uint8Array(10), 2, 2)).toThrow()
  })

  it('sätter ihop rutor som sticker ut, med hav där en ruta saknas', () => {
    const ruta = (h: number, x: number, y: number) => ({ adress: '', x, y, bredd: 2, hojd: 2, bytes: packa([h, h + 1, h + 2, h + 3], 2, [0, 0, 0, 0]) })
    const t = sattIhop({ bredd: 3, hojd: 3, ram: [0, 0, 3, 3] }, [ruta(10, -1, -1), ruta(20, 1, -1), ruta(30, -1, 1)])
    expect([...t.hojder]).toEqual([13, 22, 23, 31, 0, 0, 33, 0, 0])
    expect([...t.vatten]).toEqual([0, 0, 0, 0, 255, 255, 0, 255, 255])
  })

  it('tar höjderna ur den grövre terrängen där en ruta saknas', () => {
    // En slänt som stiger tio meter per grad österut.
    const grov = { bredd: 4, hojd: 4, ram: [0, 0, 4, 4] as [number, number, number, number], hojder: new Float32Array(Array.from({ length: 16 }, (_, i) => ((i % 4) + 0.5) * 10)), vatten: new Uint8Array(16) }
    const yta = { bredd: 4, hojd: 2, ram: [1, 1, 3, 2] as [number, number, number, number] }
    expect([...urGrovre(yta, grov).hojder].map((h) => Math.round(h * 10) / 10)).toEqual([12.5, 17.5, 22.5, 27.5, 12.5, 17.5, 22.5, 27.5])
    const t = sattIhop(yta, [{ adress: '', x: 0, y: 0, bredd: 2, hojd: 2, bytes: packa([1, 2, 3, 4], 2, [0, 0, 0, 0]) }], grov)
    expect([...t.hojder].map(Math.round)).toEqual([1, 2, 23, 28, 3, 4, 23, 28])
  })

  it('är ljusast mot nordväst', () => {
    const lutar = (f: (x: number, y: number) => number) => ({ hojder: new Float32Array(Array.from({ length: 9 }, (_, i) => f(i % 3, Math.floor(i / 3)) * 20)), vatten: new Uint8Array(9) })
    const mitten = (f: (x: number, y: number) => number) => ljusbild(lutar(f), 3, 3, 0.18, 0.18)[4 * 4]
    expect(mitten((x, y) => x + y)).toBeGreaterThan(mitten(() => 0))
    expect(mitten((x, y) => -x - y)).toBeLessThan(mitten(() => 0))
  })
})
