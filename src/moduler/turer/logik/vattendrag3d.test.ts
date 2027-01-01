import { describe, expect, it } from 'vitest'
import { tolkaVattendrag, vattennamn, type Vattendrag } from '@/moduler/turer/logik/vattendrag3d'

describe('vattendragen i 3D', () => {
  it('räknar ut punkterna ur stegen', () => {
    expect(tolkaVattendrag({ vatten: [[3, 'Rapaätno', 175000, 672000, 10, -5, 0, 20]] })).toEqual([
      { storlek: 3, namn: 'Rapaätno', linje: [[17.5, 67.2], [17.501, 67.1995], [17.501, 67.2015]] },
    ])
  })

  it('säger till när filen har fel form', () => {
    for (const fil of [null, {}, { vatten: [[4, '', 1, 1, 1, 1]] }, { vatten: [[1, '', 1, 1, 1]] }, { vatten: [[1, null, 1, 1, 1, 1]] }]) expect(() => tolkaVattendrag(fil)).toThrow('fel form')
  })

  it('skriver namnet en gång på en kort bäck och flera gånger längs en lång älv', () => {
    const drag = (namn: string, grader: number): Vattendrag => ({ storlek: 2, namn, linje: Array.from({ length: 21 }, (_, i) => [17, 67 + (grader * i) / 20]) })
    const namn = vattennamn([drag('Bäcken', 0.02), drag('Bäcken', 0.02), drag('Älven', 0.5), drag('', 0.5)]).map((n) => n.namn)
    expect(namn.filter((n) => n === 'Bäcken')).toHaveLength(1)
    expect(namn.filter((n) => n === 'Älven')).toHaveLength(3)
    expect(namn).not.toContain('')
  })
})
