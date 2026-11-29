import { describe, expect, it } from 'vitest'
import { allaOrdFinns, ord, sokorden } from './sok'

describe('sökning i text', () => {
  it('delar en text i ord med små bokstäver', () => {
    expect(ord('Pasta kokt u. salt')).toEqual(['pasta', 'kokt', 'u', 'salt'])
    expect(ord('X-Mid 1')).toEqual(['x', 'mid', '1'])
    expect(ord('Älgfärs')).toEqual(['älgfärs'])
    expect(ord('  ')).toEqual([])
  })

  it('delar söktexten vid mellanslag', () => {
    expect(sokorden('  X-Mid  1 ')).toEqual(['x-mid', '1'])
  })

  it('kräver att varje ord finns, utan hänsyn till stora och små bokstäver', () => {
    expect(allaOrdFinns('Real Turmat Viltgryta', 'turmat vilt')).toBe(true)
    expect(allaOrdFinns('Real Turmat Viltgryta', 'turmat pasta')).toBe(false)
    expect(allaOrdFinns('Real Turmat Viltgryta', '')).toBe(true)
  })
})
