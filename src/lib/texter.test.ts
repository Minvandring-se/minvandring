import { describe, expect, it } from 'vitest'
import { laddfelText, uppraknade } from './texter'

describe('laddfelText', () => {
  it('säger vad som inte gick att hämta, och samma råd överallt', () => {
    expect(laddfelText('dina turer')).toBe('Det gick inte att hämta dina turer. Kontrollera uppkopplingen och försök igen.')
    expect(laddfelText('katalogen')).toBe('Det gick inte att hämta katalogen. Kontrollera uppkopplingen och försök igen.')
  })
})

describe('uppraknade', () => {
  it('räknar upp med kommatecken och och', () => {
    expect(uppraknade([])).toBe('')
    expect(uppraknade(['Lisa'])).toBe('Lisa')
    expect(uppraknade(['Lisa', 'Erik'])).toBe('Lisa och Erik')
    expect(uppraknade(['Lisa', 'Erik', 'Anna'])).toBe('Lisa, Erik och Anna')
  })
})
