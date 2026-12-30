import { describe, expect, it } from 'vitest'
import { arVald, attLaggaTill, lasFiltext, lasLista, lasVikt, MAX_RADER, medNyKategori, medProdukt, radfel, utanProdukt } from './listimport'
import { underkategoriFor } from './forrad'
import type { Produkt } from '@/lib/typer'

const las = (text: string, forrad: { namn: string }[] = [], namn = 'Test') => lasLista(text, forrad, namn).rader
const kort = (text: string) => las(text).map((r) => [r.falt.namn, r.falt.antal, r.falt.vikt, r.falt.kategori])

describe('lasLista', () => {
  it('läser en annan packapps fil med antal, enhet, på kroppen och förbrukas', () => {
    const rader = las(
      [
        'Item Name,Category,desc,qty,weight,unit,url,price,worn,consumable',
        'Tent,Shelter,"Akto, green",1,3.75,pound,,0,,',
        'Socks,Clothing,,2,70,gram,,0,Worn,',
        'Fuel,Kitchen,,1,8.1,ounce,,0,,Consumable',
        'Trail runners,Footwear,,1,0,gram,,0,,',
      ].join('\r\n'),
    )
    expect(rader.map((r) => [r.falt.namn, r.falt.antal, r.falt.vikt, r.falt.kategori, r.falt.underkategori, r.falt.typ])).toEqual([
      ['Tent', '1', '1701', 'talt', 'talt', 'ryggsack'],
      ['Socks', '2', '70', 'klader', 'strumpor', 'kropp'],
      ['Fuel', '1', '230', 'kok', 'bransle', 'forbrukas'],
      ['Trail runners', '1', '', '', '', 'ryggsack'],
    ])
    expect(rader[0].falt.notering).toBe('Akto, green')
    expect(radfel(rader[3])).toBe('Välj en kategori.')
  })

  it('läser ett kalkylark med titel överst, kategorier som egna rader och vem som bär', () => {
    const rader = las(
      [
        '\tPacklista\tBocka i Med för det som ska med',
        'Med\tSak\tAntal\tVikt/st (g)\tBärs av\tTyp\tNotering\tRadvikt (g)\tKategori',
        '\tKläder\t\t\t\t\t\t0\tKläder',
        '1\tSkärp\t1\t120\tAlla\tPå kroppen\t\t120\tKläder',
        '1\tSkjorta\t2,0\t\tTest\tRyggsäck\t"Två rader\noch ""citat"""\t0\tKläder',
        '1\tStormkök\t1\t1 100\tBo\tRyggsäck\t\t1100\tKök',
      ].join('\n'),
    )
    expect(rader.map((r) => [r.falt.namn, r.falt.antal, r.falt.vikt, r.falt.kategori, r.falt.typ, arVald(r)])).toEqual([
      ['Skärp', '1', '120', 'klader', 'kropp', true],
      ['Skjorta', '2', '', 'klader', 'ryggsack', true],
      ['Stormkök', '1', '1100', 'kok', 'ryggsack', false],
    ])
    expect(rader[1].falt.notering).toBe('Två rader och "citat"')
    expect(rader[2].barsAv).toBe('Bo')
  })

  it('väljer allt när man inte själv står bland dem som bär', () => {
    expect(las('Sak\tBärs av\nTält\tBo\nKåsa\tEva').every(arVald)).toBe(true)
  })

  it('läser en CSV med semikolon och vikten i kilo', () => {
    expect(kort('Namn;Vikt (kg);Antal\nTält;1,7;1\nSked;0,02;2')).toEqual([
      ['Tält', '1', '1700', 'talt'],
      ['Sked', '2', '20', 'kok'],
    ])
    // Utan enhet: decimaler och bara små tal är kilo.
    expect(kort('Namn;Vikt\nTält;1,7\nPulka;5')[1][2]).toBe('5000')
  })

  it('läser en tabell utan rubriker', () => {
    expect(kort('Tält\t1\t1700\nSovsäck\t1\t950\nStrumpor\t3\t80')).toEqual([
      ['Tält', '1', '1700', 'talt'],
      ['Sovsäck', '1', '950', 'sova'],
      ['Strumpor', '3', '80', 'klader'],
    ])
    expect(kort('Tält\t1\nKåsa\t2')).toEqual([
      ['Tält', '1', '', 'talt'],
      ['Kåsa', '2', '', 'kok'],
    ])
  })

  it('läser vanlig text med en sak per rad', () => {
    expect(kort('Kläder:\n- 2 x strumpor, 80 g\n* Lyckotröja (0,3 kg)\n• Skärp\n\nKök\nKåsa x2 65g\nOsprey Exos 58\nTotalt 5 kg')).toEqual([
      ['Strumpor', '2', '80', 'klader'],
      ['Lyckotröja', '1', '300', 'klader'],
      ['Skärp', '1', '', 'klader'],
      ['Kåsa', '2', '65', 'kok'],
      ['Osprey Exos 58', '1', '', 'kok'],
    ])
    expect(kort('Skor\nVatten').map((r) => r[0])).toEqual(['Skor', 'Vatten'])
    expect(kort('Tält, 1 700 g')).toEqual([['Tält', '1', '1700', 'talt']])
  })

  it('markerar det som redan finns, oavsett stora och små bokstäver', () => {
    const [r] = las('pannlampa 80 g', [{ namn: 'Pannlampa ' }])
    expect([r.finnsRedan, arVald(r)]).toEqual([true, false])
  })

  it('tar högst ett visst antal rader och säger till', () => {
    const r = lasLista('Sak\n'.repeat(MAX_RADER + 1), [], '')
    expect([r.rader.length, r.forMange]).toEqual([MAX_RADER, true])
    expect(lasLista('  \n ', [], '').rader).toEqual([])
  })

  it('hittar bara sorter som finns', () => {
    for (const namn of ['Backpack', 'Sleeping bag', 'Sleeping pad', 'Pillow', 'Hammock', 'Stove', 'Pot', 'Spoon', 'Water filter', 'Bottle', 'Rain jacket', 'Pants', 'Gloves', 'Headlamp', 'Charger', 'Map', 'Knife', 'Trekking poles', 'Toothbrush']) {
      const { kategori, underkategori } = las(namn)[0].falt
      expect(underkategoriFor(kategori, underkategori), namn).not.toBeNull()
    }
  })
})

describe('lasVikt', () => {
  it('ger hela gram, tomt när vikten saknas och texten när den inte går att läsa', () => {
    expect([lasVikt('1,700', 'g'), lasVikt('1,700', 'kg'), lasVikt('950,4', 'g'), lasVikt('ca 200 g', null), lasVikt('10 oz', null)]).toEqual(['1700', '1700', '950', '200', '283'])
    expect([lasVikt('', 'g'), lasVikt('0', 'g'), lasVikt('-', null)]).toEqual(['', '', ''])
    expect(lasVikt('väg den', 'g')).toBe('väg den')
  })
})

describe('raderna', () => {
  it('sparar bara valda saker utan fel och räknar de som ska rättas', () => {
    const [talt, sten, vikt] = las('Tält 1,7 kg\nLyckosten 20 g\nKåsa 60 g')
    const rader = [talt, sten, { ...vikt, falt: { ...vikt.falt, vikt: 'väg den' } }]
    expect(attLaggaTill(rader)).toEqual({ saker: [{ namn: 'Tält', kategori: 'talt', underkategori: 'talt', typ: 'ryggsack', antal: 1, vikt_g: 1700, notering: null, produkt_id: null, storlek: null }], attRatta: 2 })
    expect(attLaggaTill([{ ...talt, val: false }])).toEqual({ saker: [], attRatta: 0 })
    expect(radfel(medNyKategori(sten, 'ovrigt'))).toBeNull()
  })

  it('byter till en produkt ur katalogen och tillbaka, med vikten ur listan före katalogens', () => {
    const p: Produkt = { id: 'p1', marke: 'Haglöfs', modell: 'Roc Jacket M', version: null, kategori: 'klader', underkategori: 'regnklader', packvikt_g: 400, kontrollerad: null, granskad: null, kalla_typ: 'tillverkare' }
    const [vagd, ovagd] = las('2 x jacka 380 g\nJacka')
    const sak = (r: typeof vagd) => attLaggaTill([r]).saker[0]
    expect(sak(medProdukt(vagd, p, 'L'))).toMatchObject({ namn: 'Haglöfs Roc Jacket M', underkategori: 'regnklader', antal: 2, vikt_g: 380, produkt_id: 'p1', storlek: 'L' })
    expect(sak(medProdukt(ovagd, p, null)).vikt_g).toBe(400)
    // Ett nytt val utgår från listan, inte från det förra valet.
    expect(sak(medProdukt(medProdukt(ovagd, p, null), { ...p, id: 'p2', packvikt_g: 500 }, null)).vikt_g).toBe(500)
    expect(utanProdukt(medProdukt(vagd, p, 'L'))).toEqual(vagd)
  })

  it('behåller på kroppen ur listan när man byter kategori', () => {
    const [r] = las('Item name,qty,worn\nThing,1,Worn')
    expect(medNyKategori(r, 'kok').falt.typ).toBe('kropp')
  })
})

describe('lasFiltext', () => {
  it('läser UTF-8 och Excels svenska kodning, och säger till om en Excelfil', () => {
    expect(lasFiltext(new TextEncoder().encode('Tält'))).toEqual({ ok: true, text: 'Tält' })
    expect(lasFiltext(new Uint8Array([0x54, 0xe4, 0x6c, 0x74]))).toEqual({ ok: true, text: 'Tält' })
    expect(lasFiltext(new Uint8Array([0x50, 0x4b, 3, 4])).ok).toBe(false)
  })
})
