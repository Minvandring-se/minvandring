import { describe, expect, it } from 'vitest'
import { arUuid } from './id'

describe('arUuid', () => {
  it('känner igen ett uuid och stoppar annat', () => {
    expect(arUuid('8a75a9ea-0037-4c2c-8762-5e64f3f2ea79')).toBe(true)
    expect(arUuid('8A75A9EA-0037-4C2C-8762-5E64F3F2EA79')).toBe(true)
    expect(arUuid('abc')).toBe(false)
    expect(arUuid('1234')).toBe(false)
    expect(arUuid('8a75a9ea-0037-4c2c-8762-5e64f3f2ea79x')).toBe(false)
    expect(arUuid(null)).toBe(false)
  })
})
