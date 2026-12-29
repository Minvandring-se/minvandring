import { describe, expect, it } from 'vitest'
import { gemensamUtrustning, iBitar, viktPerDeltagare } from './oversikt'
import type { PackradRad } from '@/lib/typer'

const rad = (r: Partial<PackradRad>): PackradRad => ({
  id: 'r',
  tur_id: 't',
  namn: 'Sak',
  kategori: 'ovrigt',
  underkategori: null,
  produkt_id: null,
  antal: 1,
  vikt_g: 100,
  typ: 'ryggsack',
  bars_av: null,
  alla: false,
  gemensam: false,
  dubblett_ok: false,
  med: true,
  notering: null,
  sortering: 0,
  ...r,
})

describe('gemensamUtrustning', () => {
  it('tar bara gemensamma rader som ska med, tyngst först och de utan vikt sist', () => {
    const rader = [
      rad({ id: 'a', namn: 'Kök', gemensam: true, vikt_g: 300, antal: 3, bars_av: 'erik' }),
      rad({ id: 'b', namn: 'Tält', gemensam: true, vikt_g: 2400, bars_av: 'anna' }),
      rad({ id: 'c', namn: 'Karta', gemensam: true, vikt_g: null }),
      rad({ id: 'd', namn: 'Sovsäck', alla: true }),
      rad({ id: 'e', namn: 'Hemma', gemensam: true, med: false }),
    ]
    expect(gemensamUtrustning(rader)).toEqual([
      { id: 'b', namn: 'Tält', viktG: 2400, barsAv: 'anna' },
      { id: 'a', namn: 'Kök', viktG: 900, barsAv: 'erik' },
      { id: 'c', namn: 'Karta', viktG: null, barsAv: null },
    ])
  })
})

describe('viktPerDeltagare', () => {
  it('räknar startvikt med det man bär åt gruppen, det alla har och maten', () => {
    const rader = [
      rad({ id: 'talt', kategori: 'talt', gemensam: true, vikt_g: 2000, bars_av: 'anna' }),
      rad({ id: 'sovsack', kategori: 'sova', alla: true, vikt_g: 1000 }),
      rad({ id: 'gas', typ: 'forbrukas', vikt_g: 300, bars_av: 'erik' }),
    ]
    const vikter = viktPerDeltagare(rader, [], [{ id: 'anna', typ: 'person' }, { id: 'erik', typ: 'person' }], new Map([['anna', { gram: 500, andel: 0, saknas: 0 }]]))
    expect(vikter.get('anna')!.vikt).toMatchObject({ bas: 3000, forbrukas: 0, mat: 500, start: 3500 })
    expect(vikter.get('anna')!.kategorier).toEqual([
      { kategori: 'talt', vikt: 2000 },
      { kategori: 'sova', vikt: 1000 },
    ])
    expect(vikter.get('erik')!.vikt).toMatchObject({ bas: 1000, forbrukas: 300, mat: 0, start: 1300 })
  })
})

describe('iBitar', () => {
  it('delar turens dagar i veckor', () => {
    expect(iBitar([1, 2, 3, 4, 5, 6, 7, 8, 9], 7)).toEqual([[1, 2, 3, 4, 5, 6, 7], [8, 9]])
    expect(iBitar([], 7)).toEqual([])
  })
})
