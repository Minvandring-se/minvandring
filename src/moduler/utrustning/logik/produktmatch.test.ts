import { describe, expect, it } from 'vitest'
import { KATEGORIER, kategoriForUnder } from './forrad'
import { endaProdukten, kanVaraIKatalogen, katalogforslag, markeINamn, sakMedProdukt, startsokning } from './produktmatch'
import { grupperaModeller } from './produktsok'
import type { Produkt } from '@/lib/typer'

const p = (marke: string, modell: string, r: Partial<Produkt> = {}): Produkt => ({ id: `${marke} ${modell} ${r.version ?? ''}`, marke, modell, version: null, kategori: 'talt', underkategori: 'talt', packvikt_g: 1000, kontrollerad: null, granskad: null, kalla_typ: 'tillverkare', ...r })
const produkter = [
  p('Hilleberg', 'Akto'),
  p('Hilleberg', 'Nallo 2'),
  p('Hilleberg', 'Nallo 2 GT'),
  p('Hilleberg', 'Nallo 3'),
  p('Therm-a-Rest', 'NeoAir XLite', { version: 'Regular', kategori: 'sova', underkategori: 'liggunderlag' }),
  p('Therm-a-Rest', 'NeoAir XLite', { version: 'Long', kategori: 'sova', underkategori: 'liggunderlag' }),
  p('Haglöfs', 'Roc Jacket M', { kategori: 'klader', underkategori: 'regnklader' }),
]
const modeller = grupperaModeller(produkter)
const marken = [...new Set(produkter.map((x) => x.marke)), 'On', 'Ivanhoe', 'Ivanhoe of Sweden', 'Buff']
const forslag = (namn: string) => {
  const f = katalogforslag(namn, marken, modeller)
  return f && [f.marke, f.modell?.modell ?? null]
}

describe('markeINamn', () => {
  it('hittar märket som hela ord, utan hänsyn till prickar och bindestreck', () => {
    expect(markeINamn('Skaljacka haglofs', marken)).toBe('Haglöfs')
    expect(markeINamn('Thermarest underlag', marken)).toBe('Therm-a-Rest')
    expect(markeINamn('Tröja Ivanhoe of Sweden', marken)).toBe('Ivanhoe of Sweden')
  })

  it('gissar inte på korta märken, delar av ord eller när märket är hela namnet', () => {
    for (const namn of ['Sätt on på', 'Hillebergs', 'Buff', 'Astmaspray']) expect(markeINamn(namn, marken), namn).toBeNull()
  })
})

it('startsokning visar jackor när sorten är okänd', () => {
  expect([startsokning('Tunna jackan', ''), startsokning('Regnjacka', 'regnklader'), startsokning('Skor', '')]).toEqual(['jacka', '', ''])
})

describe('katalogforslag', () => {
  it('ger modellen när hela dess namn står där, och den längsta när flera gör det', () => {
    expect(forslag('Tält Hilleberg Akto (grönt)')).toEqual(['Hilleberg', 'Akto'])
    expect(forslag('Hilleberg Nallo 2')).toEqual(['Hilleberg', 'Nallo 2'])
    expect(forslag('Hilleberg Nallo 2 GT')).toEqual(['Hilleberg', 'Nallo 2 GT'])
    expect(forslag('Roc jacket Haglöfs')).toEqual(['Haglöfs', 'Roc Jacket'])
  })

  it('ger bara märket när modellen är oklar, och inget utan märke', () => {
    expect(forslag('Hilleberg Nallo')).toEqual(['Hilleberg', null])
    expect(forslag('Hilleberg Akto Nallo 9')).toEqual(['Hilleberg', 'Akto'])
    expect(forslag('Akto tält')).toBeNull()
  })
})

it('kanVaraIKatalogen stämmer med katalogens CSV-filer', () => {
  const filer = import.meta.glob<string>('../../../../supabase/katalog/*.csv', { query: '?raw', import: 'default', eager: true })
  const med = new Set(
    Object.values(filer).flatMap((fil) => {
      const [huvud, ...rader] = fil.replace(/^\uFEFF/, '').trim().split(/\r?\n/)
      const i = huvud.split(';').indexOf('underkategori')
      return rader.map((r) => kategoriForUnder(r.split(';')[i])?.nyckel)
    }),
  )
  for (const k of KATEGORIER) expect(kanVaraIKatalogen(k.nyckel), k.nyckel).toBe(med.has(k.nyckel))
  expect(kanVaraIKatalogen('')).toBe(true)
})

it('endaProdukten kräver ett val för storlekar och kläder', () => {
  const enda = (modell: string) => endaProdukten(modeller.find((m) => m.modell === modell)!)?.modell ?? null
  expect([enda('Akto'), enda('NeoAir XLite'), enda('Roc Jacket')]).toEqual(['Akto', null, null])
})

it('sakMedProdukt behåller den egna vikten och tar annars katalogens', () => {
  expect(sakMedProdukt({ vikt_g: 0 }, produkter[0], null).vikt_g).toBe(0)
  expect(sakMedProdukt({ vikt_g: null }, produkter[6], 'L')).toEqual({ produkt_id: produkter[6].id, namn: 'Haglöfs Roc Jacket M', kategori: 'klader', underkategori: 'regnklader', vikt_g: 1000, storlek: 'L', egenskaper: null })
})
