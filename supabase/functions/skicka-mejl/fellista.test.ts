import { describe, expect, it } from 'vitest'
import { fellistemejl, MAX_RADER, mottagare, type Felrad } from './fellista'

const rad = (r: Partial<Felrad> = {}): Felrad => ({ id: 1, typ: 'databas', kod: '42501', plats: 'POST notisinstallningar', sida: '/installningar', version: 'abc1234', antal: 5, nya: 3, senast: '2026-12-29T10:15:00Z', ...r })

describe('mejlet med fellistan', () => {
  it('räknar de nya felen och säger vad, var, vilken version och när', () => {
    const m = fellistemejl([rad(), rad({ id: 2, typ: 'sida', kod: 'TypeError', nya: 1 })], 'MinVandring <noreply@minvandring.se>', 'a@exempel.se, b@exempel.se')
    expect(m.subject).toBe('4 fel i MinVandring')
    expect(m.to).toEqual(['a@exempel.se', 'b@exempel.se'])
    for (const del of ['3 st: Databasen svarade med ett fel', '/installningar', '42501, POST notisinstallningar', 'abc1234', '2026-12-29 11:15', 'Sidan gick inte att visa']) expect(m.text).toContain(del)
    expect(fellistemejl([rad({ nya: 1 })], 'x', 'a@exempel.se').subject).toBe('1 fel i MinVandring')
  })

  it('kortar en lång lista och gör texten säker i HTML', () => {
    const m = fellistemejl(Array.from({ length: MAX_RADER + 5 }, (_, id) => rad({ id, plats: '<b>x' })), 'x', 'a@exempel.se')
    expect(m.text).toContain('Och 5 till.')
    expect(m.html).not.toContain('<b>')
  })

  it('tål en tom adress', () => expect(mottagare(' , ')).toEqual([]))
})
