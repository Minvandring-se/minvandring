import { describe, expect, it } from 'vitest'
import { formateraVikt } from './viktformat'

describe('formateraVikt', () => {
  it('visar gram under 1000 g och kilo från 1000 g', () => {
    expect(formateraVikt(0)).toBe('0 g')
    expect(formateraVikt(850)).toBe('850 g')
    expect(formateraVikt(999)).toBe('999 g')
    expect(formateraVikt(1000)).toBe('1 kg')
    expect(formateraVikt(1250)).toBe('1,25 kg')
    expect(formateraVikt(2400)).toBe('2,4 kg')
    expect(formateraVikt(10000)).toBe('10 kg')
    expect(formateraVikt(12437)).toBe('12,44 kg')
  })
})
