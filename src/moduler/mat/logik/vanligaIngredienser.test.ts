import { describe, expect, it } from 'vitest'
import csv from '../data/vanliga-ingredienser.csv?raw'
import livsmedelCsv from '/supabase/katalog/livsmedel/livsmedel.csv?raw'
import { gramPerEnhet, tolkaVanligaIngredienser, vanligaTraffar, vanligMedNamn, viktFor } from './vanligaIngredienser'

const lista = tolkaVanligaIngredienser(csv)

/** Livsmedlen i Livsmedelsverkets databas, som seed-migreringen fyller tabellen livsmedel med. */
const livsmedel = new Map(
  livsmedelCsv
    .split(/\r?\n/)
    .slice(1)
    .filter(Boolean)
    .map((r: string) => {
      const [nummer, namn] = r.split(';')
      return [Number(nummer), namn] as const
    }),
)

describe('listan med vanliga ingredienser', () => {
  it('har cirka 250 ingredienser med unika namn', () => {
    expect(lista.length).toBeGreaterThanOrEqual(240)
    const namn = lista.map((v) => v.namn.toLowerCase())
    expect(namn.filter((n, i) => namn.indexOf(n) !== i)).toEqual([])
  })

  it('pekar bara på livsmedel som finns', () => {
    expect(lista.filter((v) => !livsmedel.has(v.livsmedel)).map((v) => v.namn)).toEqual([])
  })

  it('har en rimlig vikt per st och dl, och en vikt för den förvalda enheten', () => {
    for (const v of lista) {
      if (v.gPerSt !== null) expect(v.gPerSt, v.namn).toBeGreaterThanOrEqual(0.5)
      if (v.gPerSt !== null) expect(v.gPerSt, v.namn).toBeLessThanOrEqual(1000)
      if (v.gPerDl !== null) expect(v.gPerDl, v.namn).toBeGreaterThanOrEqual(3)
      if (v.gPerDl !== null) expect(v.gPerDl, v.namn).toBeLessThanOrEqual(150)
      if (v.enhet !== 'g' && v.enhet !== 'kg') expect(gramPerEnhet(v, v.enhet), v.namn).not.toBeNull()
    }
  })

  it('har en källa för varje vikt, och en anteckning om varför när den är osäker', () => {
    for (const v of lista) {
      if (v.gPerSt !== null || v.gPerDl !== null) expect(v.kalla, v.namn).not.toBe('')
      if (!v.saker) expect(v.anteckning, v.namn).not.toBe('')
    }
  })

  it('har de vanligaste med rätt enhet', () => {
    expect(vanligMedNamn(lista, 'ägg')).toMatchObject({ enhet: 'st', gPerSt: 50 })
    expect(vanligMedNamn(lista, 'Mjölk')).toMatchObject({ enhet: 'dl', gPerDl: 99 })
    expect(vanligMedNamn(lista, 'Mjölk laktosfri')).toMatchObject({ enhet: 'dl', laktosfri: true })
    expect(vanligMedNamn(lista, 'Vetemjöl')).toMatchObject({ enhet: 'dl', gPerDl: 56 })
    expect(vanligMedNamn(lista, 'Havregryn')).toMatchObject({ enhet: 'dl', gPerDl: 39 })
    expect(vanligMedNamn(lista, 'Smör')?.enhet).toBe('g')
  })
})

describe('tolkaVanligaIngredienser', () => {
  const huvud = 'namn;livsmedel;enhet;g_per_st;g_per_dl;laktosfri;kalla;kalla_ref;saker;anteckning'

  it('läser en rad med komma som decimaltecken', () => {
    expect(tolkaVanligaIngredienser(`${huvud}\nSalt;1975;krm;;120,5;;Uppskattning;;nej;Osäker\n`)).toEqual([
      { namn: 'Salt', livsmedel: 1975, enhet: 'krm', gPerSt: null, gPerDl: 120.5, laktosfri: false, kalla: 'Uppskattning', kallaRef: '', saker: false, anteckning: 'Osäker' },
    ])
  })

  it('stoppar fel kolumner, enheter och nummer', () => {
    expect(() => tolkaVanligaIngredienser('namn;enhet\nÄgg;st')).toThrow(/Kolumnerna/)
    expect(() => tolkaVanligaIngredienser(`${huvud}\nÄgg;1225;styck;50;;;;;ja;`)).toThrow(/okänd enhet/)
    expect(() => tolkaVanligaIngredienser(`${huvud}\nÄgg;x;st;50;;;;;ja;`)).toThrow(/nummer/)
    expect(() => tolkaVanligaIngredienser(`${huvud}\nÄgg;1225;st;50`)).toThrow(/kolumner/)
  })
})

describe('vikten för en mängd', () => {
  const agg = { gPerSt: 50, gPerDl: null }
  const mjol = { gPerSt: null, gPerDl: 56 }

  it('räknar st och dl, och skedar från dl', () => {
    expect(gramPerEnhet(agg, 'st')).toBe(50)
    expect(gramPerEnhet(mjol, 'dl')).toBe(56)
    expect(gramPerEnhet(mjol, 'msk')).toBeCloseTo(8.4)
    expect(gramPerEnhet(mjol, 'tsk')).toBeCloseTo(2.8)
    expect(gramPerEnhet(mjol, 'krm')).toBeCloseTo(0.56)
    expect(gramPerEnhet(mjol, 'ml')).toBeCloseTo(0.56)
  })

  it('saknar vikt för en enhet listan inte har, och för g och kg', () => {
    expect(gramPerEnhet(agg, 'dl')).toBeNull()
    expect(gramPerEnhet(mjol, 'st')).toBeNull()
    expect(gramPerEnhet(mjol, 'g')).toBeNull()
    expect(gramPerEnhet(mjol, 'kg')).toBeNull()
  })

  it('ger hela gram som text för fältet, och tomt när något saknas', () => {
    expect(viktFor(agg, '2', 'st')).toBe('100')
    expect(viktFor(mjol, '2,5', 'dl')).toBe('140')
    expect(viktFor(mjol, '1', 'krm')).toBe('1')
    expect(viktFor(mjol, '', 'dl')).toBe('')
    expect(viktFor(agg, '2', 'dl')).toBe('')
  })
})

describe('vanligaTraffar', () => {
  it('ger nivån enligt sökordningen', () => {
    const namn = [{ namn: 'Ägg' }, { namn: 'Äggula' }, { namn: 'Vetemjöl' }, { namn: 'Mjölk' }]
    expect(vanligaTraffar(namn, 'ägg')).toEqual([
      { sak: { namn: 'Ägg' }, niva: 0 },
      { sak: { namn: 'Äggula' }, niva: 3 },
    ])
    expect(vanligaTraffar(namn, 'mjöl').map((t) => `${t.niva} ${t.sak.namn}`)).toEqual(['2 Vetemjöl', '3 Mjölk'])
  })
})
