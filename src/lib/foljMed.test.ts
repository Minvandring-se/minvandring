import { describe, expect, it } from 'vitest'
import { foljMed, sammaFalt } from './foljMed'

const fore = { km: '10', natt: '', bokad: false }

describe('foljMed', () => {
  it('behåller det man har skrivit och tar emot det andra har ändrat', () => {
    expect(foljMed({ ...fore, km: '12' }, fore, { km: '10', natt: 'Aktse', bokad: true })).toEqual({ km: '12', natt: 'Aktse', bokad: true })
  })

  it('behåller det man skrev när någon annan ändrade samma fält', () => {
    expect(foljMed({ ...fore, km: '12' }, fore, { ...fore, km: '15' }).km).toBe('12')
    expect(foljMed({ ...fore, km: '' }, fore, { ...fore, km: '15' }).km).toBe('')
  })

  it('jämför fälten värde för värde', () => {
    expect(sammaFalt(fore, { ...fore })).toBe(true)
    expect(sammaFalt(fore, { ...fore, bokad: true })).toBe(false)
  })
})
