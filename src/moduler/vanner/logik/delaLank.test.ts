import { describe, expect, it, vi } from 'vitest'
import { DELNINGSTEXT, delaVanlank, kanDela } from './delaLank'

describe('delaVanlank', () => {
  it('delar hela adressen till vänlänken', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    expect(await delaVanlank({ share }, 'abc')).toBe(true)
    expect(share).toHaveBeenCalledWith({ title: 'Bli vänner på MinVandring', text: DELNINGSTEXT, url: 'https://www.minvandring.se/van/abc' })
  })

  it('räknar det inte som ett fel när man stänger delningsmenyn', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('', 'AbortError'))
    expect(await delaVanlank({ share }, 'abc')).toBe(true)
  })

  it('säger till när delningen nekas eller saknas', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('', 'NotAllowedError'))
    expect(await delaVanlank({ share }, 'abc')).toBe(false)
    expect(await delaVanlank({}, 'abc')).toBe(false)
  })
})

describe('kanDela', () => {
  it('gäller bara när webbläsaren har en delningsmeny', () => {
    expect(kanDela({ share: async () => {} })).toBe(true)
    expect(kanDela({})).toBe(false)
  })
})
