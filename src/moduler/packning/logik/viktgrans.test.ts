import { describe, expect, it } from 'vitest'
import type { PackradRad } from '@/lib/typer'
import { granstext, gransText, harPlats, kanLamnas, overGrans, tolkaGrans } from './viktgrans'

describe('tolkaGrans', () => {
  it('läser kilo med och utan decimal och enhet', () => {
    expect(['14', ' 14,5 ', '14.5 kg', '9kg'].map(tolkaGrans)).toEqual([14, 14.5, 14.5, 9].map((kg) => ({ ok: true, kg })))
  })
  it('stoppar tomt, gram, två decimaler och orimliga tal', () => {
    for (const t of ['', 'tung', '14,55', '-3', '0', '0,9', '100,1', '14000', '14 g']) expect(tolkaGrans(t).ok, t).toBe(false)
    expect(tolkaGrans('1').ok && tolkaGrans('100').ok).toBe(true)
  })
  it('skrivs tillbaka som den lästes', () => {
    expect([gransText(14), gransText(14.5)]).toEqual(['14', '14,5'])
  })
})

describe('gränsen mot startvikten', () => {
  it('är över först när vikten passerar gränsen', () => {
    expect([overGrans(14000, 14), overGrans(14001, 14), overGrans(15200, 14), overGrans(15200, null), overGrans(15200, undefined)]).toEqual([0, 1, 1200, 0, 0])
  })
  it('säger över, kvar och precis på', () => {
    expect(granstext(15200, 14, 'din', false)).toBe('1,2 kg över din maxvikt')
    expect(granstext(11200, 14, 'sin', false)).toBe('2,8 kg kvar till sin maxvikt')
    expect(granstext(14000, 14, 'din', false)).toBe('precis på din maxvikt')
  })
  it('lovar inte mer än den vet när vikter saknas', () => {
    expect(granstext(15200, 14, 'din', true)).toBe('minst 1,2 kg över din maxvikt')
    expect(granstext(11200, 14, 'din', true)).toBe('högst 2,8 kg kvar till din maxvikt')
    expect(granstext(14000, 14, 'din', true)).toBe('minst på din maxvikt')
  })
})

const rad = (id: string, del: Partial<PackradRad>) => ({ id, namn: id, antal: 1, vikt_g: 100, typ: 'ryggsack', med: true, alla: false, gemensam: true, bars_av: 'anna', ...del }) as PackradRad

describe('förslagen när någon är över', () => {
  it('det gemensamma jag bär, tyngst först', () => {
    const rader = [
      rad('Kök', { vikt_g: 400 }),
      rad('Gas', { vikt_g: 380, antal: 2 }),
      rad('Tält', { vikt_g: 2100 }),
      rad('Eget', { gemensam: false, vikt_g: 5000 }),
      rad('Eriks', { bars_av: 'erik', vikt_g: 5000 }),
      rad('Hemma', { med: false, vikt_g: 5000 }),
      rad('Karta', { vikt_g: null }),
      rad('Såg', { vikt_g: 300 }),
    ]
    expect(kanLamnas(rader, 'anna').map((r) => [r.rad.id, r.vikt])).toEqual([['Tält', 2100], ['Gas', 760], ['Kök', 400]])
  })
  it('den som har mest kvar, bara när gränsen och alla vikter finns', () => {
    const p = (id: string, start: number, grans: number | null, saknas = 0) => ({ id, grans, vikt: { start, saknas } })
    const anna = p('anna', 16000, 14)
    expect(harPlats([anna, p('erik', 9000, 14), p('ulla', 8000, 15), p('bo', 2000, null), p('vide', 1000, 20, 2)], 'anna')).toMatchObject({ person: { id: 'ulla' }, kvar: 7000 })
    expect(harPlats([anna, p('erik', 14000, 14), p('bo', 2000, null)], 'anna')).toBeNull()
  })
})
