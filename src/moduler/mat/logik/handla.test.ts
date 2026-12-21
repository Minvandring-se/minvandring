import { describe, expect, it } from 'vitest'
import { avdelningFor } from './handla'

// Att nycklarna stämmer med databasen testas i supabase/rls.test.ts.

describe('avdelningFor', () => {
  it('använder den valda avdelningen', () => {
    expect(avdelningFor('Mjölk', 'fryst')).toBe('fryst')
  })

  it('gissar utifrån namnet', () => {
    expect(avdelningFor('Mjölk', null)).toBe('mejeri')
    expect(avdelningFor('Kokosmjölk', null)).toBe('kryddor_konserver')
    expect(avdelningFor('Vetemjöl', null)).toBe('torrvaror')
    expect(avdelningFor('Knäckebröd', null)).toBe('brod')
    expect(avdelningFor('Laxfilé', null)).toBe('kott_fisk')
    expect(avdelningFor('Potatismos pulver', null)).toBe('torrvaror')
    expect(avdelningFor('Potatis', null)).toBe('frukt_gront')
    expect(avdelningFor('Havregryn', null)).toBe('torrvaror')
    expect(avdelningFor('Mörk choklad', null)).toBe('snacks')
    expect(avdelningFor('Snabbkaffe', null)).toBe('dryck')
  })

  it('väljer det längsta ord som passar, och korta ord bara som hela ord', () => {
    // Listan ur felsökningen av matdelen, där gissningen blev fel förut.
    const vantat: Record<string, string> = {
      Kanelbulle: 'brod',
      Pepparkakor: 'snacks',
      'Saltade jordnötter': 'snacks',
      'Salta pinnar': 'snacks',
      Sojamjölk: 'mejeri',
      Vetemjöl: 'torrvaror',
      Frukostflingor: 'torrvaror',
      Rostbiff: 'kott_fisk',
      Torskfilé: 'kott_fisk',
      Äggnudlar: 'torrvaror',
      Ostbågar: 'snacks',
      Baguette: 'brod',
      Latte: 'dryck',
      Vattenmelon: 'frukt_gront',
      Krisprolls: 'brod',
      Morötter: 'frukt_gront',
      Buljongdryck: 'dryck',
      Olivolja: 'kryddor_konserver',
      Havredryck: 'dryck',
      Mjukost: 'mejeri',
      Leverpastej: 'kott_fisk',
      Honungsmelon: 'frukt_gront',
      'Rostad lök': 'kryddor_konserver',
      Pulverkaffe: 'dryck',
      Te: 'dryck',
      Ost: 'mejeri',
      Ris: 'torrvaror',
      Salt: 'kryddor_konserver',
      Laxfilé: 'kott_fisk',
    }
    expect(Object.fromEntries(Object.keys(vantat).map((n) => [n, avdelningFor(n, null)]))).toEqual(vantat)
  })

  it('lägger mjöl, mjölblandningar och bakning bland torrvarorna, och citronsaft bland kryddorna', () => {
    for (const namn of ['Rågmjöl', 'Dinkelmjöl', 'Majsmjöl', 'Potatismjöl', 'Mjölblandning glutenfri', 'Pannkaksmix', 'Bakpulver', 'Torrjäst', 'Mannagryn', 'Grahamsgröt'])
      expect(avdelningFor(namn, null), namn).toBe('torrvaror')
    for (const namn of ['Citronsaft', 'Limesaft', 'Citronjuice konc. konserv.']) expect(avdelningFor(namn, null), namn).toBe('kryddor_konserver')
  })

  it('läser början av namnet före med, utan, i och komma', () => {
    const vantat: Record<string, string> = {
      'Lax kokt m. salt': 'kott_fisk',
      'Ris råris kokt m. salt': 'torrvaror',
      'Tonfisk i olja konserv. avrunnen': 'kryddor_konserver',
      'Hårt bröd vete m. socker kanel': 'brod',
      'Pasta med pesto': 'torrvaror',
      'Kycklingfilé, strimlad': 'kott_fisk',
    }
    expect(Object.fromEntries(Object.keys(vantat).map((n) => [n, avdelningFor(n, null)]))).toEqual(vantat)
  })

  it('känner igen sista ledet i sammansatta ord', () => {
    const vantat: Record<string, string> = {
      Falukorv: 'kott_fisk',
      Nötkött: 'kott_fisk',
      'Sött vetebröd': 'brod',
      Korvbröd: 'brod',
      Hallonsaft: 'dryck',
      Blåbärssylt: 'kryddor_konserver',
      Rapsolja: 'kryddor_konserver',
      Solrosolja: 'kryddor_konserver',
      Morotsjuice: 'dryck',
      Grönkål: 'frukt_gront',
      Purjolök: 'frukt_gront',
      Risottoris: 'torrvaror',
      Frukost: 'ovrigt',
    }
    expect(Object.fromEntries(Object.keys(vantat).map((n) => [n, avdelningFor(n, null)]))).toEqual(vantat)
  })

  it('känner igen vanliga köttsorter, fiskar, frukter och rotfrukter', () => {
    const vantat: Record<string, string> = {
      'Lamm bog rå': 'kott_fisk',
      'Gris kött kokt m. salt': 'kott_fisk',
      'Hjort färs': 'kott_fisk',
      'Kolja rå': 'kott_fisk',
      Hallon: 'frukt_gront',
      Jordgubbar: 'frukt_gront',
      Palsternacka: 'frukt_gront',
      Rödbeta: 'frukt_gront',
      Kantareller: 'frukt_gront',
      Tofu: 'kott_fisk',
      Margarin: 'mejeri',
      Fiskpinnar: 'fryst',
    }
    expect(Object.fromEntries(Object.keys(vantat).map((n) => [n, avdelningFor(n, null)]))).toEqual(vantat)
  })

  it('lägger det som inte går att gissa i Övrigt, och struntar i en okänd vald avdelning', () => {
    expect(avdelningFor('Tändstickor', null)).toBe('ovrigt')
    expect(avdelningFor('Tändstickor', 'okand')).toBe('ovrigt')
  })
})

