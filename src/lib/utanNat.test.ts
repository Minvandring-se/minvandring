import { describe, expect, it } from 'vitest'
import { behallBara, glomAllt, glomAndras, glomTur, laggTillVantande, lasTur, lasVantande, sparaDel, sparadeTurer, sparaTur, taBortVantande, type VantandeBock } from './utanNat'
import type { Tur } from '@/lib/typer'

function minne(max = Infinity) {
  const m = new Map<string, string>()
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (v.length > max) throw new Error('QuotaExceededError')
      m.set(k, v)
    },
    removeItem: (k: string) => void m.delete(k),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size
    },
  }
}
const tur = (t: Partial<Tur> = {}): Tur => ({ id: 't1', namn: 'Sarek', destination: null, startpunkt: null, avresa: '2027-07-05', hemkomst: '2027-07-19', dagar: 14, reservdagar: 0, ...t })
const nu = new Date('2026-12-22T11:00:00Z')
const idag = '2026-12-22'
const lista = { rader: [], status: [], hamtad: nu.toISOString() }

describe('turen på telefonen', () => {
  it('sparas med packlistan, som står kvar när turen sparas igen', () => {
    const l = minne()
    sparaTur(l, 'jag', tur(), [], nu, idag)
    sparaDel(l, 'jag', 't1', { lista })
    sparaTur(l, 'jag', tur({ namn: 'Nytt namn' }), [], nu, idag)
    expect(lasTur(l, 'jag', 't1')).toMatchObject({ tur: { namn: 'Nytt namn' }, lista })
  })

  it('läses bara av samma konto', () => {
    const l = minne()
    sparaTur(l, 'jag', tur(), [], nu, idag)
    expect(lasTur(l, 'elis', 't1')).toBeNull()
    expect(sparadeTurer(l, 'elis')).toEqual([])
    expect(lasTur(l, '', 't1')).toBeNull()
  })

  it('sparar inte en packlista för en tur som inte är sparad', () => {
    const l = minne()
    sparaDel(l, 'jag', 't1', { lista })
    expect(l.m.size).toBe(0)
  })

  it('sparar inte en tur som är slut, och tar bort den om den var sparad', () => {
    const l = minne()
    sparaTur(l, 'jag', tur({ hemkomst: '2026-12-22' }), [], nu, idag)
    expect(l.m.size).toBe(1)
    sparaTur(l, 'jag', tur({ hemkomst: '2026-12-21' }), [], nu, idag)
    expect(l.m.size).toBe(0)
    // Utan hemkomst räknas vandringsdagarna, och utan datum är turen inte slut.
    sparaTur(l, 'jag', tur({ avresa: '2026-12-20', hemkomst: null, dagar: 2 }), [], nu, idag)
    expect(l.m.size).toBe(0)
    sparaTur(l, 'jag', tur({ avresa: '2026-12-20', hemkomst: null, dagar: 3 }), [], nu, idag)
    sparaTur(l, 'jag', tur({ id: 't2', avresa: null, hemkomst: null }), [], nu, idag)
    expect(l.m.size).toBe(2)
  })

  it('läser inte trasigt innehåll eller en annan version', () => {
    const l = minne()
    l.m.set('minvandring-utan-nat:jag:t1', '{trasigt')
    expect(lasTur(l, 'jag', 't1')).toBeNull()
    l.m.set('minvandring-utan-nat:jag:t1', JSON.stringify({ version: 0, tur: tur(), deltagare: [] }))
    expect(lasTur(l, 'jag', 't1')).toBeNull()
  })

  it('lämnar ingen gammal kopia när lagringen är full', () => {
    const l = minne(500)
    sparaTur(l, 'jag', tur(), [], nu, idag)
    expect(l.m.size).toBe(1)
    sparaDel(l, 'jag', 't1', { lista: { ...lista, hamtad: 'x'.repeat(600) } })
    expect(l.m.size).toBe(0)
  })
})

describe('raderingen', () => {
  function fylld() {
    const l = minne()
    l.m.set('minvandring-tema', 'mork')
    sparaTur(l, 'jag', tur(), [], nu, idag)
    sparaTur(l, 'jag', tur({ id: 't2', namn: 'Abisko', avresa: null, hemkomst: null }), [], nu, idag)
    sparaTur(l, 'elis', tur({ id: 't3' }), [], nu, idag)
    return l
  }

  it('tar allt vid utloggning men rör inte andra inställningar', () => {
    const l = fylld()
    glomAllt(l)
    expect([...l.m.keys()]).toEqual(['minvandring-tema'])
  })

  it('tar det andra konton sparat', () => {
    const l = fylld()
    glomAndras(l, 'elis')
    expect(sparadeTurer(l, 'jag')).toEqual([])
    expect(sparadeTurer(l, 'elis')).toHaveLength(1)
  })

  it('tar turer man inte längre är med i och turer som är slut, men aldrig någon annans', () => {
    const l = fylld()
    behallBara(l, 'jag', ['t1'], idag)
    expect(sparadeTurer(l, 'jag').map((s) => s.tur.id)).toEqual(['t1'])
    behallBara(l, 'jag', ['t1'], '2027-07-20')
    expect(sparadeTurer(l, 'jag')).toEqual([])
    expect(sparadeTurer(l, 'elis')).toHaveLength(1)
  })

  it('klarar en avstängd lagring', () => {
    expect(() => {
      glomAllt(null)
      sparaTur(null, 'jag', tur(), [], nu, idag)
    }).not.toThrow()
    expect(sparadeTurer(null, 'jag')).toEqual([])
  })
})

it('visar den närmaste turen först och de utan datum sist', () => {
  const l = minne()
  for (const t of [tur({ id: 'a', avresa: null, hemkomst: null }), tur({ id: 'b' }), tur({ id: 'c', avresa: '2027-01-02', hemkomst: null })]) sparaTur(l, 'jag', t, [], nu, idag)
  expect(sparadeTurer(l, 'jag').map((s) => s.tur.id)).toEqual(['c', 'b', 'a'])
})

describe('bockarna som väntar på nät', () => {
  const bock = (b: Partial<VantandeBock> = {}): VantandeBock => ({ nyckel: 'r1:jag', turId: 't1', deltagareId: 'd1', typ: 'rad', id: 'r1', namn: 'Tält', varde: true, ...b })

  it('ligger kvar tills de är sparade, med det sista trycket', () => {
    const l = minne()
    laggTillVantande(l, 'jag', bock())
    laggTillVantande(l, 'jag', bock({ varde: false }))
    laggTillVantande(l, 'jag', bock({ nyckel: 'r2:jag', turId: 't2' }))
    expect(lasVantande(l, 'jag')).toEqual([bock({ varde: false }), bock({ nyckel: 'r2:jag', turId: 't2' })])
    // Det sparade var ett äldre tryck.
    taBortVantande(l, 'jag', bock({ varde: true }))
    expect(lasVantande(l, 'jag')).toHaveLength(2)
    taBortVantande(l, 'jag', bock({ varde: false }))
    taBortVantande(l, 'jag', bock({ nyckel: 'r2:jag', turId: 't2' }))
    expect(l.m.size).toBe(0)
  })

  it('sparar aldrig namnet på en sak i Alltid med', () => {
    const l = minne()
    laggTillVantande(l, 'jag', bock({ typ: 'alltid-med', namn: 'Hjärtmedicin' }))
    expect([...l.m.values()].join()).not.toContain('Hjärtmedicin')
    expect(lasVantande(l, 'jag')[0].namn).toBeNull()
  })

  it('räknas inte som en sparad tur, och en annan kan inte läsa dem', () => {
    const l = minne()
    laggTillVantande(l, 'jag', bock())
    expect(sparadeTurer(l, 'jag')).toEqual([])
    expect([lasVantande(l, 'elis'), lasVantande(l, ''), lasVantande(null, 'jag')]).toEqual([[], [], []])
  })

  it('blir kvar när turen är slut, men inte när man inte längre är med', () => {
    const l = minne()
    laggTillVantande(l, 'jag', bock())
    sparaTur(l, 'jag', tur({ hemkomst: '2026-12-01', avresa: '2026-11-20' }), [], nu, idag)
    behallBara(l, 'jag', ['t1'], idag)
    expect(lasVantande(l, 'jag')).toHaveLength(1)
    behallBara(l, 'jag', ['t2'], idag)
    expect(lasVantande(l, 'jag')).toEqual([])
    laggTillVantande(l, 'jag', bock())
    glomTur(l, 'jag', 't1')
    expect(l.m.size).toBe(0)
  })

  it('raderas vid utloggning och för andra konton, och klarar trasigt innehåll', () => {
    const l = minne()
    laggTillVantande(l, 'elis', bock())
    glomAndras(l, 'jag')
    expect(l.m.size).toBe(0)
    laggTillVantande(l, 'jag', bock())
    glomAllt(l)
    expect(l.m.size).toBe(0)
    l.setItem('minvandring-utan-nat:jag:t1:bockar', '{trasigt')
    expect(lasVantande(l, 'jag')).toEqual([])
  })
})
