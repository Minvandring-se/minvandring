import { describe, expect, it } from 'vitest'
import { forslagFranMinLista, minListaAttSpara } from './minLista'
import { statusKarta } from './packlista'
import type { Packmallrad } from './packmallar'
import type { PackradRad, PackstatusRad } from '@/lib/typer'

const min = (id: string, namn: string, kategori: string, underkategori: string | null, r: Partial<Packmallrad> = {}): Packmallrad => ({
  id, namn, kategori, underkategori, antal: 1, vikt_g: 100, typ: 'ryggsack', alla: false, gemensam: false, egen_namn: null, egen_vikt_g: null, sortering: 1, ...r,
})
const grupp = (id: string, namn: string, kategori: string, underkategori: string | null, r: Partial<PackradRad> = {}) =>
  ({ id, tur_id: 't', namn, kategori, underkategori, produkt_id: null, antal: 1, vikt_g: null, typ: 'ryggsack', bars_av: null, alla: true, gemensam: false, med: true, notering: null, sortering: 1, ...r }) as PackradRad
const status = (packrad_id: string, r: Partial<PackstatusRad> = {}): PackstatusRad => ({ packrad_id, deltagare_id: 'jag', tur_id: 't', packad: false, namn: null, vikt_g: null, produkt_id: null, ...r })
const par = (f: ReturnType<typeof forslagFranMinLista>) => f.fyller.map((x) => [x.rad.namn, x.sak.namn])

describe('forslagFranMinLista', () => {
  it('fyller i gruppens rader av samma sort, och lägger till resten hos mig', () => {
    const f = forslagFranMinLista(
      [min('1', 'Marmot Helium', 'sova', 'sovsack'), min('2', 'Exped Pillow', 'sova', 'kudde'), min('3', 'Hilleberg Nallo', 'talt', 'talt', { gemensam: true })],
      [grupp('a', 'Sovsäck', 'sova', 'sovsack'), grupp('b', 'Tält', 'talt', 'talt', { alla: false, gemensam: true })],
      statusKarta([]),
      'jag',
    )
    expect(par(f)).toEqual([['Sovsäck', 'Marmot Helium']])
    expect(f.laggsTill.map((s) => s.namn)).toEqual(['Exped Pillow'])
    expect(f.gemensamt).toEqual(['Hilleberg Nallo'])
  })

  it('håller isär regnjacka och regnbyxor, i vilken ordning de än står', () => {
    const f = forslagFranMinLista(
      [min('1', 'Keb Eco-Shell Trousers', 'klader', 'regnklader'), min('2', 'Keb Eco-Shell Jacket', 'klader', 'regnklader')],
      [grupp('a', 'Regnjacka', 'klader', 'regnklader'), grupp('b', 'Regnbyxor', 'klader', 'regnklader', { sortering: 2 })],
      statusKarta([]),
      'jag',
    )
    expect(par(f)).toEqual([['Regnjacka', 'Keb Eco-Shell Jacket'], ['Regnbyxor', 'Keb Eco-Shell Trousers']])
  })

  it('sätter aldrig ett par byxor på jackans rad', () => {
    const f = forslagFranMinLista([min('1', 'Rain Pants', 'klader', 'regnklader')], [grupp('a', 'Regnjacka', 'klader', 'regnklader')], statusKarta([]), 'jag')
    expect(f.fyller).toEqual([])
    expect(f.laggsTill).toHaveLength(1)
  })

  it('rör inte det jag redan har valt eller inte behöver, och föreslår inte det jag redan har', () => {
    const f = forslagFranMinLista(
      [min('1', 'Marmot Helium', 'sova', 'sovsack'), min('2', 'Black Diamond', 'verktyg', 'stavar'), min('3', 'Spot 400', 'prylar', 'pannlampa')],
      [grupp('a', 'Sovsäck', 'sova', 'sovsack'), grupp('b', 'Stavar', 'verktyg', 'stavar'), grupp('c', 'Spot 400', 'prylar', 'pannlampa', { alla: false, bars_av: 'jag' })],
      statusKarta([status('a', { namn: 'Lånad säck' }), status('b', { behovs_inte: true })]),
      'jag',
    )
    expect(f.fyller).toEqual([])
    expect(f.laggsTill.map((s) => s.namn)).toEqual(['Marmot Helium', 'Black Diamond'])
    expect(f.finnsRedan).toBe(1)
  })

  it('tar min egen modell på en rad alla har var sin av, och hoppar över den utan modell', () => {
    const f = forslagFranMinLista(
      [min('1', 'Sovsäck', 'sova', 'sovsack', { alla: true, egen_namn: 'Marmot Helium', egen_vikt_g: 960 }), min('2', 'Kåsa', 'kok', 'kasa', { alla: true })],
      [grupp('a', 'Sovsäck', 'sova', 'sovsack'), grupp('b', 'Kåsa', 'kok', 'kasa')],
      statusKarta([]),
      'jag',
    )
    expect(par(f)).toEqual([['Sovsäck', 'Marmot Helium']])
    expect(f.laggsTill).toEqual([])
  })

  it('en rad utan sort passar bara på samma namn', () => {
    const f = forslagFranMinLista([min('1', 'Kikare', 'ovrigt', null), min('2', 'Bok', 'ovrigt', null)], [grupp('a', 'kikare', 'ovrigt', null)], statusKarta([]), 'jag')
    expect(par(f)).toEqual([['kikare', 'Kikare']])
    expect(f.laggsTill.map((s) => s.namn)).toEqual(['Bok'])
  })
})

it('minListaAttSpara ändrar bara mina val och lägger till rader som jag bär', () => {
  const s = statusKarta([status('a', { packad: true })])
  const f = forslagFranMinLista([min('1', 'Marmot Helium', 'sova', 'sovsack', { sak_id: 's1', vikt_g: 960, kopierad: { vikt_g: 960, storlek: null } }), min('2', 'Kudde', 'sova', 'kudde', { sak_id: 's2' })], [grupp('a', 'Sovsäck', 'sova', 'sovsack')], s, 'jag')
  const ut = minListaAttSpara(f, 't', 'jag', s, 7, () => 'ny')
  expect(ut.modeller).toEqual([{ packrad_id: 'a', deltagare_id: 'jag', tur_id: 't', packad: true, namn: 'Marmot Helium', vikt_g: 960, produkt_id: null }])
  expect(ut.kopplingar).toEqual([{ packrad_id: 'a', tur_id: 't', sak_id: 's1', kopierad: { vikt_g: 960, storlek: null } }])
  expect(ut.nya.rader).toEqual([expect.objectContaining({ id: 'ny', namn: 'Kudde', bars_av: 'jag', alla: false, sortering: 8 })])
  expect(ut.nya.kopplingar).toEqual([{ packrad_id: 'ny', tur_id: 't', sak_id: 's2' }])
})
