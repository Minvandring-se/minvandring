import { describe, expect, it } from 'vitest'
import type { Deltagare } from '@/lib/typer'
import { matandelar, matvikter } from './matvikt'

const oscar: Deltagare = { id: 'o', typ: 'person', matandel: null }
const andreas: Deltagare = { id: 'a', typ: 'person', matandel: null }
const pichi: Deltagare = { id: 'p', typ: 'person', matandel: null }
const bamse: Deltagare = { id: 'b', typ: 'hund', matandel: null, hundmatPerDagG: 300 }

describe('matandelar', () => {
  it('delar lika när ingen har egen andel', () => {
    const a = matandelar([oscar, andreas, pichi, bamse])
    expect(a.get('o')).toBeCloseTo(1 / 3)
    expect(a.get('b')).toBe(0)
  })

  it('ger resten lika till dem utan egen andel', () => {
    const a = matandelar([oscar, andreas, { ...pichi, matandel: 0.5 }])
    expect(a.get('p')).toBe(0.5)
    expect(a.get('o')).toBeCloseTo(0.25)
    expect(a.get('a')).toBeCloseTo(0.25)
  })
})

describe('matvikter', () => {
  it('låter hunden bära sin egen mat', () => {
    const m = matvikter(18000, [oscar, andreas, pichi, bamse], 7)
    expect(m.get('o')).toBeCloseTo(6000)
    expect(m.get('b')).toBe(2100)
  })
})
