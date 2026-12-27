import { describe, expect, it } from 'vitest'
import { gaslage } from './gaslage'

describe('raden Gas till köket', () => {
  it('säger patronerna och vilken årstid de gäller', () => {
    expect(gaslage(1, 1, false)).toBe('100 g räcker på sommaren')
    expect(gaslage(3, 5, true)).toMatch(/räcker med snösmältning$/)
  })

  it('finns inte utan personer eller dagar', () => {
    expect(gaslage(0, 5, false)).toBeNull()
    expect(gaslage(3, 0, false)).toBeNull()
  })
})
