import { describe, expect, it } from 'vitest'
import { initialer, laddfelText, uppraknade, hallIhop } from './texter'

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

describe('initialer', () => {
  it('gör initialer av namn', () => {
    expect(initialer('Oscar Medelin')).toBe('OM')
    expect(initialer('anna')).toBe('A')
    expect(initialer('  Eva  Lisa  Karlsson ')).toBe('EK')
    expect(initialer('')).toBe('?')
  })

  it('delar inte en emoji i namnet på mitten', () => {
    expect(initialer('🐕 Rex')).toBe('🐕R')
    expect(initialer('Åsa 🏔')).toBe('Å🏔')
    expect(initialer('🥾')).toBe('🥾')
  })
})

describe('hallIhop', () => {
  it('håller ihop tal och enhet och tecknet ×', () => {
    expect(hallIhop('Gas, 2 × 450 g + 230 g')).toBe('Gas, 2\u00a0×\u00a0450\u00a0g + 230\u00a0g')
    expect(hallIhop('Tält 2,6 kg')).toBe('Tält 2,6\u00a0kg')
    expect(hallIhop('Gas till köket')).toBe('Gas till köket')
    expect(hallIhop('Torkad svamp, 10 g och 4 dl, 0,5 st och 2 påsar')).toBe('Torkad svamp, 10\u00a0g och 4\u00a0dl, 0,5\u00a0st och 2\u00a0påsar')
    // Ord som bara börjar som en enhet hålls inte ihop.
    expect(hallIhop('3 stora')).toBe('3 stora')
  })
})
