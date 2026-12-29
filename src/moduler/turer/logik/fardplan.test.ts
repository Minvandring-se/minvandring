import { describe, expect, it } from 'vitest'
import { larm } from './fardplan'

describe('larm', () => {
  it('är dagen efter hemkomsten utan reservdagar, även över ett månadsskifte', () => {
    expect(larm('2027-08-09', 0)).toEqual({ senastHemma: 'måndag 9 augusti 2027', larmdag: 'tisdag 10 augusti 2027' })
    expect(larm('2027-08-31', 0)?.larmdag).toBe('onsdag 1 september 2027')
  })

  it('väntar in reservdagarna, så att ingen ringer 112 medan gruppen väntar ut ett oväder', () => {
    expect(larm('2027-07-10', 1)?.larmdag).toBe('måndag 12 juli 2027')
    expect(larm('2027-07-10', 3)).toEqual({ senastHemma: 'tisdag 13 juli 2027', larmdag: 'onsdag 14 juli 2027' })
  })

  it('saknas när hemkomsten inte är bestämd', () => {
    for (const h of [null, '', '9 aug']) expect(larm(h, 2)).toBeNull()
  })
})
