import { describe, expect, it } from 'vitest'
import { antalsrad, listnamn, patrontext, raddelar, styckvikt, variantkolumn, versionstext, versionUtanGas, radvariant, namnMedSlut } from './forradsrad'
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
    expect(versionstext({ namn: 'Min jacka', storlek: null, produkter: null })).toBeNull()
  })

  it('visar storleken på ett eget plagg', () => {
    expect(versionstext({ namn: 'Min jacka', storlek: 'M', produkter: null })).toBe('M')
    expect(radvariant({ namn: 'Min jacka', storlek: 'M', produkter: null })).toBe('M')
    expect(listnamn({ namn: 'Min kåsa M', produkter: null })).toBe('Min kåsa M')
  })
})

describe('raden i förrådets lista', () => {
  const produkt = (p: object) => ({ version: null, underkategori: 'ryggsack', egenskaper: {}, ...p }) as never
  it('visar storleken eller versionen, och för kläder bara storleken', () => {
    expect(radvariant({ namn: 'Fjällräven Abisko Hike 35', produkter: produkt({ version: 'M/L' }) })).toBe('M/L')
    expect(radvariant({ namn: 'Gregory Stout 45', produkter: produkt({ version: 'One Size' }) })).toBeNull()
    expect(radvariant({ namn: 'Regnjacka', storlek: 'L', produkter: produkt({ version: 'Herr', underkategori: 'regnklader', egenskaper: { kon: 'herr' } }) })).toBe('L')
    expect(radvariant({ namn: 'Kåsa' })).toBeNull()
  })

  it('håller ihop namnets slut, så att ett kort ord aldrig står ensamt med storleken', () => {
    const delat = (n: string) => [namnMedSlut(n).borjan, namnMedSlut(n).slut]
    expect(delat('Bergans Vega Down Hood Jacket')).toEqual(['Bergans Vega Down Hood ', 'Jacket'])
    expect(delat('Craghoppers NosiLife Pro Skort II')).toEqual(['Craghoppers NosiLife Pro ', 'Skort II'])
    expect(delat('Fjällräven Abisko Hike 35')).toEqual(['Fjällräven Abisko ', 'Hike 35'])
    expect(delat('Packpåse 8 l')).toEqual(['Packpåse ', '8 l'])
    expect(delat('Kåsa')).toEqual(['', 'Kåsa'])
    // Ett långt ord före bryts hellre än att det blir ett stort tomrum.
    expect(delat('Något Säkerhetsutrustningen X')).toEqual(['Något Säkerhetsutrustningen ', 'X'])
  })
})

describe('gasen i en patron', () => {
  const patron = (egenskaper: Record<string, unknown>, vikt_g: number | null = 390) =>
    sak({ vikt_g, underkategori: 'bransle', produkter: produkt({ underkategori: 'bransle', version: '230 g', egenskaper }) })

  it('säger vad som är gas och vad som är hela patronen', () => {
    expect(patrontext(patron({ typ: 'skruvpatron', bransle_g: 230 }))).toBe('230 g gas, hela patronen 390 g')
  })
  it('gissar aldrig: utan mängd sägs inget, och en vikt som inte är mer än gasen är inte hela patronen', () => {
    expect(patrontext(patron({ typ: 'skruvpatron' }))).toBeNull()
    expect(patrontext(sak({ namn: 'Gas 230 g', underkategori: 'bransle' }))).toBeNull()
    expect(patrontext(patron({ typ: 'skruvpatron', bransle_g: 230 }, null))).toBe('230 g gas i patronen')
    expect(patrontext(patron({ typ: 'skruvpatron', bransle_g: 230 }, 230))).toBe('230 g gas i patronen')
  })
  it('gäller bara gas, inte sprit', () => {
    expect(patrontext(patron({ typ: 'sprit', bransle_g: 800 }))).toBeNull()
  })
  it('har man flera står antalet först, och i en bred lista att varianten är gasen', () => {
    const tva = { ...patron({ typ: 'skruvpatron', bransle_g: 230 }), antal: 2 }
    expect(antalsrad(tva)).toBe('2 st · 230 g gas, hela patronen 390 g')
    expect(variantkolumn(tva)).toBe('230 g gas')
    expect(variantkolumn(patron({ typ: 'skruvpatron' }))).toBe('230 g')
    const vinter = { ...tva, produkter: { ...tva.produkter!, version: 'Winter' } }
    expect(variantkolumn(vinter)).toBe('Winter, 230 g gas')
  })
  it('en version som bara är gasens vikt står inte två gånger', () => {
    expect(versionUtanGas(patron({ typ: 'skruvpatron', bransle_g: 230 }))).toBeNull()
    expect(versionUtanGas(patron({ typ: 'skruvpatron' }))).toBe('230 g')
  })
})

describe('antalet och vikten per styck', () => {
  const kastrull = (delar: Partial<Forradssak> = {}) => sak({ produkt_id: null, kategori: 'kok', underkategori: 'kastrull', vikt_g: 60, antal: 3, ...delar })

  it('står bara när man har flera', () => {
    expect(antalsrad(kastrull())).toBe('3 st · 60 g per styck')
    expect(antalsrad(kastrull({ antal: 1 }))).toBeNull()
  })
  it('saknas vikten står bara antalet, aldrig 0 g', () => {
    expect(antalsrad(kastrull({ vikt_g: null }))).toBe('3 st')
    expect(styckvikt(kastrull({ vikt_g: null }))).toBeNull()
  })
  it('det som katalogen väger i par räknas i par', () => {
    expect(antalsrad(sak({ produkt_id: null, kategori: 'klader', underkategori: 'handskar', vikt_g: 72, antal: 2 }))).toBe('2 par · 72 g per par')
  })
  it('säger cirka när vikten är uppskattad', () => {
    const butik = produkt({ underkategori: 'kastrull', packvikt_g: 60, kalla_typ: 'butik' })
    expect(antalsrad(kastrull({ produkt_id: 'p', produkter: butik }))).toBe('3 st · cirka 60 g per styck')
  })
  it('räknar det man tar med, inte det man har', () => {
    expect(styckvikt(kastrull(), 1)).toBeNull()
    expect(styckvikt(kastrull({ antal: 1 }), 2)).toBe('60 g per styck')
  })
})
