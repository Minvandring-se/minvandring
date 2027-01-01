import { describe, expect, it } from 'vitest'
import { behovsnamn, medSaken, nyaRader, nyRadFranVarden } from './behov'
import { viktrader } from './packlista'
import { startvikter } from './vikt'
import type { Forradssak, PackradRad, PackstatusRad } from '@/lib/typer'

const sak = (s: Partial<Forradssak> = {}): Forradssak => ({
  id: 's', produkt_id: 'p', namn: 'Fjällräven Abisko', kategori: 'sova', underkategori: 'sovsack', antal: 1, vikt_g: 1300, typ: 'ryggsack', notering: null, ...s,
})
const rad = (r: Partial<PackradRad> = {}): PackradRad => ({
  id: 'r', tur_id: 't', namn: 'Fjällräven Abisko', kategori: 'sova', underkategori: 'sovsack', produkt_id: 'p', antal: 1, vikt_g: 1300, typ: 'ryggsack',
  bars_av: 'vera', alla: false, gemensam: false, dubblett_ok: false, med: true, notering: null, sortering: 0, storlek: 'L', ...r,
})
const status = (s: Partial<PackstatusRad>): PackstatusRad => ({ packrad_id: 'r', deltagare_id: 'vera', tur_id: 't', packad: false, namn: null, vikt_g: null, produkt_id: null, ...s })
const ALLA = { som: 'alla' } as const

describe('vad raden heter när alla har var sin', () => {
  it('är sorten, utan förklaringen inom parentes', () => {
    expect(behovsnamn([sak()])).toEqual(['Sovsäck'])
    expect(behovsnamn([sak({ underkategori: 'lakan' })])).toEqual(['Lakan'])
  })

  it('är sakens eget namn utan sort eller när sorten inte säger något', () => {
    expect(behovsnamn([sak({ namn: 'Lyckoamulett', underkategori: null })])).toEqual(['Lyckoamulett'])
    expect(behovsnamn([sak({ namn: 'Lyckoamulett', kategori: 'ovrigt', underkategori: 'ovrigt' })])).toEqual(['Lyckoamulett'])
  })

  it('är sakernas egna namn när flera är av samma sort', () => {
    const regn = { kategori: 'klader', underkategori: 'regnklader' }
    expect(behovsnamn([sak({ namn: 'Jackan', ...regn }), sak(), sak({ namn: 'Byxorna', ...regn })])).toEqual(['Jackan', 'Sovsäck', 'Byxorna'])
  })
})

describe('saker som läggs till', () => {
  it('Alla har var sin: raden är behovet utan vikt, och saken är min modell', () => {
    const { rader, modeller, kopplingar } = nyaRader([sak({ storlek: 'M' })], 't', ALLA, 'vera', () => 'ny')
    expect(kopplingar).toEqual([{ packrad_id: 'ny', tur_id: 't', sak_id: 's' }])
    expect(rader).toEqual([expect.objectContaining({ id: 'ny', namn: 'Sovsäck', underkategori: 'sovsack', produkt_id: null, vikt_g: null, storlek: null, alla: true, bars_av: null })])
    expect(modeller).toEqual([{ packrad_id: 'ny', deltagare_id: 'vera', tur_id: 't', packad: false, namn: 'Fjällräven Abisko', vikt_g: 1300, produkt_id: 'p' }])
  })

  it('bara min startvikt ökar, och hos de andra saknas en vikt', () => {
    const { rader, modeller } = nyaRader([sak()], 't', ALLA, 'vera', () => 'ny')
    const v = startvikter(viktrader([{ ...rad(), ...rader[0] }], modeller), ['vera', 'elis'].map((id) => ({ id, typ: 'person', matandel: null })), new Map())
    expect(v.get('vera')).toMatchObject({ start: 1300, saknas: 0 })
    expect(v.get('elis')).toMatchObject({ start: 0, saknas: 1 })
  })

  it('Jag och Gemensam: saken ligger på raden som förut, utan modell', () => {
    for (const som of ['jag', 'gemensam'] as const) {
      const { rader, modeller, kopplingar } = nyaRader([sak()], 't', { som, id: 'vera' }, 'vera')
      expect(kopplingar).toEqual([{ packrad_id: rader[0].id, tur_id: 't', sak_id: 's' }])
      expect(rader[0]).toMatchObject({ namn: 'Fjällräven Abisko', vikt_g: 1300, produkt_id: 'p', bars_av: 'vera' })
      expect(modeller).toEqual([])
    }
  })

  it('en sak man skriver in själv behåller namnet, men vikten är min', () => {
    const v = { namn: 'Kåsa', kategori: 'kok', underkategori: 'kasa', antal: 1, vikt_g: 60, typ: 'ryggsack', notering: null } as const
    const { rader, modeller } = nyRadFranVarden(v, 't', ALLA, 'vera', () => 'ny')
    expect(rader[0]).toMatchObject({ namn: 'Kåsa', vikt_g: null, alla: true })
    expect(modeller[0]).toMatchObject({ namn: 'Kåsa', vikt_g: 60 })
    expect(nyRadFranVarden(v, 't', { som: 'jag', id: 'vera' }, 'vera').modeller).toEqual([])
  })
})

describe('när en rad byter till eller från Alla har var sin', () => {
  it('till alla: saken följer med den som bar den, med vikten i formuläret och bocken', () => {
    const bock = (id: string) => (id === 'vera' ? status({ packad: true }) : undefined)
    const vem = { alla: true, bars_av: null, gemensam: false, storlek: null }
    expect(medSaken(rad(), { ...vem, vikt_g: 1250 }, bock)).toEqual({
      andring: { ...vem, namn: 'Sovsäck', produkt_id: null, vikt_g: null },
      modell: status({ packad: true, namn: 'Fjällräven Abisko', vikt_g: 1250, produkt_id: 'p' }),
    })
    expect(medSaken(rad(), vem, bock).modell?.vikt_g).toBe(1300)
    // Ett nytt namn hör till saken, och en ny sort till raden.
    const bytt = medSaken(rad(), { ...vem, namn: 'Min säck', kategori: 'sova', underkategori: 'liggunderlag' }, bock)
    expect([bytt.modell?.namn, bytt.andring.namn]).toEqual(['Min säck', 'Liggunderlag'])
  })

  it('från alla: raden blir den nya bärarens egen modell', () => {
    const r = rad({ namn: 'Sovsäck', alla: true, bars_av: null, vikt_g: null, produkt_id: null, storlek: null })
    const vem = { alla: false, bars_av: 'vera', gemensam: false }
    const min = () => status({ namn: 'Abisko', vikt_g: 1300, produkt_id: 'p' })
    expect(medSaken(r, vem, min)).toEqual({ andring: { ...vem, namn: 'Abisko', vikt_g: 1300, produkt_id: 'p' }, modell: null })
    // En vikt man skrev i formuläret går före.
    expect(medSaken(r, { ...vem, vikt_g: 1200 }, min).andring.vikt_g).toBe(1200)
    expect(medSaken(r, vem, () => undefined).andring).toEqual(vem)
  })

  it('andra ändringar lämnas som de är', () => {
    expect(medSaken(rad({ alla: true, bars_av: null }), { antal: 2 }, () => undefined)).toEqual({ andring: { antal: 2 }, modell: null })
    expect(medSaken(rad(), { bars_av: 'elis', alla: false, gemensam: false }, () => undefined).andring).toEqual({ bars_av: 'elis', alla: false, gemensam: false })
  })
})
