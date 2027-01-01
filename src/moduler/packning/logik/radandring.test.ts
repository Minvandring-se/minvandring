import { describe, expect, it } from 'vitest'
import { ALLA, INGEN, packadtext, radfaltFran, radtext, sakandring, sakandringstext, tolkaRadfalt } from './radandring'
import type { PackradRad } from '@/lib/typer'

const rad = (r: Partial<PackradRad> = {}): PackradRad => ({
  id: 'r',
  tur_id: 't',
  namn: 'Tält',
  kategori: 'talt',
  underkategori: 'talt',
  produkt_id: null,
  antal: 1,
  vikt_g: 1800,
  typ: 'ryggsack',
  bars_av: 'anna',
  alla: false,
  gemensam: false,
  dubblett_ok: false,
  med: true,
  notering: null,
  sortering: 0,
  ...r,
})
const andra = (r: PackradRad, falt: Partial<ReturnType<typeof radfaltFran>>) => tolkaRadfalt({ ...radfaltFran(r), ...falt }, r)

describe('ändringen från radens panel', () => {
  it('är tom när inget är ändrat, för alla sorters rader', () => {
    for (const r of [rad(), rad({ gemensam: true }), rad({ gemensam: true, bars_av: null }), rad({ alla: true, bars_av: null }), rad({ vikt_g: null })])
      expect(andra(r, {})).toEqual({ ok: true, andring: {} })
  })

  it('tar bara med det som ändrats', () => {
    expect(andra(rad(), { vikt: '1,2 kg' })).toEqual({ ok: true, andring: { vikt_g: 1200 } })
    expect(andra(rad(), { vikt: '' })).toEqual({ ok: true, andring: { vikt_g: null } })
    expect(andra(rad(), { antal: 3, typ: 'kropp' })).toEqual({ ok: true, andring: { antal: 3, typ: 'kropp' } })
  })

  it('skiljer på en vikt som saknas och 0 g', () => {
    expect(andra(rad({ vikt_g: null }), { vikt: '0' })).toEqual({ ok: true, andring: { vikt_g: 0 } })
  })

  it('byter namn och sort, och sparar kategorin och underkategorin ihop', () => {
    expect(andra(rad(), { namn: ' Tarp ' })).toEqual({ ok: true, andring: { namn: 'Tarp' } })
    expect(andra(rad(), { underkategori: 'tarp' })).toEqual({ ok: true, andring: { kategori: 'talt', underkategori: 'tarp' } })
    expect(andra(rad(), { kategori: 'ovrigt', underkategori: '' })).toEqual({ ok: true, andring: { kategori: 'ovrigt', underkategori: null } })
    expect(andra(rad({ underkategori: null }), {})).toEqual({ ok: true, andring: {} })
  })

  it('nekar ett tomt eller för långt namn, men inte ett långt som redan står där', () => {
    expect(andra(rad(), { namn: '  ' }).ok).toBe(false)
    expect(andra(rad(), { namn: 'a'.repeat(81) }).ok).toBe(false)
    expect(andra(rad({ namn: 'a'.repeat(100) }), { antal: 2 })).toEqual({ ok: true, andring: { antal: 2 } })
  })

  it('säger till när vikten inte går att läsa', () => {
    expect(andra(rad(), { vikt: 'tung' }).ok).toBe(false)
  })

  it('byter vem som tar med saken', () => {
    expect(andra(rad(), { vem: 'oscar' })).toEqual({ ok: true, andring: { bars_av: 'oscar', alla: false, gemensam: false } })
    expect(andra(rad(), { gemensam: true })).toEqual({ ok: true, andring: { bars_av: 'anna', alla: false, gemensam: true } })
  })

  it('gör en sak som ingen tar med gemensam', () => {
    expect(andra(rad(), { vem: INGEN })).toEqual({ ok: true, andring: { bars_av: null, alla: false, gemensam: true } })
  })

  it('gör aldrig en rad alla har var sin av gemensam, och tömmer storleken', () => {
    expect(andra(rad({ gemensam: true }), { vem: ALLA })).toEqual({ ok: true, andring: { bars_av: null, alla: true, gemensam: false, storlek: null } })
  })
})

describe('spara i Mitt förråd också', () => {
  const sak = { namn: 'Tält', vikt_g: 1800 }
  const till = (falt: Partial<ReturnType<typeof radfaltFran>>, r = rad(), s: typeof sak | null = sak) => sakandring({ ...radfaltFran(r), ...falt }, r, s)

  it('tar bara med det som skiljer sig från förrådet', () => {
    expect(till({})).toBeNull()
    expect(till({ antal: 3 })).toBeNull()
    expect(till({ vikt: '1,7 kg' })).toEqual({ vikt_g: 1700 })
    expect(till({ namn: 'Vårt tält', vikt: '1700' })).toEqual({ namn: 'Vårt tält', vikt_g: 1700 })
  })

  it('tömmer aldrig vikten i förrådet och sparar inget ogiltigt', () => {
    expect(till({ vikt: '' })).toBeNull()
    expect(till({ vikt: 'tung' })).toBeNull()
    expect(till({ namn: '' })).toBeNull()
  })

  it('gäller bara min egen sak, inte en rad alla har var sin av', () => {
    expect(till({ vikt: '1700' }, rad(), null)).toBeNull()
    expect(till({ vikt: '1700' }, rad({ alla: true, bars_av: null }))).toBeNull()
    expect(till({ vikt: '1700', vem: ALLA })).toBeNull()
  })

  it('säger vad som ändras', () => {
    expect(sakandringstext({ vikt_g: 1 })).toBe('Vikten ändras där')
    expect(sakandringstext({ namn: 'a', vikt_g: 1 })).toBe('Namnet och vikten ändras där')
  })
})

describe('texten under namnet', () => {
  const tva = new Map([['anna', 'Anna'], ['oscar', 'Oscar']])
  const en = new Map([['anna', 'Anna']])
  const text = (r: Partial<PackradRad>, namn = tva, ovrigt: { egenModell?: string; bararMitt?: boolean } = {}) =>
    radtext(rad(r), { mittId: 'anna', namn, egenModell: ovrigt.egenModell ?? null, bararMitt: ovrigt.bararMitt ?? false })

  it('säger inget om det jag själv tar med', () => {
    expect(text({})).toBeNull()
    expect(text({ gemensam: true }, en)).toBeNull()
    expect(text({ alla: true, bars_av: null }, en)).toBeNull()
  })

  it('säger vem när det är någon annan eller gemensamt', () => {
    expect(text({ bars_av: 'oscar' })).toBe('Oscar')
    expect(text({ gemensam: true })).toBe('Gemensam, du tar med den')
    expect(text({ gemensam: true, bars_av: 'oscar' })).toBe('Gemensam, Oscar tar med den')
    expect(text({ gemensam: true, bars_av: null })).toBe('Ingen tar med ännu')
  })

  it('visar min modell, och säger att den är min när listan också har andras saker', () => {
    expect(text({ alla: true, bars_av: null })).toBe('Alla har var sin')
    expect(text({ alla: true, bars_av: null }, tva, { egenModell: 'Dunsäcken' })).toBe('Din: Dunsäcken')
    expect(text({ alla: true, bars_av: null }, tva, { egenModell: 'Dunsäcken', bararMitt: true })).toBe('Dunsäcken')
    expect(text({ alla: true, bars_av: null }, en, { egenModell: 'Dunsäcken' })).toBe('Dunsäcken')
  })

  it('säger bara Gemensam under Mitt', () => {
    expect(text({ gemensam: true }, tva, { bararMitt: true })).toBe('Gemensam')
  })

  it('säger hur många som har packat när fler än en ska packa saken', () => {
    expect(packadtext(1, 3)).toBe('1 av 3 har packat')
    expect(packadtext(0, 1)).toBeNull()
  })
})
