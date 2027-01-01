import { describe, expect, it } from 'vitest'
import { givenTur, turdatum, turerAttPackaI, type MinTur } from './forradTillTur'

const tur = (namn: string, avresa: string | null, roll = 'owner'): MinTur => ({ turId: namn, namn, avresa, hemkomst: null, dagar: 3, deltagareId: `d-${namn}`, roll })

describe('turerAttPackaI', () => {
  it('visar bara turer där man får ändra packlistan', () => {
    expect(turerAttPackaI([tur('A', null, 'viewer'), tur('B', null, 'editor'), tur('C', null)], '2026-11-29').map((t) => t.namn)).toEqual(['B', 'C'])
  })

  it('kommande turer först, närmast först, sedan utan datum och sist de som har varit', () => {
    const turer = [tur('Förra året', '2025-08-01'), tur('Utan datum', null), tur('Fjällen', '2027-07-10'), tur('Sörmland', '2026-12-04'), tur('I somras', '2026-07-01')]
    expect(turerAttPackaI(turer, '2026-11-29').map((t) => t.namn)).toEqual(['Sörmland', 'Fjällen', 'Utan datum', 'I somras', 'Förra året'])
  })

  it('räknar en tur som börjar i dag som kommande', () => {
    expect(turerAttPackaI([tur('Gammal', '2026-01-01'), tur('I dag', '2026-11-29')], '2026-11-29')[0].namn).toBe('I dag')
  })
})

describe('givenTur', () => {
  it('är den enda turen som inte har varit, och annars väljer man själv', () => {
    const idag = '2026-11-29'
    expect(givenTur([tur('Halvön', '2027-06-18'), tur('I somras', '2026-07-01')], idag)?.namn).toBe('Halvön')
    expect(givenTur([tur('Utan datum', null)], idag)?.namn).toBe('Utan datum')
    expect(givenTur([tur('Halvön', '2027-06-18'), tur('Utan datum', null)], idag)).toBeNull()
    expect(givenTur([tur('I somras', '2026-07-01')], idag)).toBeNull()
  })
})

describe('turdatum', () => {
  it('visar datumet, och att en tur har varit', () => {
    const t = { avresa: '2026-08-12', hemkomst: '2026-08-16', dagar: 5 }
    expect(turdatum(t, '2026-08-01')).toBe('12–16 augusti 2026')
    expect(turdatum(t, '2026-08-14')).toBe('12–16 augusti 2026')
    expect(turdatum(t, '2026-12-29')).toBe('Tidigare, 12–16 augusti 2026')
    expect(turdatum({ avresa: null, hemkomst: null, dagar: null }, '2026-12-29')).toBe('Inget datum')
  })
})
