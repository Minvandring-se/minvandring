import { describe, expect, it } from 'vitest'
import { dagvarning, hamnarUtanfor } from './dagandring'

describe('hamnarUtanfor', () => {
  // Testturen i buggjakten: 3 dagar och 1 reservdag. Reservdag 1 har nyckeln -1.
  const maltider = [{ dag: 1 }, { dag: 3 }, { dag: 3 }, { dag: -1 }]
  const etapper = [{ dag: 1 }, { dag: 2 }, { dag: 3 }]
  const fore = { dagar: 3, reservdagar: 1 }

  it('räknar dag 3 när turen kortas, men inte reservdagen', () => {
    expect(hamnarUtanfor(fore, { dagar: 2, reservdagar: 1 }, maltider, etapper)).toEqual({ maltider: 2, etapper: 1 })
  })

  it('räknar reservdagen när reservdagarna tas bort', () => {
    expect(hamnarUtanfor(fore, { dagar: 3, reservdagar: 0 }, maltider, etapper)).toEqual({ maltider: 1, etapper: 0 })
  })

  it('räknar inget när turen blir längre eller är oförändrad', () => {
    expect(hamnarUtanfor(fore, { dagar: 4, reservdagar: 2 }, maltider, etapper)).toEqual({ maltider: 0, etapper: 0 })
    expect(hamnarUtanfor(fore, fore, maltider, etapper)).toEqual({ maltider: 0, etapper: 0 })
  })

  it('räknar inte det som redan låg utanför turen', () => {
    expect(hamnarUtanfor(fore, fore, [{ dag: 5 }, { dag: -2 }], [{ dag: 4 }])).toEqual({ maltider: 0, etapper: 0 })
  })
})

describe('dagvarning', () => {
  it('säger vad som hamnar utanför och var det syns', () => {
    expect(dagvarning({ maltider: 0, etapper: 0 })).toBeNull()
    expect(dagvarning({ maltider: 3, etapper: 1 })).toBe('3 måltider och 1 etapp ligger på dagar som inte finns kvar efter ändringen. Allt sparas och visas för sig under Mat och Etapper.')
    expect(dagvarning({ maltider: 1, etapper: 0 })).toBe('1 måltid ligger på dagar som inte finns kvar efter ändringen. Allt sparas och visas för sig under Mat.')
    expect(dagvarning({ maltider: 0, etapper: 2 })).toBe('2 etapper ligger på dagar som inte finns kvar efter ändringen. Allt sparas och visas för sig under Etapper.')
  })
})
