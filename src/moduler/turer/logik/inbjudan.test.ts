import { describe, expect, it } from 'vitest'
import { borttagningsfraga, inbjudanRubrik, nastaSteg, tolkaForhandsvy, tolkaInbjudan } from './inbjudan'

const svar = { tur_id: 't1', namn: 'Sarek 2027', redan_med: false, personer: [{ id: 'd1', namn: 'Pichi' }] }

describe('tolkaInbjudan', () => {
  it('tolkar svaret från databasen', () => {
    expect(tolkaInbjudan(svar)).toEqual({ turId: 't1', turnamn: 'Sarek 2027', redanMed: false, personer: [{ id: 'd1', namn: 'Pichi' }] })
  })

  it('ger null när koden är fel eller svaret är trasigt', () => {
    expect(tolkaInbjudan(null)).toBeNull()
    expect(tolkaInbjudan('text')).toBeNull()
    expect(tolkaInbjudan({ namn: 'Utan id' })).toBeNull()
  })

  it('tål att personerna saknas eller är trasiga', () => {
    expect(tolkaInbjudan({ tur_id: 't1', namn: 'Tur' })?.personer).toEqual([])
    expect(tolkaInbjudan({ ...svar, personer: [null, { id: 'd2' }, { id: 'd3', namn: 'Eva' }] })?.personer).toEqual([{ id: 'd3', namn: 'Eva' }])
  })
})

describe('nastaSteg', () => {
  const inbjudan = tolkaInbjudan(svar)!

  it('frågar "Är du någon av de här?" när turen har personer utan konto', () => {
    expect(nastaSteg(inbjudan)).toBe('fraga')
  })

  it('går med direkt när det inte finns någon att vara', () => {
    expect(nastaSteg({ ...inbjudan, personer: [] })).toBe('ga-med')
  })

  it('öppnar turen utan frågor när man redan är med', () => {
    expect(nastaSteg({ ...inbjudan, redanMed: true })).toBe('oppna')
  })
})

describe('tolkaForhandsvy', () => {
  it('tar namn, datum, dagar och vem som bjuder in', () => {
    expect(tolkaForhandsvy({ namn: 'Kungsleden', avresa: '2027-08-07', hemkomst: '2027-08-13', dagar: 7, bjuder_in: 'Oscar', roll: 'editor' })).toEqual({
      turnamn: 'Kungsleden',
      avresa: '2027-08-07',
      hemkomst: '2027-08-13',
      dagar: 7,
      bjuderIn: 'Oscar',
    })
  })
  it('klarar det som saknas och stoppar det som inte ser ut som väntat', () => {
    expect(tolkaForhandsvy({ namn: 'Tur', avresa: null, hemkomst: 'i morgon', dagar: 0, bjuder_in: null })).toEqual({ turnamn: 'Tur', avresa: null, hemkomst: null, dagar: null, bjuderIn: null })
    expect(tolkaForhandsvy(null)).toBeNull()
    expect(tolkaForhandsvy({ namn: '' })).toBeNull()
  })
  it('skriver vem som bjuder in', () => {
    expect(inbjudanRubrik({ bjuderIn: 'Oscar' })).toBe('Oscar bjuder in dig till')
    expect(inbjudanRubrik({ bjuderIn: null })).toBe('Du är inbjuden till')
  })
})

describe('borttagningsfraga', () => {
  it('säger att länken byts bara när någon med konto tas bort', () => {
    expect(borttagningsfraga({ namn: 'Maja', user_id: 'm' }, 'jag')).toBe(
      'Ta bort Maja från turen? Inbjudningslänken byts, så att Maja inte kan gå med igen. Har du skickat länken till fler behöver de den nya.',
    )
    expect(borttagningsfraga({ namn: 'Fido', user_id: null }, 'jag')).toBe('Ta bort Fido från turen?')
    expect(borttagningsfraga({ namn: 'Jag', user_id: 'jag' }, 'jag')).toContain('Vill du lämna turen?')
  })
})
