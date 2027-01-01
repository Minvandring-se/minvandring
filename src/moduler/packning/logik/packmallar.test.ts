import { describe, expect, it } from 'vitest'
import { kladinfo, ledigtMallnamn, mallraderFranForrad, mallradFranVarden, mallSomGruppensLista, radnamn, uppskattadVikt, mallPerKategori, mallvem, mallvikter, nastaSortering, nyMallrad, sakerText, sammanfatta, tolkaMallnamn, vemKolumner, visatNamn, type Packmallrad } from './packmallar'

const rad = (r: Partial<Packmallrad>): Packmallrad => ({
  id: r.namn ?? 'x',
  namn: 'Sak',
  kategori: 'ovrigt',
  underkategori: null,
  antal: 1,
  vikt_g: 100,
  typ: 'ryggsack',
  alla: false,
  gemensam: false,
  egen_namn: null,
  egen_vikt_g: null,
  sortering: 0,
  ...r,
})

describe('tolkaMallnamn', () => {
  it('tar bort mellanslag och stoppar tomma och för långa namn', () => {
    expect(tolkaMallnamn('  Fjällen ')).toEqual({ namn: 'Fjällen' })
    expect(tolkaMallnamn('   ')).toEqual({ fel: 'Skriv ett namn på packlistan.' })
    expect(tolkaMallnamn('a'.repeat(81))).toHaveProperty('fel')
    expect(tolkaMallnamn('a'.repeat(80))).toEqual({ namn: 'a'.repeat(80) })
  })
})

describe('ledigtMallnamn', () => {
  it('ger namnet när det är ledigt och annars nästa nummer, oavsett stora och små bokstäver', () => {
    expect(ledigtMallnamn('Kungsleden', ['Sarek'])).toBe('Kungsleden')
    expect(ledigtMallnamn('Kungsleden', ['kungsleden'])).toBe('Kungsleden (2)')
    expect(ledigtMallnamn('Kungsleden', ['Kungsleden', 'Kungsleden (2)'])).toBe('Kungsleden (3)')
  })

  it('håller sig inom 80 tecken', () => {
    const langt = 'a'.repeat(80)
    expect(ledigtMallnamn(langt, [langt]).length).toBeLessThanOrEqual(80)
  })
})

describe('sammanfatta', () => {
  it('räknar saker med antal, basvikt utan det gemensamma och rader utan vikt', () => {
    const s = sammanfatta([
      rad({ namn: 'Ryggsäck', vikt_g: 1200 }),
      rad({ namn: 'Sovsäck', vikt_g: 800, alla: true }),
      rad({ namn: 'Strumpor', vikt_g: 60, antal: 2 }),
      rad({ namn: 'Tält', vikt_g: 1800, gemensam: true }),
      rad({ namn: 'Skor', vikt_g: 900, typ: 'kropp' }),
      rad({ namn: 'Gas', vikt_g: 350, typ: 'forbrukas', gemensam: true }),
      rad({ namn: 'Kniv', vikt_g: null }),
    ])
    expect(s).toEqual({ saker: 8, basvikt_g: 2120, gemensamt_g: 1800, utanVikt: 1 })
  })

  it('min egen modell räknas i stället för radens, också när den saknar vikt', () => {
    expect(sammanfatta([rad({ alla: true, vikt_g: 1000, egen_namn: 'Min dunsäck', egen_vikt_g: 800 })]).basvikt_g).toBe(800)
    expect(sammanfatta([rad({ alla: true, vikt_g: 1000, egen_namn: 'Lånad säck', egen_vikt_g: null })])).toMatchObject({ basvikt_g: 0, utanVikt: 1 })
  })

  it('en tom mall har inget', () => {
    expect(sammanfatta([])).toEqual({ saker: 0, basvikt_g: 0, gemensamt_g: 0, utanVikt: 0 })
  })
})

describe('mallPerKategori', () => {
  it('följer förrådets ordning och mallens ordning och hoppar över tomma kategorier', () => {
    const k = mallPerKategori([
      rad({ namn: 'Kniv', kategori: 'ovrigt', sortering: 2 }),
      rad({ namn: 'Sovsäck', kategori: 'sova', sortering: 3 }),
      rad({ namn: 'Lampa', kategori: 'ovrigt', sortering: 1 }),
    ])
    expect(k.map((x) => [x.nyckel, x.rader.map((r) => r.namn)])).toEqual([
      ['sova', ['Sovsäck']],
      ['ovrigt', ['Lampa', 'Kniv']],
    ])
  })
})

it('sakerText', () => {
  expect(sakerText(1)).toBe('1 sak')
  expect(sakerText(3)).toBe('3 saker')
})

it('visatNamn ger min modell när den finns', () => {
  expect(visatNamn(rad({ namn: 'Sovsäck', alla: true, egen_namn: 'Min dunsäck' }))).toBe('Min dunsäck')
  expect(visatNamn(rad({ namn: 'Sovsäck', alla: true }))).toBe('Sovsäck')
})

describe('mallvikter', () => {
  it('delar upp i egen basvikt, gemensamt, förbrukning och på kroppen, med min modell och antal', () => {
    const v = mallvikter([
      rad({ namn: 'Ryggsäck', kategori: 'packning', vikt_g: 1200 }),
      rad({ namn: 'Sovsäck', kategori: 'sova', alla: true, vikt_g: 1000, egen_namn: 'Dunsäck', egen_vikt_g: 800 }),
      rad({ namn: 'Strumpor', kategori: 'klader', vikt_g: 60, antal: 2 }),
      rad({ namn: 'Tält', kategori: 'talt', gemensam: true, vikt_g: 1800 }),
      rad({ namn: 'Gas', kategori: 'kok', typ: 'forbrukas', gemensam: true, vikt_g: 350 }),
      rad({ namn: 'Kängor', kategori: 'skor', typ: 'kropp', vikt_g: 900 }),
      rad({ namn: 'Kniv', vikt_g: null }),
    ])
    expect(v).toEqual({
      bas_g: 2120,
      gemensamt_g: 1800,
      forbrukas_g: 350,
      kropp_g: 900,
      perKategori: [
        { kategori: 'packning', vikt: 1200 },
        { kategori: 'sova', vikt: 800 },
        { kategori: 'klader', vikt: 120 },
      ],
      bas_ungefar: false,
      gemensamt_ungefar: false,
    })
  })
})

describe('vem i mallen', () => {
  it('läser vem från raden och tömmer den egna modellen när raden slutar vara alla', () => {
    expect(mallvem(rad({ alla: true }))).toBe('alla')
    expect(mallvem(rad({ gemensam: true }))).toBe('gemensam')
    expect(mallvem(rad({}))).toBe('jag')
    expect(vemKolumner('alla')).toEqual({ alla: true, gemensam: false })
    expect(vemKolumner('gemensam')).toEqual({ alla: false, gemensam: true, egen_namn: null, egen_vikt_g: null, egen_produkt_id: null })
  })
})

describe('nyMallrad och nastaSortering', () => {
  it('gör en rad med vem, inom gränserna och sist i mallen', () => {
    const r = nyMallrad('m1', { namn: 'a'.repeat(130), kategori: 'sova', underkategori: 'sovsack', antal: 1500, vikt_g: 900, typ: 'ryggsack' }, 'alla', 4)
    expect(r).toMatchObject({ mall_id: 'm1', alla: true, gemensam: false, produkt_id: null, antal: 999, sortering: 4 })
    expect(r.namn).toHaveLength(120)
    expect(nastaSortering([{ sortering: 3 }, { sortering: 7 }])).toBe(8)
    expect(nastaSortering([])).toBe(1)
    expect(nastaSortering([{ sortering: 10000 }])).toBe(10000)
  })
})

describe('mallraderFranForrad', () => {
  it('lägger sakerna sist i mallen som egna saker, i den valda ordningen', () => {
    const saker = [
      { namn: 'Kajka 85', kategori: 'packning', underkategori: 'ryggsack', produkt_id: 'p1', antal: 1, vikt_g: 3390, typ: 'ryggsack' as const },
      { namn: 'Pannlampa', kategori: 'prylar', underkategori: null, antal: 2, vikt_g: null, typ: 'ryggsack' as const },
    ]
    const rader = mallraderFranForrad('m1', saker, [{ sortering: 3 }, { sortering: 7 }])
    expect(rader.map((r) => [r.namn, r.sortering, r.alla, r.gemensam, r.mall_id])).toEqual([
      ['Kajka 85', 8, false, false, 'm1'],
      ['Pannlampa', 9, false, false, 'm1'],
    ])
    expect(rader[0]).toMatchObject({ produkt_id: 'p1', vikt_g: 3390, antal: 1, sak_id: null })
    expect(mallraderFranForrad('m1', [{ ...saker[0], id: 's1' }], [], 'alla')[0].sak_id).toBe('s1')
    expect(rader[1]).toMatchObject({ produkt_id: null, vikt_g: null, antal: 2 })
  })

  it('ger alla rader samma val av vem som tar med dem', () => {
    const sak = { namn: 'Tält', kategori: 'talt', underkategori: null, antal: 1, vikt_g: 2000, typ: 'ryggsack' as const }
    expect(mallraderFranForrad('m1', [sak], [], 'gemensam').map((r) => [r.alla, r.gemensam])).toEqual([[false, true]])
    expect(mallraderFranForrad('m1', [sak], [], 'alla').map((r) => [r.alla, r.gemensam])).toEqual([[true, false]])
  })

  it('Alla har var sin: raden är behovet, och saken är min egen modell', () => {
    const sak = { namn: 'Abisko', kategori: 'sova', underkategori: 'sovsack', produkt_id: 'p', antal: 1, vikt_g: 1300, typ: 'ryggsack' as const }
    const min = { egen_namn: 'Abisko', egen_vikt_g: 1300, egen_produkt_id: 'p', vikt_g: null, produkt_id: null }
    expect(mallraderFranForrad('m1', [sak], [], 'alla')[0]).toMatchObject({ namn: 'Sovsäck', ...min })
    expect(mallradFranVarden('m1', sak, [{ sortering: 4 }], 'alla')).toMatchObject({ namn: 'Abisko', sortering: 5, ...min })
    expect(mallradFranVarden('m1', sak, [], 'jag')).not.toHaveProperty('egen_namn')
  })

  it('börjar på 1 i en tom mall', () => {
    expect(mallraderFranForrad('m1', [{ namn: 'a', kategori: 'sova', underkategori: null, antal: 1, vikt_g: 1, typ: 'ryggsack' }], [])[0].sortering).toBe(1)
  })
})

describe('förrådets uppgifter i packlistan', () => {
  const regnjacka = { packvikt_g: 530, granskad: null, kontrollerad: null, kalla_typ: 'butik' as const, underkategori: 'regnklader', egenskaper: { kon: 'herr' } }

  it('katalogens ogranskade vikt är uppskattad, men inte en ändrad vikt, en granskad vikt eller en egen modell', () => {
    expect(uppskattadVikt(rad({ vikt_g: 530, produkter: regnjacka }))).toBe(true)
    expect(uppskattadVikt(rad({ vikt_g: 540, produkter: regnjacka }))).toBe(false)
    expect(uppskattadVikt(rad({ vikt_g: 530, produkter: { ...regnjacka, kalla_typ: 'tillverkare', granskad: '2026-11-01' } }))).toBe(false)
    expect(uppskattadVikt(rad({ vikt_g: 530, alla: true, egen_namn: 'Min jacka', produkter: regnjacka }))).toBe(false)
    expect(uppskattadVikt(rad({ vikt_g: 530 }))).toBe(false)
    expect(uppskattadVikt(rad({ vikt_g: 530, produkter: regnjacka, sak: { vagd_g: 530 } }))).toBe(false)
    expect(uppskattadVikt(rad({ vikt_g: 530, produkter: regnjacka, sak: { vagd_g: 500 } }))).toBe(true)
  })

  it('ett klädesplagg visas utan M sist, med kön och storlek för sig', () => {
    const r = rad({ namn: 'Fjällräven Keb Eco-Shell Jacket M', storlek: 'L', produkter: regnjacka })
    expect(radnamn(r)).toBe('Fjällräven Keb Eco-Shell Jacket')
    expect(kladinfo(r)).toEqual(['Herr', 'L'])
    expect(kladinfo(rad({ namn: 'Kajka 85' }))).toEqual([])
  })

  it('den uppskattade vikten markerar basvikten eller det gemensamma, där raden räknas', () => {
    const v = mallvikter([rad({ vikt_g: 530, gemensam: true, produkter: regnjacka }), rad({ vikt_g: 300 })])
    expect([v.bas_ungefar, v.gemensamt_ungefar]).toEqual([false, true])
  })

  it('storleken följer med från förrådet till mallen', () => {
    const sak = { namn: 'Jacka', kategori: 'klader', underkategori: 'regnklader', antal: 1, vikt_g: 530, typ: 'ryggsack' as const, storlek: ' L ' }
    expect(mallraderFranForrad('m', [sak], [])[0].storlek).toBe('L')
    expect(mallraderFranForrad('m', [{ ...sak, storlek: null }], [])[0].storlek).toBeNull()
    // En rad som alla ska ha delas av alla och har ingen storlek.
    expect(mallraderFranForrad('m', [sak], [], 'alla')[0].storlek).toBeNull()
  })
})

describe('mallSomGruppensLista', () => {
  let n = 0
  const lista = (rader: Packmallrad[]) => {
    n = 0
    return mallSomGruppensLista(rader, 't1', 'jag', () => `id${++n}`)
  }

  it('det man bar själv blir en rad alla har var sin av, med ens egen sak vald', () => {
    const r = lista([rad({ id: 'a', namn: 'Marmot Helium', kategori: 'sova', underkategori: 'sovsack', vikt_g: 960, produkt_id: 'p1', sak_id: 's1', storlek: 'L' })])
    expect(r.rader).toEqual([expect.objectContaining({ id: 'id1', namn: 'Sovsäck', alla: true, bars_av: null, vikt_g: null, produkt_id: null, storlek: null, sortering: 1 })])
    expect(r.modeller).toEqual([{ packrad_id: 'id1', deltagare_id: 'jag', tur_id: 't1', packad: false, namn: 'Marmot Helium', vikt_g: 960, produkt_id: 'p1' }])
    expect(r.kopplingar).toEqual([{ packrad_id: 'id1', tur_id: 't1', sak_id: 's1' }])
    const kopierad = { vikt_g: 960, storlek: 'L' }
    expect(lista([rad({ id: 'a', sak_id: 's1', kopierad })]).kopplingar).toEqual([{ packrad_id: expect.any(String), tur_id: 't1', sak_id: 's1', kopierad }])
  })

  it('det gemensamma bär ingen och behåller sitt namn och sin vikt', () => {
    const r = lista([rad({ id: 'a', namn: 'Hilleberg Nallo 3', kategori: 'talt', underkategori: 'talt', vikt_g: 2600, gemensam: true })])
    expect(r.rader[0]).toMatchObject({ namn: 'Hilleberg Nallo 3', gemensam: true, alla: false, bars_av: null, vikt_g: 2600 })
    expect(r.modeller).toEqual([])
  })

  it('en rad som redan var för alla behåller namnet och min modell', () => {
    const r = lista([rad({ id: 'a', namn: 'Regnjacka', alla: true, vikt_g: null, egen_namn: 'Keb Eco-Shell', egen_vikt_g: 530, egen_produkt_id: 'p2' })])
    expect(r.rader[0]).toMatchObject({ namn: 'Regnjacka', alla: true })
    expect(r.modeller[0]).toMatchObject({ namn: 'Keb Eco-Shell', vikt_g: 530, produkt_id: 'p2' })
  })

  it('två saker av samma sort heter som de heter, och ordningen följer mallen', () => {
    const r = lista([
      rad({ id: 'b', namn: 'Regnbyxor', kategori: 'klader', underkategori: 'regnklader', sortering: 2 }),
      rad({ id: 'a', namn: 'Regnjacka', kategori: 'klader', underkategori: 'regnklader', sortering: 1 }),
    ])
    expect(r.rader.map((x) => [x.namn, x.sortering])).toEqual([['Regnjacka', 1], ['Regnbyxor', 2]])
  })
})
