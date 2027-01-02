import { describe, expect, it } from 'vitest'
import type { PackradRad, PackstatusRad } from '@/lib/typer'
import { gasAttLaggaTill, gasdom, gasIPacklistan, gaslage, gasUrNamn, onodigGas } from './gaslage'
import { statusKarta } from './packlista'

const rad = (namn: string, del: Partial<PackradRad> = {}) =>
  ({ id: namn, namn, kategori: 'kok', underkategori: 'bransle', antal: 1, vikt_g: null, typ: 'forbrukas', med: true, alla: false, gemensam: true, bars_av: null, ...del }) as PackradRad
const patron = (bransle_g: number | null, typ = 'skruvpatron') => ({ version: null, underkategori: 'bransle', egenskaper: { typ, ...(bransle_g === null ? {} : { bransle_g }) } }) as unknown as PackradRad['produkter']
const folk = [{ id: 'anna', typ: 'person' }, { id: 'erik', typ: 'person' }, { id: 'bamse', typ: 'hund' }] as const
const lasa = (rader: PackradRad[], status: Partial<PackstatusRad>[] = []) => {
  const r = gasIPacklistan(rader, statusKarta(status as PackstatusRad[]), folk)
  return { gram: r.gas.map((g) => g.gram), annat: r.annat }
}

describe('raden Gas till köket utan gas i packlistan', () => {
  it('säger patronerna och vilken årstid de gäller', () => {
    expect(gaslage(1, 1, false)).toEqual({ text: '100 g räcker på sommaren', varning: false })
    expect(gaslage(3, 5, true)?.text).toMatch(/räcker med snösmältning$/)
  })
  it('finns inte utan personer eller dagar', () => {
    expect(gaslage(0, 5, false)).toBeNull()
    expect(gaslage(3, 0, false)).toBeNull()
  })
})

describe('gasAttLaggaTill', () => {
  const g = (gram: number | null) => [{ rad: rad('Gas'), gram }]
  it('är hela behovet utan gas och annars det som fattas', () => {
    expect([gasAttLaggaTill([], false, 920), gasAttLaggaTill(g(450), false, 920)]).toEqual([920, 470])
  })
  it('är inget när gasen räcker, storleken saknas eller det finns ett annat bränsle', () => {
    expect([gasAttLaggaTill(g(900), false, 920), gasAttLaggaTill(g(null), false, 920), gasAttLaggaTill([], true, 920), gasAttLaggaTill([], false, 0)]).toEqual([0, 0, 0, 0])
  })
})

describe('gasUrNamn', () => {
  it('läser appens eget förslag och det man skriver själv', () => {
    expect(['Gas, 2 × 230 g', 'Gas, 450 g + 100 g', 'Gas 230g', 'Gasol 2x450 gram', 'MSR IsoPro 227 g'].map(gasUrNamn)).toEqual([460, 550, 230, 900, 227])
  })
  it('gissar inte när storleken saknas eller talet är något annat än en patron', () => {
    expect(['Gas', 'Gas 2 st', 'Gas 390 g', 'Primus Power Gas', 'Gas 230 g (645 g full)'].map(gasUrNamn)).toEqual([null, null, null, null, null])
  })
})

describe('gasIPacklistan', () => {
  it('tar storleken ur katalogen, gånger antalet', () => {
    expect(lasa([rad('Primus Power Gas', { antal: 2, produkter: patron(230) }), rad('Primus Power Gas', { produkter: patron(450) })])).toEqual({ gram: [460, 450], annat: false })
    expect(lasa([rad('Okänd patron', { produkter: patron(null) })])).toEqual({ gram: [null], annat: false })
  })
  it('räknar inte det som inte ska med, annat i köket eller andra bränslen', () => {
    expect(lasa([rad('Gas 230 g', { med: false }), rad('Gasbrännare', { underkategori: 'brannare' }), rad('Kastrull 230 g', { underkategori: null })])).toEqual({ gram: [], annat: false })
    expect(lasa([rad('Rödsprit'), rad('Bränsleflaska'), rad('Trangia', { produkter: patron(1000, 'sprit') })])).toEqual({ gram: [], annat: true })
  })
  it('hittar gas som ligger i kök utan sort', () => {
    expect(lasa([rad('Gasol 450 g', { underkategori: null })]).gram).toEqual([450])
  })
  it('räknar var och ens egen patron på en rad alla har var sin av, utom hundens och den som inte behöver', () => {
    const alla = rad('Gas 230 g', { alla: true })
    expect(lasa([alla]).gram).toEqual([460])
    expect(lasa([alla], [{ packrad_id: alla.id, deltagare_id: 'erik', namn: 'MSR IsoPro', produkter: patron(110) }]).gram).toEqual([340])
    expect(lasa([alla], [{ packrad_id: alla.id, deltagare_id: 'erik', behovs_inte: true, namn: null }]).gram).toEqual([230])
  })
})

describe('räcker gasen', () => {
  const g = (...gram: (number | null)[]) => gram.map((x) => ({ rad: rad('Gas'), gram: x }))
  it('godtar märkenas avrundning men inte en hel patron för lite', () => {
    expect([[450], [227, 227], [230]].map((x) => gasdom(g(...x), 460).dom)).toEqual(['racker', 'racker', 'for_lite'])
  })
  it('en patron utan storlek ger inget svar, om inte resten räcker ändå', () => {
    expect([gasdom(g(230, null), 460).dom, gasdom(g(460, null), 460).dom, gasdom([], 460).dom]).toEqual(['okand', 'racker', 'ingen'])
  })
  it('säger det på raden, i rost bara när gasen är för lite', () => {
    expect(gaslage(2, 7, false, g(230))).toEqual({ text: 'Ni har 230 g gas, men kan behöva cirka 920 g', varning: true })
    expect(gaslage(1, 7, false, g(450))).toEqual({ text: 'Du har 450 g gas, och det räcker på sommaren', varning: false })
    expect(gaslage(2, 7, false, g(null))).toEqual({ text: 'Välj vilken patron ni har, så ser du om gasen räcker', varning: false })
    expect(gaslage(2, 7, false, g(230), true)).toEqual({ text: 'Ni har 230 g gas och ett annat bränsle', varning: false })
  })
  it('säger till om onödig gas från en patron för mycket', () => {
    expect([onodigGas(690, 460), onodigGas(680, 460), onodigGas(230, 460)]).toEqual([230, null, null])
  })
})
