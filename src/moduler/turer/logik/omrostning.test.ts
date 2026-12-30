import { describe, expect, it } from 'vitest'
import {
  alternativinfo,
  alternativtext,
  harDatumen,
  medEgnaSvar,
  passarFlest,
  saknarSvar,
  sorteraOmrostningar,
  svarPerVal,
  tolkaOmrostning,
  tomtAlternativ,
  type Alternativ,
  type Omrostning,
  type Svar,
} from './omrostning'

const alt = (id: string, svar: Record<string, Svar> = {}, mer: Partial<Alternativ> = {}): Alternativ => ({
  id,
  namn: id,
  kommentar: null,
  avresa: null,
  hemkomst: null,
  dagar: null,
  sortering: 1,
  svar: Object.entries(svar).map(([deltagare_id, s]) => ({ deltagare_id, svar: s })),
  ...mer,
})
const omr = (id: string, mer: Partial<Omrostning> = {}): Omrostning => ({ id, typ: 'plats', fraga: 'Vart?', avslutad: null, valt: null, skapad: '2027-01-01', alternativ: [], ...mer })
const person = (id: string, user_id: string | null = id, typ: 'person' | 'hund' = 'person') => ({ id, namn: id.toUpperCase(), user_id, typ })

describe('sorteraOmrostningar', () => {
  it('de öppna först och nyast överst, med alternativen i ordning', () => {
    const s = sorteraOmrostningar([
      omr('gammal', { avslutad: '2027-02-01' }),
      omr('forst', { skapad: '2027-01-01', alternativ: [alt('b', {}, { sortering: 2 }), alt('a')] }),
      omr('nyss', { avslutad: '2027-03-01' }),
      omr('sist', { skapad: '2027-01-02' }),
    ])
    expect(s.map((o) => o.id)).toEqual(['sist', 'forst', 'nyss', 'gammal'])
    expect(s[1].alternativ.map((a) => a.id)).toEqual(['a', 'b'])
  })
})

describe('alternativets text', () => {
  it('namnet med kommentar, eller datumen med vandringsdagarna', () => {
    expect(alternativtext(alt('Sarek'))).toBe('Sarek')
    expect(alternativinfo({ kommentar: 'Stugor', dagar: null })).toBe('Stugor')
    expect(alternativinfo({ kommentar: null, dagar: null })).toBeNull()
    expect(alternativtext({ namn: null, avresa: '2027-08-12', hemkomst: '2027-08-16' })).toBe('12–16 augusti 2027')
    expect(alternativinfo({ kommentar: null, dagar: 1 })).toBe('1 vandringsdag')
    expect(alternativinfo({ kommentar: null, dagar: 4 })).toBe('4 vandringsdagar')
  })
})

describe('svaren', () => {
  it('visar vilka som har svarat vad, i deltagarnas ordning och utan tomma val', () => {
    expect(svarPerVal(alt('x', { c: 'passar', a: 'passar', b: 'passar_inte' }), [person('a'), person('b'), person('c')])).toEqual([
      { varde: 'passar', namn: 'Passar', vilka: ['A', 'C'] },
      { varde: 'passar_inte', namn: 'Passar inte', vilka: ['B'] },
    ])
  })

  it('väntar på dem med konto som saknar svar på något alternativ, men inte på hunden eller den utan konto', () => {
    const o = omr('o', { alternativ: [alt('x', { a: 'passar', b: 'kanske' }), alt('y', { a: 'passar' })] })
    expect(saknarSvar(o, [person('a'), person('b'), person('c'), person('d', null), person('hund', null, 'hund')]).map((d) => d.id)).toEqual(['b', 'c'])
  })

  it('det som passar flest, vid lika det som passar minst antal dåligt, och inget när det är helt lika', () => {
    expect(passarFlest([alt('x', { a: 'passar' }), alt('y', { a: 'passar', b: 'passar' })])).toBe('y')
    expect(passarFlest([alt('x', { a: 'passar', b: 'passar_inte' }), alt('y', { a: 'passar', b: 'kanske' })])).toBe('y')
    expect(passarFlest([alt('x', { a: 'passar' }), alt('y', { a: 'passar' })])).toBeNull()
    expect(passarFlest([alt('x', { a: 'kanske' }), alt('y')])).toBeNull()
    expect(passarFlest([])).toBeNull()
  })

  it('visar det egna svaret innan det är sparat, i stället för det gamla', () => {
    const o = [omr('o', { alternativ: [alt('x', { jag: 'passar', b: 'kanske' }), alt('y')] })]
    const [ny] = medEgnaSvar(o, new Map([['x', 'passar_inte']]), 'jag')
    expect(ny.alternativ[0].svar).toEqual([{ deltagare_id: 'b', svar: 'kanske' }, { deltagare_id: 'jag', svar: 'passar_inte' }])
    expect(ny.alternativ[1].svar).toEqual([])
    expect(medEgnaSvar(o, new Map([['x', 'passar_inte']]), null)).toEqual(o)
  })
})

describe('harDatumen', () => {
  it('jämför datumen, och dagarna bara när alternativet har dem', () => {
    const tur = { avresa: '2027-08-12', hemkomst: '2027-08-16', dagar: 4 }
    expect(harDatumen(tur, { ...tur, dagar: null })).toBe(true)
    expect(harDatumen(tur, tur)).toBe(true)
    expect(harDatumen(tur, { ...tur, dagar: 5 })).toBe(false)
    expect(harDatumen(tur, { ...tur, avresa: '2027-08-11' })).toBe(false)
  })
})

describe('tolkaOmrostning', () => {
  const plats = (nyckel: string, namn: string, kommentar = '') => ({ ...tomtAlternativ(nyckel), namn, kommentar })
  const datum = (nyckel: string, avresa: string, hemkomst: string, dagar = '') => ({ ...tomtAlternativ(nyckel), nar: { avresa, hemkomst, dagar } })

  it('hoppar över tomma rader och tar bort mellanslag', () => {
    expect(tolkaOmrostning('plats', ' Vart? ', [plats('1', ' Sarek '), tomtAlternativ('2'), plats('3', 'Abisko', ' Nära tåget ')])).toEqual({
      ny: { typ: 'plats', fraga: 'Vart?', alternativ: [{ namn: 'Sarek', kommentar: '' }, { namn: 'Abisko', kommentar: 'Nära tåget' }] },
    })
  })

  it('datum får vandringsdagarna från resan när de inte är ifyllda', () => {
    expect(tolkaOmrostning('datum', 'När?', [datum('1', '2027-07-01', '2027-07-05', '4'), datum('2', '2027-08-01', '2027-08-03')])).toEqual({
      ny: {
        typ: 'datum',
        fraga: 'När?',
        alternativ: [
          { avresa: '2027-07-01', hemkomst: '2027-07-05', dagar: 4 },
          { avresa: '2027-08-01', hemkomst: '2027-08-03', dagar: 3 },
        ],
      },
    })
  })

  it('säger vad som är fel och på vilken rad', () => {
    const tva = [plats('1', 'Sarek'), plats('2', 'Abisko')]
    expect(tolkaOmrostning('eget', ' ', tva)).toMatchObject({ nyckel: 'fraga' })
    expect(tolkaOmrostning('eget', 'a'.repeat(121), tva)).toMatchObject({ nyckel: 'fraga' })
    expect(tolkaOmrostning('eget', 'Vad?', [tva[0], tomtAlternativ('2')])).toEqual({ fel: 'Fyll i minst 2 alternativ.' })
    expect(tolkaOmrostning('eget', 'Vad?', [tva[0], plats('2', '', 'Bara kommentar')])).toMatchObject({ nyckel: '2' })
    expect(tolkaOmrostning('eget', 'Vad?', [tva[0], plats('2', 'a'.repeat(81))])).toMatchObject({ nyckel: '2' })
    expect(tolkaOmrostning('eget', 'Vad?', [tva[0], plats('2', 'b', 'a'.repeat(201))])).toMatchObject({ nyckel: '2' })
    expect(tolkaOmrostning('eget', 'Vad?', [tva[0], plats('2', 'sarek')])).toMatchObject({ nyckel: '2', fel: 'Det här alternativet finns redan.' })
    const juli = datum('1', '2027-07-01', '2027-07-05')
    expect(tolkaOmrostning('datum', 'När?', [juli, datum('2', '2027-08-01', '')])).toMatchObject({ nyckel: '2', nar: { falt: 'datum' } })
    expect(tolkaOmrostning('datum', 'När?', [juli, datum('2', '2027-08-05', '2027-08-01')])).toMatchObject({ nyckel: '2', nar: { falt: 'datum' } })
    expect(tolkaOmrostning('datum', 'När?', [juli, datum('2', '2027-08-01', '2027-08-02', '3')])).toMatchObject({ nyckel: '2', nar: { falt: 'dagar' } })
    expect(tolkaOmrostning('datum', 'När?', [juli, { ...juli, nyckel: '2' }])).toMatchObject({ nyckel: '2', nar: { falt: 'datum' } })
  })
})
