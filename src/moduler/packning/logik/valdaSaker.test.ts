import { describe, expect, it } from 'vitest'
import { laggTillText, medAntal, medKok, sakerPerKategori, sakvikttext, urvalstext, valdaSaker } from './valdaSaker'
import { nyaRader } from './behov'
import type { Forradssak } from '@/lib/typer'

const sak = (id: string, falt: Partial<Forradssak> = {}): Forradssak =>
  ({ id, namn: id, kategori: 'kok', underkategori: 'bransle', produkt_id: null, antal: 1, vikt_g: 100, typ: 'bas', notering: null, storlek: null, ...falt }) as Forradssak

describe('antalet per sak', () => {
  it('höjs, sänks och tas bort på noll, och går aldrig över gränsen', () => {
    const en = medAntal(new Map(), 'gas', 1)
    const tva = medAntal(en, 'gas', 2)
    expect([...tva]).toEqual([['gas', 2]])
    expect([...en]).toEqual([['gas', 1]])
    expect(medAntal(en, 'gas', 0).size).toBe(0)
    expect(medAntal(en, 'gas', 5000).get('gas')).toBe(999)
  })

  it('ett kök väljs med så många man har av varje del, och en del som redan är vald behåller sitt antal', () => {
    const delar = [sak('gas', { antal: 3 }), sak('brannare')]
    expect([...medKok(new Map(), delar, true)]).toEqual([['gas', 3], ['brannare', 1]])
    const valda = medKok(new Map([['gas', 2]]), delar, true)
    expect([...valda]).toEqual([['gas', 2], ['brannare', 1]])
    expect(medKok(valda, delar, false).size).toBe(0)
  })

  it('två kök som delar på en brännare väljer den en gång', () => {
    const brannare = sak('brannare')
    const valda = medKok(medKok(new Map(), [brannare, sak('gas', { antal: 2 })], true), [brannare, sak('panna')], true)
    expect([...valda]).toEqual([['brannare', 1], ['gas', 2], ['panna', 1]])
  })

  it('är antalet man valde och inte det man har i förrådet, också i turens rader', () => {
    const saker = [sak('gas', { antal: 3 }), sak('kasa'), sak('tält')]
    const valda = valdaSaker(saker, new Map([['tält', 1], ['gas', 1]]))
    expect(valda.map((s) => [s.id, s.antal])).toEqual([['gas', 1], ['tält', 1]])
    expect(saker[0].antal).toBe(3)
    expect(nyaRader(valda, 'tur', { som: 'jag', id: 'anna' }, 'anna').rader.map((r) => r.antal)).toEqual([1, 1])
  })
})

describe('texterna', () => {
  it('visar hur många man har, och summan när man tar med flera', () => {
    expect(sakvikttext({ vikt_g: 199, antal: 3 }, 0)).toBe('199 g · du har 3')
    expect(sakvikttext({ vikt_g: 199, antal: 3 }, 2)).toBe('2 × 199 g = 398 g')
    expect(sakvikttext({ vikt_g: 199, antal: 1 }, 1)).toBe('199 g')
    expect(sakvikttext({ vikt_g: null, antal: 2 }, 2)).toBe('Ingen vikt · du har 2')
    expect(sakvikttext({ vikt_g: 0, antal: 1 }, 1)).toBe('0 g')
  })

  it('knappen räknar varje exemplar, och en vikt som saknas räknas aldrig som noll', () => {
    expect(laggTillText([])).toBe('Lägg till')
    expect(laggTillText([{ vikt_g: 199, antal: 1 }])).toBe('Lägg till 1 sak · 199 g')
    expect(laggTillText([{ vikt_g: 199, antal: 2 }, { vikt_g: 75, antal: 2 }])).toBe('Lägg till 4 saker · 548 g')
    expect(laggTillText([{ vikt_g: 199, antal: 2 }, { vikt_g: null, antal: 1 }])).toBe('Lägg till 3 saker · minst 398 g')
    expect(laggTillText([{ vikt_g: null, antal: 2 }])).toBe('Lägg till 2 saker')
  })
})

describe('det man har valt till en tur', () => {
  it('räknar en sak med flera exemplar en gång, med hela vikten', () => {
    expect(urvalstext([{ vikt_g: 60, antal: 3 }])).toBe('1 sak · 180 g')
    expect(urvalstext([{ vikt_g: 60, antal: 3 }, { vikt_g: null, antal: 1 }])).toBe('2 saker · minst 180 g')
  })
})

describe('sakerPerKategori', () => {
  it('följer förrådets ordning, sedan sort och namn, och tar bara med kategorier med saker', () => {
    const grupper = sakerPerKategori([
      { namn: 'Socks B', kategori: 'klader', underkategori: 'strumpor' },
      { namn: 'Okänd', kategori: 'klader', underkategori: null },
      { namn: 'Akto', kategori: 'talt', underkategori: 'talt' },
      { namn: 'Socks A', kategori: 'klader', underkategori: 'strumpor' },
      { namn: 'Abisko', kategori: 'klader', underkategori: 'byxor' },
    ])
    expect(grupper.map((g) => g.nyckel)).toEqual(['talt', 'klader'])
    const klader = grupper[1].saker.map((s) => s.namn)
    expect(klader.at(-1)).toBe('Okänd')
    expect(klader.indexOf('Socks B') - klader.indexOf('Socks A')).toBe(1)
  })
})
