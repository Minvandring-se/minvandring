import { describe, expect, it } from 'vitest'
import { antalDelar, anvandsIText, delarText, kokfel, kokkandidater, kokMedSak, kokssaker, koketsVikt, kontrolleraKoknamn, markeradeDelar, nyttKoknamn, type Kok } from './egnaKok'
import type { Forradssak } from '@/lib/typer'

function sak(id: string, underkategori: string | null, ovrigt: Partial<Forradssak> = {}, egenskaper?: Record<string, unknown>): Forradssak {
  return {
    id,
    produkt_id: egenskaper ? `p-${id}` : null,
    namn: id,
    kategori: 'kok',
    underkategori,
    antal: 1,
    vikt_g: 100,
    typ: underkategori === 'bransle' ? 'forbrukas' : 'ryggsack',
    notering: null,
    produkter: egenskaper
      ? { id: `p-${id}`, marke: 'M', modell: id, packvikt_g: 100, kontrollerad: null, granskad: '2026-12-01', kalla_typ: 'tillverkare', version: null, underkategori: underkategori ?? '', minvikt_g: null, kalla: 'https://exempel.se', egenskaper }
      : null,
    ...ovrigt,
  }
}

const kok = (id: string, namn: string, delar: string[]): Kok => ({ id, namn, delar })

describe('kontrolleraKoknamn och nyttKoknamn', () => {
  const finns = [kok('a', 'Sommarköket', []), kok('b', 'Primus Lite+', [])]

  it('kräver ett namn som är kort nog och inte redan finns', () => {
    expect(kontrolleraKoknamn('  ', finns, null)).toBe('Ge köket ett namn.')
    expect(kontrolleraKoknamn('x'.repeat(41), finns, null)).toMatch(/högst 40/)
    expect(kontrolleraKoknamn(' sommarköket ', finns, null)).toMatch(/redan ett kök/)
    expect(kontrolleraKoknamn('Sommarköket', finns, 'a')).toBeNull()
    expect(kontrolleraKoknamn('Vinterköket', finns, null)).toBeNull()
  })

  it('ger en siffra när namnet redan finns och håller sig inom 40 tecken', () => {
    expect(nyttKoknamn('Vinterköket', finns)).toBe('Vinterköket')
    expect(nyttKoknamn('primus lite+', finns)).toBe('primus lite+ (2)')
    expect(nyttKoknamn('Primus Lite+', [...finns, kok('c', 'Primus Lite+ (2)', [])])).toBe('Primus Lite+ (3)')
    const langt = 'x'.repeat(50)
    expect(nyttKoknamn(langt, [])).toHaveLength(40)
    expect(nyttKoknamn(langt, [kok('d', 'x'.repeat(40), [])]).length).toBeLessThanOrEqual(40)
    expect(nyttKoknamn('  ', [])).toBe('Mitt kök')
  })
})

describe('kokssaker, koketsVikt och texterna', () => {
  const brannare = sak('Brännare', 'brannare', { vikt_g: 80 })
  const kastrull = sak('Kastrull', 'kastrull', { vikt_g: 250 })
  const gas = sak('Gas', 'bransle', { vikt_g: 390, antal: 2 })
  const tandare = sak('Tändare', 'tandare', { vikt_g: null })
  const alla = [gas, tandare, kastrull, brannare, sak('Utanför', 'kasa')]
  const sommar = kok('s', 'Sommarköket', ['Gas', 'Tändare', 'Kastrull', 'Brännare', 'borttagen'])

  it('tar sakerna i köket i ordningen brännare, kokkärl, bränsle och resten', () => {
    expect(kokssaker(sommar, alla).map((s) => s.id)).toEqual(['Brännare', 'Kastrull', 'Gas', 'Tändare'])
  })

  it('räknar vikten med antal, och det som saknar vikt för sig', () => {
    expect(koketsVikt(kokssaker(sommar, alla))).toEqual({ viktG: 80 + 250 + 780, utanVikt: 1, ungefar: false })
    expect(koketsVikt([sak('u', 'kastrull', {}, {})].map((s) => ({ ...s, produkter: { ...s.produkter!, granskad: null } }))).ungefar).toBe(true)
  })

  it('säger vilka kök en sak används i', () => {
    const vinter = kok('v', 'Vinterköket', ['Brännare'])
    const tredje = kok('t', 'Tredje', ['Brännare'])
    expect(kokMedSak('Gas', [sommar, vinter]).map((k) => k.id)).toEqual(['s'])
    expect(anvandsIText('Gas', [sommar, vinter])).toBe('Används i Sommarköket')
    expect(anvandsIText('Brännare', [sommar, vinter])).toBe('Används i Sommarköket och Vinterköket')
    expect(anvandsIText('Brännare', [sommar, vinter, tredje])).toBe('Används i 3 kök')
    expect(anvandsIText('Utanför', [sommar])).toBeNull()
    expect(delarText([brannare, kastrull, gas])).toBe('Brännare, Kastrull och Gas')
    expect(delarText([])).toBe('Inga delar än')
  })
})

describe('kokkandidater', () => {
  const brannare = sak('brannare', 'brannare', {}, { typ: 'toppmonterat', bransle: 'gas' })

  it('visar det som passar enligt katalogen, det som inte går att bedöma för sig, och inte det som inte passar', () => {
    const latt = sak('latt', 'kastrull', { vikt_g: 80 }, {})
    const tung = sak('tung', 'kastrull', { vikt_g: 400 }, {})
    const gas = sak('gas', 'bransle', {}, { typ: 'skruvpatron' })
    const sprit = sak('sprit', 'bransle', {}, { typ: 'sprit' })
    const egen = sak('egen', 'kastrull')
    const tandare = sak('tandare', 'tandare')
    const talt = sak('talt', 'talt', { kategori: 'talt' })
    const r = kokkandidater([brannare], [brannare, tung, latt, gas, sprit, egen, tandare, talt])
    expect(r.passar.map((s) => s.id)).toEqual(['latt', 'gas', 'tung'])
    expect(r.ovriga.map((s) => s.id)).toEqual(['egen', 'tandare'])
  })

  it('utan brännare från katalogen kommer all ledig köksutrustning i ovriga', () => {
    const r = kokkandidater([sak('eget', 'brannare')], [sak('eget', 'brannare'), sak('k', 'kastrull', {}, {}), sak('g', 'bransle'), sak('b', 'brannare')])
    expect(r.passar).toEqual([])
    expect(r.ovriga.map((s) => s.id)).toEqual(['b', 'k', 'g'])
  })
})

describe('kokfel', () => {
  it('översätter databasens fel', () => {
    expect(kokfel('duplicate key value violates unique constraint "kok_unikt_namn"')).toMatch(/redan ett kök/)
    expect(kokfel('Ett kök kan ha högst 50 delar')).toMatch(/högst 50/)
    expect(kokfel('Hittar inget kök')).toMatch(/finns inte längre/)
    expect(kokfel('Bara köksutrustning kan ingå i ett kök')).toMatch(/kategorin Kök/)
    expect(kokfel(undefined)).toMatch(/uppkopplingen/)
  })
})

describe('köket i förrådets lista', () => {
  it('säger hur många delar det har', () => {
    expect([0, 1, 3].map(antalDelar)).toEqual(['inga delar än', '1 del', '3 delar'])
  })

  it('är markerat när alla delar är det, och delvis när bara några är det', () => {
    const delar = [sak('a', null), sak('b', null)]
    expect(markeradeDelar(delar, new Set())).toBe(false)
    expect(markeradeDelar(delar, new Set(['a', 'x']))).toBe('delvis')
    expect(markeradeDelar(delar, new Set(['a', 'b']))).toBe(true)
    expect(markeradeDelar([], new Set(['a']))).toBe(false)
  })
})
