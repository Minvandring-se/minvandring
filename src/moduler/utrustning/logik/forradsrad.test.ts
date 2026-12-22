import { describe, expect, it } from 'vitest'
import { listnamn, raddelar, versionstext } from './forradsrad'
import type { ForradsProdukt, Forradssak } from '@/lib/typer'

function produkt(delar: Partial<ForradsProdukt>): ForradsProdukt {
  return {
    id: 'p',
    marke: 'Fjällräven',
    modell: 'M',
    packvikt_g: 500,
    kontrollerad: null,
    granskad: null,
    kalla_typ: 'tillverkare',
    version: null,
    underkategori: 'ryggsack',
    minvikt_g: null,
    kalla: 'https://exempel.se',
    egenskaper: {},
    ...delar,
  }
}

function sak(delar: Partial<Forradssak>): Forradssak {
  return { id: 'x', produkt_id: 'p', namn: 'Sak', kategori: 'ovrigt', underkategori: null, antal: 1, vikt_g: 500, typ: 'ryggsack', notering: null, ...delar }
}

describe('raddelar', () => {
  it('visar underkategori, kön och storlek för en jacka under Jackor, utan upprepat märke', () => {
    const jacka = sak({
      namn: 'Fjällräven Keb Eco-Shell Jacket M',
      kategori: 'klader',
      underkategori: 'regnklader',
      storlek: 'L',
      produkter: produkt({ underkategori: 'regnklader', egenskaper: { kon: 'herr', viktstorlek: 'M' } }),
    })
    expect(raddelar(jacka, null, 'Jackor')).toEqual(['Regnkläder', 'Herr', 'L'])
  })

  it('hoppar över underkategorin när gruppens rubrik redan säger den', () => {
    const panna = sak({ namn: 'Trangia Frypan 25', kategori: 'kok', underkategori: 'kastrull', produkter: produkt({ marke: 'Trangia', version: 'HA', underkategori: 'kastrull' }) })
    expect(raddelar(panna, 'Ingår i ditt kök', 'Kokkärl och stekpannor')).toEqual(['HA', 'Ingår i ditt kök'])
  })

  it('döljer One Size och en version som bara upprepar kön', () => {
    const stavar = sak({ namn: 'Black Diamond Alpine Carbon Cork', kategori: 'prylar', produkter: produkt({ marke: 'Black Diamond', version: 'One Size', underkategori: 'stavar' }) })
    expect(raddelar(stavar, null, null)).not.toContain('One Size')
    const kalsonger = sak({ namn: 'Woolpower Long Johns Lite', kategori: 'klader', underkategori: 'understall', storlek: 'M', produkter: produkt({ marke: 'Woolpower', version: 'Herr', underkategori: 'understall', egenskaper: { kon: 'herr' } }) })
    expect(raddelar(kalsonger, null, 'Underställ')).toEqual(['Herr', 'M'])
  })

  it('visar märket när namnet inte börjar med det', () => {
    expect(raddelar(sak({ namn: 'Min ryggsäck', kategori: 'packning', underkategori: 'ryggsack', produkter: produkt({}) }), null, null)).toEqual(['Ryggsäck', 'Fjällräven'])
  })

  it('en egen sak utan katalog visar bara underkategorin', () => {
    expect(raddelar(sak({ produkt_id: null, namn: 'Kåsa', kategori: 'kok', underkategori: 'kasa' }), null, null)).toEqual(['Kåsa och mugg'])
  })
})

describe('version och storlek i packlistan', () => {
  it('skiljer två storlekar av samma modell åt', () => {
    expect(versionstext({ namn: 'Fjällräven Abisko Three Seasons', produkter: produkt({ version: 'Long', underkategori: 'sovsack' }) })).toBe('Long')
  })

  it('visar herr eller dam och storleken för kläder, och tar bort M sist i namnet', () => {
    const jacka = { namn: 'Fjällräven Keb Jacket M', storlek: 'L', produkter: produkt({ underkategori: 'regnklader', egenskaper: { kon: 'herr' } }) }
    expect(versionstext(jacka)).toBe('Herr · L')
    expect(listnamn(jacka)).toBe('Fjällräven Keb Jacket')
  })

  it('upprepar inte versionen när namnet redan slutar med den', () => {
    expect(versionstext({ namn: 'Nordisk Halland 2 LW 2.0', produkter: produkt({ version: '2.0', underkategori: 'talt' }) })).toBeNull()
  })

  it('säger inget om One Size eller en egen sak', () => {
    expect(versionstext({ namn: 'Stavar', produkter: produkt({ version: 'One Size', underkategori: 'stavar' }) })).toBeNull()
    expect(versionstext({ namn: 'Min kåsa M', storlek: 'M', produkter: null })).toBeNull()
    expect(listnamn({ namn: 'Min kåsa M', produkter: null })).toBe('Min kåsa M')
  })
})
