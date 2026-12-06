import { describe, expect, it } from 'vitest'
import { matdagar, platsText, type Matdata } from './mat'
import { barradVikt, fordelaJamnt, ingenBar, medBarare } from './vemBar'
import type { Ingrediens, Maltid, Maltidsrad, Ratt, Turmatrad } from '@/lib/typer'

const ratt = (id: string, extra: Partial<Ratt> = {}): Ratt => ({ id, namn: id, matprodukt_id: null, ansvarig: null, klart: false, ...extra })
const ing = (ratt_id: string, gram: number | null): Ingrediens => ({ id: `${ratt_id}-i`, ratt_id, vara_id: 'v', mangd: gram, enhet: gram === null ? null : 'g', gram_per_portion: gram })
const rad = (id: string, dag: number, maltid: Maltid, ratt_id: string, bars_av: string | null = null): Maltidsrad => ({ id, dag, maltid, ratt_id, sortering: 0, bars_av })
const tur = (id: string, ratt_id: string, delas: boolean, bars_av: string | null = null): Turmatrad => ({ id, ratt_id, sortering: 0, delas, bars_av })

const dagar = matdagar(2, 1)
const personer = ['anna', 'erik']
const data = (extra: Partial<Matdata> = {}): Matdata => ({
  ratter: [ratt('gryta'), ratt('fritext'), ratt('choklad'), ratt('pase', { matprodukt_id: 'mp' })],
  ingredienser: [ing('gryta', 200), ing('choklad', 50)],
  varor: [],
  pasar: new Map(),
  maltider: [rad('m1', 1, 'middag', 'gryta'), rad('m2', 2, 'middag', 'gryta'), rad('m3', -1, 'lunch', 'gryta'), rad('m4', 1, 'lunch', 'fritext'), rad('m5', 2, 'lunch', 'gryta', 'erik')],
  turmat: [tur('t1', 'choklad', false)],
  ...extra,
})

describe('ingenBar', () => {
  it('tar med reservdagen och Hela turen, men inte egna rätter utan ingredienser', () => {
    const rader = ingenBar(data(), dagar)
    expect(rader.map((r) => [r.rattId, r.helaTuren])).toEqual([
      ['gryta', false],
      ['choklad', true],
    ])
    expect(rader[0].platser.map(platsText)).toEqual(['Middag dag 1', 'Middag dag 2', 'Lunch reservdag 1'])
  })

  it('räknar inte rader på dagar som inte längre finns i turen', () => {
    expect(ingenBar(data({ maltider: [rad('x', 5, 'lunch', 'gryta')], turmat: [] }), dagar)).toEqual([])
  })
})

describe('medBarare', () => {
  it('byter bäraren på raderna direkt, i måltiderna och i Hela turen', () => {
    const ny = medBarare(data(), new Map([['m1', 'anna'], ['t1', 'erik'], ['m5', null]]))
    expect(ny.maltider.map((m) => m.bars_av)).toEqual(['anna', null, null, null, null])
    expect(ny.turmat!.map((m) => m.bars_av)).toEqual(['erik'])
  })
})

describe('barradVikt', () => {
  it('räknar portionerna efter ätarna, och Hela turen per person och vandringsdag', () => {
    const [gryta, choklad] = ingenBar(data(), dagar)
    // Gryta 200 g, 2 ätare, 3 måltider.
    expect(barradVikt(gryta, data(), personer, 2)).toEqual({ gram: 1200, saknas: false })
    // Choklad 50 g, 2 personer, 2 dagar.
    expect(barradVikt(choklad, data(), personer, 2)).toEqual({ gram: 200, saknas: false })
  })

  it('säger att vikt saknas när en ingrediens saknar vikt', () => {
    const d = data({ ingredienser: [ing('gryta', null)] })
    expect(barradVikt(ingenBar(d, dagar)[0], d, personer, 2)).toEqual({ gram: 0, saknas: true })
  })
})

describe('fordelaJamnt', () => {
  it('delar ut raderna så att vikten blir jämn, och kan dela en rätt mellan flera', () => {
    const d = data()
    const forslag = fordelaJamnt(ingenBar(d, dagar), d, personer, 2, new Map([['erik', 400]]))
    expect(forslag.map((f) => [f.person, f.rader.map((r) => [r.rattId, r.maltidIds])])).toEqual([
      ['anna', [['gryta', ['m1', 'm2']], ['choklad', ['t1']]]],
      ['erik', [['gryta', ['m3']]]],
    ])
    expect(forslag[1].rader[0].platser.map(platsText)).toEqual(['Lunch reservdag 1'])
  })

  it('föreslår ingenting utan personer', () => {
    expect(fordelaJamnt(ingenBar(data(), dagar), data(), [], 2, new Map())).toEqual([])
  })
})
