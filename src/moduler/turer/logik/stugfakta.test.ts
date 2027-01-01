import { describe, expect, it } from 'vitest'
import type { Kartplats } from '@/moduler/turer/logik/kartlager'
import { oppettider, STUGFAKTA, stugfakta } from '@/moduler/turer/logik/stugfakta'

const plats = (fakta: Kartplats['fakta']): Kartplats => ({ id: '1', sort: 'obemannad', punkt: [12, 63], namn: 'Stugan', fakta })

describe('det som gäller för stugorna', () => {
  it('skriver när stugan är öppen, för turens år eller det senaste vi har', () => {
    expect(oppettider('Pieskehaure', '2027')).toBe('Öppen 26 februari till 25 april och 2 juli till 29 augusti 2027.')
    expect(oppettider('Stensdalsstugorna', null)).toBe('Öppen 19 februari till 18 april och 1 juli till 26 september 2027.')
    expect(oppettider('Vaimok', '2029')).toContain('2027')
    expect(oppettider('Stugan', '2027')).toBeNull()
  })

  it('tar vår egen text först, och annars det som står i kartdatan', () => {
    expect(stugfakta('Pieskehaure', null)?.text).toContain('bastu')
    expect(stugfakta('Stugan', plats({ agare: 'STF', baddar: '8', hemsida: 'https://www.ut.no/hytte/1' }))).toEqual({ text: 'Obemannad stuga. STF. 8 bäddar.', lank: { namn: 'ut.no', adress: 'https://www.ut.no/hytte/1' } })
    expect(stugfakta('Stugan', plats({ hemsida: 'javascript:alert(1)' }))?.lank).toBeNull()
    expect(stugfakta('Stugan', null)).toBeNull()
  })

  it('har en säker adress och inga tankstreck', () => {
    for (const { text, lank } of STUGFAKTA) {
      expect(lank.adress).toMatch(/^https:\/\//)
      expect(text).not.toMatch(/[–—]/)
    }
    expect(new Set(STUGFAKTA.map((s) => s.stuga)).size).toBe(STUGFAKTA.length)
  })
})
