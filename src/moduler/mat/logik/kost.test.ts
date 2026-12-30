import { describe, expect, it } from 'vitest'
import { arAllergen, egnaBehov, laktos, rensaAnnat, TAL_INTE, filterForGruppen, filterText, kostetiketter, kostkalla, kostrad, passarFilter, skalForPerson, varningar, varningarForRatt, type Behov, type Kostinfo } from './kost'

const kand: Kostinfo = { vegetarisk: true, vegansk: false, glutenfri: true, laktosfri: true, allergener: ['soja', 'selleri'], spar: [] }
const okand: Kostinfo = { vegetarisk: null, vegansk: null, glutenfri: null, laktosfri: null, allergener: null }

const behov = (namn: string, extra: Partial<Behov> = {}): Behov => ({
  namn,
  vegetarisk: false,
  vegansk: false,
  utan: [],
  ...extra,
})

describe('passarFilter', () => {
  it('släpper igenom allt med ett tomt filter, även okänt', () => {
    expect(passarFilter(okand, { val: [], utan: [] })).toBe(true)
  })

  it('kräver att kostvalet är känt och sant', () => {
    expect(passarFilter(kand, { val: ['vegetarisk', 'glutenfri'], utan: [] })).toBe(true)
    expect(passarFilter(kand, { val: ['vegansk'], utan: [] })).toBe(false)
    expect(passarFilter(okand, { val: ['laktosfri'], utan: [] })).toBe(false)
  })

  it('kräver att allergenerna är kända och att påsen är utan dem', () => {
    expect(passarFilter(kand, { val: [], utan: ['gluten', 'notter'] })).toBe(true)
    expect(passarFilter(kand, { val: [], utan: ['soja'] })).toBe(false)
    expect(passarFilter(okand, { val: [], utan: ['gluten'] })).toBe(false)
  })

  it('en tom lista betyder inga allergener', () => {
    expect(passarFilter({ ...okand, allergener: [] }, { val: [], utan: ['mjolk', 'agg'] })).toBe(true)
  })

  it('spår räknas inte som att påsen innehåller allergenen', () => {
    // Spåren ligger inte i Kostinfo, så de kan inte påverka filtret.
    const medSpar = { ...kand, spar: ['notter'] } as Kostinfo
    expect(passarFilter(medSpar, { val: [], utan: ['notter'] })).toBe(true)
  })
})

describe('spår i varningarna', () => {
  it('ger en dämpad rad när påsen kan innehålla spår av något en person inte tål', () => {
    const p: Kostinfo = { ...kand, allergener: [], spar: ['notter'] }
    expect(varningar(p, [behov('Anna', { utan: ['notter'] })])).toEqual([{ text: 'Kan innehålla spår av nötter, gäller Anna', okand: true, spar: 'finns' }])
  })

  it('säger inget om spår när påsen innehåller allergenen, eller när spåren är kända och allergenen inte är med', () => {
    expect(varningar({ ...kand, allergener: ['notter'], spar: ['notter'] }, [behov('Anna', { utan: ['notter'] })]).map((v) => v.text)).toEqual(['Innehåller nötter, passar inte Anna'])
    expect(varningar({ ...kand, allergener: ['notter'], spar: null }, [behov('Anna', { utan: ['notter'] })]).map((v) => v.text)).toEqual(['Innehåller nötter, passar inte Anna'])
    expect(varningar({ ...kand, allergener: [], spar: ['soja'] }, [behov('Anna', { utan: ['notter'] })])).toEqual([])
  })

  it('säger att spåren är okända, både när uppgiften är tom och när den saknas', () => {
    const vantat = [{ text: 'Kan innehålla spår av nötter (uppgift saknas), gäller Maja', okand: true, spar: 'okant' }]
    expect(varningar({ ...kand, allergener: [], spar: null }, [behov('Maja', { utan: ['notter'] })])).toEqual(vantat)
    expect(varningar({ ...kand, allergener: [], spar: undefined }, [behov('Maja', { utan: ['notter'] })])).toEqual(vantat)
  })

  it('samlar okända spår för samma personer på en rad, sist', () => {
    const p: Kostinfo = { ...kand, allergener: ['gluten'], spar: null }
    expect(varningar(p, [behov('Maja', { utan: ['notter', 'jordnotter'] }), behov('Erik', { utan: ['gluten', 'agg'] })]).map((v) => v.text)).toEqual([
      'Innehåller gluten, passar inte Erik',
      'Kan innehålla spår av ägg (uppgift saknas), gäller Erik',
      'Kan innehålla spår av jordnötter och nötter (uppgift saknas), gäller Maja',
    ])
  })

  it('gäller inte den som bara har ett kostval eller inte tål laktos, och inte när allergenerna är okända', () => {
    const p: Kostinfo = { ...kand, allergener: [], spar: null }
    expect(varningar(p, [behov('Lisa', { vegetarisk: true, utan: ['laktos'] })])).toEqual([])
    expect(varningar({ ...p, allergener: null }, [behov('Maja', { utan: ['notter'] })]).map((v) => v.text)).toEqual(['Okänt om den innehåller nötter, gäller Maja'])
  })
})

describe('filterForGruppen', () => {
  it('samlar allas kostval och allergener, utan dubbletter och i fast ordning', () => {
    const f = filterForGruppen([behov('Lisa', { utan: ['notter', 'laktos'] }), behov('Erik', { vegetarisk: true, utan: ['notter', 'agg'] })])
    expect(f).toEqual({ val: ['vegetarisk'], utan: ['agg', 'laktos', 'notter'] })
  })

  it('är tomt utan behov', () => {
    expect(filterForGruppen([behov('Anna')])).toEqual({ val: [], utan: [] })
  })
})

describe('skalForPerson', () => {
  it('ger kända och okända skäl', () => {
    expect(skalForPerson(kand, behov('Lisa', { vegansk: true, utan: ['soja', 'gluten'] }))).toEqual([
      { typ: 'inte', val: 'vegansk' },
      { typ: 'innehaller', allergen: 'soja' },
    ])
    expect(skalForPerson(okand, behov('Lisa', { vegetarisk: true, utan: ['fisk'] }))).toEqual([
      { typ: 'okant_val', val: 'vegetarisk' },
      { typ: 'okand_allergen', allergen: 'fisk' },
    ])
  })

  it('är tom när påsen passar', () => {
    expect(skalForPerson(kand, behov('Lisa', { vegetarisk: true, utan: ['gluten'] }))).toEqual([])
  })
})

describe('varningar', () => {
  it('skriver en varning per skäl med alla som berörs', () => {
    const p: Kostinfo = { ...kand, glutenfri: false, allergener: ['gluten'] }
    expect(varningar(p, [behov('Lisa', { utan: ['gluten'] }), behov('Erik', { utan: ['gluten'] }), behov('Anna')])).toEqual([
      { text: 'Innehåller gluten, passar inte Lisa och Erik', okand: false },
    ])
  })

  it('lägger det okända sist och dämpat', () => {
    const p: Kostinfo = { ...kand, laktosfri: null, vegansk: false, allergener: null }
    expect(varningar(p, [behov('Lisa', { utan: ['laktos'] }), behov('Erik', { vegansk: true })])).toEqual([
      { text: 'Inte vegansk, passar inte Erik', okand: false },
      { text: 'Okänt om den innehåller laktos, gäller Lisa', okand: true },
    ])
  })

  it('skriver allergenen med liten bokstav', () => {
    expect(varningar({ ...kand, allergener: null }, [behov('Lisa', { utan: ['jordnotter'] })])).toEqual([
      { text: 'Okänt om den innehåller jordnötter, gäller Lisa', okand: true },
    ])
  })

  it('är tom när påsen passar alla', () => {
    expect(varningar(kand, [behov('Lisa', { vegetarisk: true }), behov('Erik')])).toEqual([])
  })
})


describe('arAllergen', () => {
  it('känner igen nycklarna men inte etiketterna', () => {
    expect(arAllergen('jordnotter')).toBe(true)
    expect(arAllergen('Jordnötter')).toBe(false)
    expect(arAllergen('inga')).toBe(false)
  })
})

describe('laktos', () => {
  it('är en egen sak bredvid mjölk', () => {
    expect(TAL_INTE.map((a) => a.nyckel).slice(6, 8)).toEqual(['mjolk', 'laktos'])
  })

  it('finns inte i laktosfria påsar eller påsar utan mjölk, och är okänt när allergenerna är okända', () => {
    expect(laktos({ ...okand, laktosfri: true, allergener: ['mjolk'] })).toBe(false)
    expect(laktos({ ...okand, allergener: ['gluten'] })).toBe(false)
    expect(laktos({ ...okand, allergener: ['mjolk'] })).toBe(true)
    expect(laktos({ ...okand, laktosfri: false, allergener: [] })).toBe(true)
    expect(laktos(okand)).toBeNull()
  })

  it('en laktosfri påse med mjölk passar den som inte tål laktos, men inte den som inte tål mjölk', () => {
    const p: Kostinfo = { ...kand, laktosfri: true, allergener: ['mjolk'] }
    expect(varningar(p, [behov('Lisa', { utan: ['laktos'] })])).toEqual([])
    expect(varningar(p, [behov('Erik', { utan: ['mjolk'] })])).toEqual([{ text: 'Innehåller mjölk, passar inte Erik', okand: false }])
    expect(varningar({ ...p, laktosfri: false }, [behov('Lisa', { utan: ['laktos'] })])).toEqual([{ text: 'Innehåller laktos, passar inte Lisa', okand: false }])
    expect(passarFilter(p, { val: [], utan: ['laktos'] })).toBe(true)
    expect(passarFilter(p, { val: [], utan: ['mjolk'] })).toBe(false)
  })

  it('spår av mjölk gäller inte den som bara inte tål laktos', () => {
    expect(varningar({ ...kand, laktosfri: null, allergener: [], spar: ['mjolk'] }, [behov('Lisa', { utan: ['laktos'] })])).toEqual([])
  })
})

describe('kostrad', () => {
  const inga = { vegetarisk: false, vegansk: false, utan: [] }

  it('skiljer på att inte ha angett något och att ha sagt att man inte har några kostbehov', () => {
    expect(kostrad(undefined)).toEqual({ etiketter: [], tom: 'Inte angett' })
    expect(kostrad(inga)).toEqual({ etiketter: [], tom: 'Inga kostbehov' })
  })

  it('visar kostbehoven som etiketter', () => {
    expect(kostrad({ ...inga, vegansk: true, vegetarisk: true, utan: ['gluten', 'notter'] })).toEqual({
      etiketter: ['Vegansk', 'Tål inte gluten', 'Tål inte nötter'],
      tom: null,
    })
  })
})

describe('filterText', () => {
  it('beskriver filtret i ord', () => {
    expect(filterText({ val: [], utan: [] })).toBeNull()
    expect(filterText({ val: ['glutenfri'], utan: [] })).toBe('Glutenfri')
    expect(filterText({ val: ['laktosfri', 'vegetarisk'], utan: ['sesam'] })).toBe('Vegetarisk, laktosfri, utan sesam')
    expect(filterText({ val: [], utan: ['agg'] })).toBe('Utan ägg')
    expect(filterText({ val: ['glutenfri'], utan: ['gluten', 'sesam'] })).toBe('Glutenfri, utan sesam')
  })
})

describe('varningarForRatt', () => {
  const brod: Kostinfo = { vegetarisk: true, vegansk: true, glutenfri: false, laktosfri: true, allergener: ['gluten'], spar: [] }
  const ost: Kostinfo = { vegetarisk: true, vegansk: false, glutenfri: true, laktosfri: false, allergener: ['mjolk'], spar: [] }

  it('varnar för det som de kända ingredienserna innehåller', () => {
    expect(varningarForRatt([brod, ost], [behov('Anna', { utan: ['mjolk'] }), behov('Erik', { utan: ['gluten', 'laktos'] })])).toEqual([
      { text: 'Innehåller mjölk, passar inte Anna', okand: false },
      { text: 'Innehåller gluten, passar inte Erik', okand: false },
      { text: 'Innehåller laktos, passar inte Erik', okand: false },
    ])
  })

  it('räknar laktos per ingrediens, så att laktosfri mjölk inte gör rätten laktosrik', () => {
    const mjolk: Kostinfo = { vegetarisk: true, vegansk: false, glutenfri: true, laktosfri: true, allergener: ['mjolk'], spar: [] }
    expect(varningarForRatt([brod, mjolk], [behov('Lisa', { utan: ['laktos'] })])).toEqual([])
    expect(varningarForRatt([mjolk, null], [behov('Lisa', { utan: ['laktos'] })])).toEqual([{ text: 'Okänt om alla ingredienser är utan laktos, gäller Lisa', okand: true }])
  })

  it('varnar för det ett delvis känt livsmedel innehåller, men räknar det aldrig som att det passar', () => {
    const havre: Kostinfo = { vegetarisk: true, vegansk: true, glutenfri: false, laktosfri: true, allergener: ['gluten'], delvis: true }
    expect(varningarForRatt([havre], [behov('Oscar', { utan: ['gluten'] })])).toEqual([{ text: 'Innehåller gluten, passar inte Oscar', okand: false }])
    // Laktosfri är inte känd, eftersom bara innehållet är känt.
    const v = varningarForRatt([havre], [behov('Anna', { utan: ['laktos'] })])
    expect(v.every((x) => x.okand)).toBe(true)
  })

  it('räknar en ingrediens utan koppling som okänd, aldrig som att den passar', () => {
    const v = varningarForRatt([ost, null], [behov('Anna', { utan: ['notter'] }), behov('Erik', { vegetarisk: true })])
    expect(v).toEqual([
      { text: 'Okänt om den är vegetarisk, gäller Erik', okand: true },
      { text: 'Okänt om alla ingredienser är utan nötter, gäller Anna', okand: true },
    ])
  })

  it('säger att allt är okänt när ingen ingrediens är känd', () => {
    expect(varningarForRatt([null, null], [behov('Anna', { utan: ['notter'] })])).toEqual([{ text: 'Okänt om den innehåller nötter, gäller Anna', okand: true }])
  })

  it('säger inget för en rätt utan ingredienser eller utan kostbehov', () => {
    expect(varningarForRatt([], [behov('Anna', { utan: ['notter'] })])).toEqual([])
    expect(varningarForRatt([null], [behov('Anna')])).toEqual([])
  })

  it('tar med spår från de kända ingredienserna', () => {
    expect(varningarForRatt([{ ...ost, spar: ['notter'] }], [behov('Anna', { utan: ['notter'] })])).toEqual([{ text: 'Kan innehålla spår av nötter, gäller Anna', okand: true, spar: 'finns' }])
  })

  it('räknar inte okända spår i en ingrediens som inga spår', () => {
    const v = varningarForRatt([{ ...ost, spar: ['notter'] }, { ...brod, spar: null }], [behov('Anna', { utan: ['notter', 'agg'] })])
    expect(v.map((x) => x.text)).toEqual(['Kan innehålla spår av nötter, gäller Anna', 'Kan innehålla spår av ägg (uppgift saknas), gäller Anna'])
    expect(varningarForRatt([ost, brod], [behov('Anna', { utan: ['notter'] })])).toEqual([])
  })

  it('säger bara att innehållet är okänt när en ingrediens är okänd', () => {
    expect(varningarForRatt([{ ...ost, spar: null }, null], [behov('Anna', { utan: ['notter'] })]).map((x) => x.text)).toEqual(['Okänt om alla ingredienser är utan nötter, gäller Anna'])
  })
})

describe('kostkalla', () => {
  it('ger turens rad före profilen, profilen när turen saknar rad, och dold bara när profilen har kostbehov', () => {
    expect(kostkalla({ fran_profil: false }, { harKostbehov: true, dold: false })).toBe('tur')
    expect(kostkalla({}, null)).toBe('tur')
    expect(kostkalla({ fran_profil: true }, { harKostbehov: true, dold: false })).toBe('profil')
    expect(kostkalla(undefined, { harKostbehov: true, dold: true })).toBe('dold')
    expect(kostkalla(undefined, { harKostbehov: false, dold: true })).toBe('inget')
    expect(kostkalla(undefined, null)).toBe('inget')
  })
})

describe('kostetiketter', () => {
  it('ger en etikett per val, och vegansk räcker utan vegetarisk', () => {
    expect(kostetiketter({ vegetarisk: true, vegansk: true, utan: ['gluten', 'laktos'] })).toEqual(['Vegansk', 'Tål inte gluten', 'Tål inte laktos'])
    expect(kostetiketter({ vegetarisk: false, vegansk: false, utan: [] })).toEqual([])
  })
})

describe('baljväxter, bovete och pinjenötter', () => {
  const last: Kostinfo = { ...kand, fler_allergener: ['baljvaxter'] }
  const oro = [behov('Anna', { utan: ['baljvaxter', 'bovete'] })]

  it('är okända för sig, även när de 14 är kända', () => {
    expect(passarFilter(kand, { val: [], utan: ['bovete'] })).toBe(false)
    expect(passarFilter(last, { val: [], utan: ['bovete'] })).toBe(true)
    expect(passarFilter(last, { val: [], utan: ['baljvaxter'] })).toBe(false)
    expect(varningar(kand, [behov('Anna', { utan: ['bovete'] })])).toEqual([{ text: 'Okänt om den innehåller bovete, gäller Anna', okand: true }])
  })

  it('varnar för det som finns, och spåren är alltid okända eftersom de inte behöver märkas ut', () => {
    expect(varningar(last, oro).map((v) => v.text)).toEqual(['Innehåller baljväxter, passar inte Anna', 'Kan innehålla spår av bovete (uppgift saknas), gäller Anna'])
  })

  it('är kända i en rätt bara när de är kända för alla ingredienser', () => {
    expect(varningarForRatt([last, { ...kand, fler_allergener: [] }], oro).map((v) => v.text)).toEqual(['Innehåller baljväxter, passar inte Anna', 'Kan innehålla spår av bovete (uppgift saknas), gäller Anna'])
    expect(varningarForRatt([last, kand], oro).map((v) => v.text)).toEqual(['Innehåller baljväxter, passar inte Anna', 'Okänt om alla ingredienser är utan bovete, gäller Anna'])
  })

  it('varnar för namnet på en okänd ingrediens utan att räkna resten som känt', () => {
    const linser: Kostinfo = { ...okand, fler_allergener: ['baljvaxter'], delvis: true }
    expect(varningarForRatt([linser], [behov('Anna', { utan: ['baljvaxter', 'notter'] })]).map((v) => v.text)).toEqual([
      'Innehåller baljväxter, passar inte Anna',
      'Okänt om alla ingredienser är utan nötter, gäller Anna',
    ])
  })
})

describe('något eget man inte tål', () => {
  it('sparas utan mellanslag runt om, och tomt blir null', () => {
    expect(rensaAnnat('  kiwi ')).toBe('kiwi')
    expect(rensaAnnat('   ')).toBeNull()
    expect(rensaAnnat('x'.repeat(100))).toHaveLength(80)
  })

  it('visas som en etikett, och appen säger att den inte kan varna för det', () => {
    expect(kostetiketter({ vegetarisk: false, vegansk: false, utan: [], annat: 'kiwi' })).toEqual(['Tål inte: kiwi'])
    expect(egnaBehov([behov('Anna')])).toBeNull()
    expect(egnaBehov([behov('Anna', { annat: 'kiwi' }), behov('Bo', { annat: 'paprika' })])).toBe('Appen kan inte varna för allt. Kolla själva på förpackningen: kiwi (Anna), paprika (Bo).')
  })
})
