import { describe, expect, it } from 'vitest'
import { farText, fyllsI, kanFa, kopieradDag } from './kopieraDag'
import { ALLA_DELAR, bararval, matdagar } from './mat'
import type { Maltid, Maltidsrad, Ratt } from '@/lib/typer'

const ratt = (id: string, namn = id): Ratt => ({ id, namn, matprodukt_id: null, ansvarig: null, klart: false })
const ratter = new Map([ratt('grot'), ratt('gryta'), ratt('hemma', 'Äter hemma')].map((r) => [r.id, r]))
const rad = (dag: number, maltid: Maltid, ratt_id: string, mer: Partial<Maltidsrad> = {}): Maltidsrad => ({ id: `${dag}-${maltid}-${ratt_id}`, dag, maltid, ratt_id, sortering: 0, bars_av: null, alla_delar: false, ...mer })

describe('Samma mat på fler dagar', () => {
  const maltider = [rad(1, 'frukost', 'hemma'), rad(1, 'lunch', 'grot', { alla_delar: true }), rad(1, 'middag', 'gryta', { bars_av: 'anna' }), rad(2, 'middag', 'grot')]
  const u = { maltider, atare: [{ maltid_id: '1-middag-gryta', deltagare_id: 'anna' }], ratter }

  it('fyller bara tomma måltider och kopierar aldrig det som äts hemma', () => {
    expect(fyllsI(1, 2, u)).toEqual(['lunch'])
    expect(fyllsI(1, 3, u)).toEqual(['lunch', 'middag'])
  })

  it('behåller bärare, Alla delar och ätare', () => {
    let n = 0
    const nya = kopieradDag(1, [2, 3], u, () => `ny${n++}`)
    expect(nya.map((r) => [r.dag, r.maltid, bararval(r), r.atare])).toEqual([
      [2, 'lunch', ALLA_DELAR, []],
      [3, 'lunch', ALLA_DELAR, []],
      [3, 'middag', 'anna', ['anna']],
    ])
    expect(new Set(nya.map((r) => r.id)).size).toBe(3)
  })

  it('visar bara dagar som får något, också reservdagar', () => {
    expect(kanFa(1, matdagar(3, 1), u).map((d) => d.dag)).toEqual([2, 3, -1])
    expect(kanFa(3, matdagar(3, 0), u)).toEqual([])
    expect(farText(['lunch', 'middag'])).toBe('Får lunch och middag')
  })
})
