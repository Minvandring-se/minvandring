import { describe, expect, it } from 'vitest'
import { rullmal, sammaSidaKvar } from './rullning'

describe('rullmal', () => {
  it('rullar till toppen på en ny sida', () => {
    expect(rullmal('PUSH', false, undefined)).toBe(0)
    expect(rullmal('REPLACE', false, 400)).toBe(0)
  })

  it('går tillbaka dit man var när man går bakåt', () => {
    expect(rullmal('POP', false, 659)).toBe(659)
    expect(rullmal('POP', false, undefined)).toBe(0)
  })

  it('rör inte läget för en länk inom sidan eller ett flikbyte', () => {
    expect(rullmal('PUSH', true, undefined)).toBeNull()
    expect(rullmal('REPLACE', false, undefined, true)).toBeNull()
  })
})

describe('sammaSidaKvar', () => {
  it('låter sidan ligga kvar när en detaljvy öppnas eller stängs på samma sida', () => {
    expect(sammaSidaKvar(true, true, false)).toBe(true)
    expect(sammaSidaKvar(true, false, true)).toBe(true)
  })
  it('rullar som vanligt till en annan sida, och utan detaljvy', () => {
    expect(sammaSidaKvar(false, true, false)).toBe(false)
    expect(sammaSidaKvar(true, false, false)).toBe(false)
  })
})
