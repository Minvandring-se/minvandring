import { describe, expect, it } from 'vitest'
import { medProdukt, medStorlek, sakerFranKatalogen, utanEgna, type Valdaprodukter } from './katalogval'
import type { Modell } from '@/moduler/utrustning'
import type { Produkt } from '@/lib/typer'

const produkt = (id: string, falt: Partial<Produkt> = {}): Produkt =>
  ({ id, marke: 'Primus', modell: 'Lite', version: null, kategori: 'kok', underkategori: 'brannare', packvikt_g: 120, kontrollerad: null, granskad: null, kalla_typ: 'tillverkare', egenskaper: {}, ...falt }) as Produkt
const tomt: Valdaprodukter = new Map()
const nyaId = () => {
  let n = 0
  return () => `sak${++n}`
}

describe('det man väljer ur katalogen', () => {
  it('behåller sakens id och storlek när antalet ändras, så att ett nytt försök inte ger två saker', () => {
    const id = nyaId()
    const jacka = produkt('p1', { kategori: 'klader', underkategori: 'regnklader' })
    const en = medStorlek(medProdukt(tomt, jacka, 1, id), 'p1', 'L')
    const tva = medProdukt(en, jacka, 2, id)
    expect(tva.get('p1')).toMatchObject({ sakId: 'sak1', antal: 2, storlek: 'L' })
    expect(medProdukt(tva, jacka, 0, id).size).toBe(0)
    expect(medProdukt(tomt, jacka, 5000, id).get('p1')?.antal).toBe(999)
  })

  it('en storlek på något som inte är valt ändrar inget', () => {
    expect(medStorlek(tomt, 'p1', 'L')).toBe(tomt)
  })

  it('blir en sak med katalogens uppgifter, och en vikt som saknas är tom och inte noll', () => {
    const id = nyaId()
    const valda = medProdukt(medProdukt(tomt, produkt('p1'), 2, id), produkt('p2', { packvikt_g: null }), 1, id)
    expect(sakerFranKatalogen(valda)).toMatchObject([
      { id: 'sak1', produkt_id: 'p1', namn: 'Primus Lite', antal: 2, vikt_g: 120, kategori: 'kok', underkategori: 'brannare' },
      { id: 'sak2', produkt_id: 'p2', antal: 1, vikt_g: null },
    ])
  })
})

it('katalogen visar inte det man redan har, men de andra storlekarna', () => {
  const modell = (nyckel: string, ...ider: string[]): Modell => ({ nyckel, marke: 'Primus', modell: nyckel, varianter: ider.map((i) => produkt(i)) })
  const kvar = utanEgna([modell('a', 'a1', 'a2'), modell('b', 'b1')], new Set(['a1', 'b1']))
  expect(kvar.map((m) => [m.nyckel, m.varianter.map((v) => v.id)])).toEqual([['a', ['a2']]])
})
