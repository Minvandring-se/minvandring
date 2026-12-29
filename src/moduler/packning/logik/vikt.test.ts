import { describe, expect, it } from 'vitest'
import { inteMed, barRaden, basPerKategori, packvikter, radvikt, startvikter, type Deltagare, type Packrad, viktMedLuckor, tyngst } from './vikt'

const oscar: Deltagare = { id: 'o', typ: 'person', matandel: null }
const andreas: Deltagare = { id: 'a', typ: 'person', matandel: null }
const pichi: Deltagare = { id: 'p', typ: 'person', matandel: null }
const bamse: Deltagare = { id: 'b', typ: 'hund', matandel: null, hundmatPerDagG: 300 }

const rad = (r: Partial<Packrad>): Packrad => ({
  antal: 1, viktG: null, typ: 'ryggsack', med: true, barsAv: null, alla: false, ...r,
})

describe('radvikt', () => {
  it('är antal gånger vikt', () => {
    expect(radvikt(rad({ viktG: 53, antal: 3 }))).toBe(159)
  })

  it('är 0 när vikten saknas eller saken inte ska med', () => {
    expect(radvikt(rad({ viktG: null, antal: 2 }))).toBe(0)
    expect(radvikt(rad({ viktG: 500, med: false }))).toBe(0)
  })

  it('räknar ett antal som inte är ett tal som 1', () => {
    expect(radvikt(rad({ viktG: 200, antal: Number.NaN }))).toBe(200)
  })
})

describe('barRaden', () => {
  it('alla-saker bärs av varje person men inte av hunden', () => {
    const sovsack = rad({ alla: true })
    expect(barRaden(sovsack, oscar)).toBe(true)
    expect(barRaden(sovsack, bamse)).toBe(false)
  })

  it('en sak med bärare bärs bara av den, även av en hund', () => {
    expect(barRaden(rad({ barsAv: 'o' }), oscar)).toBe(true)
    expect(barRaden(rad({ barsAv: 'o' }), andreas)).toBe(false)
    expect(barRaden(rad({ barsAv: 'b' }), bamse)).toBe(true)
  })

  it('alla går före bärare, och ingen bär det som saknar bärare eller inte ska med', () => {
    expect(barRaden(rad({ alla: true, barsAv: 'o' }), andreas)).toBe(true)
    expect(barRaden(rad({}), oscar)).toBe(false)
    expect(barRaden(rad({ barsAv: 'o', med: false }), oscar)).toBe(false)
  })
})

describe('packvikter', () => {
  it('räknar alla-saker per person men inte för hunden', () => {
    const v = packvikter([rad({ viktG: 1200, alla: true })], [oscar, andreas, bamse])
    expect(v.get('o')!.bas).toBe(1200)
    expect(v.get('a')!.bas).toBe(1200)
    expect(v.get('b')!.bas).toBe(0)
  })

  it('räknar bara den som bär saken och multiplicerar med antal', () => {
    const v = packvikter([rad({ viktG: 53, antal: 3, barsAv: 'o' })], [oscar, andreas])
    expect(v.get('o')!.bas).toBe(159)
    expect(v.get('a')!.bas).toBe(0)
  })

  it('räknar inte saker som inte ska med', () => {
    const v = packvikter([rad({ viktG: 500, barsAv: 'o', med: false })], [oscar])
    expect(v.get('o')!.bas).toBe(0)
  })

  it('räknar rader utan vikt i ryggsäcken, men inte 0 g, kroppen eller det som inte ska med', () => {
    const v = packvikter(
      [
        rad({ viktG: null, barsAv: 'o' }),
        rad({ viktG: null, barsAv: 'o', typ: 'forbrukas' }),
        rad({ viktG: 0, barsAv: 'o' }),
        rad({ viktG: null, barsAv: 'o', typ: 'kropp' }),
        rad({ viktG: null, barsAv: 'o', med: false }),
      ],
      [oscar],
    )
    expect(v.get('o')!.saknas).toBe(2)
  })

  it('räknar ens egen modell på en rad som alla ska ha', () => {
    const rader = [rad({ alla: true, viktG: null, egenVikt: new Map([['o', 900]]) })]
    expect(packvikter(rader, [oscar, andreas]).get('o')!.saknas).toBe(0)
    expect(packvikter(rader, [oscar, andreas]).get('a')!.saknas).toBe(1)
  })

  it('delar upp på ryggsäck, förbrukning och kropp', () => {
    const v = packvikter(
      [rad({ viktG: 100, barsAv: 'o' }), rad({ viktG: 50, barsAv: 'o', typ: 'forbrukas' }), rad({ viktG: 30, barsAv: 'o', typ: 'kropp' })],
      [oscar],
    )
    expect(v.get('o')).toEqual({ bas: 100, forbrukas: 50, kropp: 30, saknas: 0 })
  })
})

describe('egen modell på rader som alla ska ha', () => {
  const sovsack = rad({ alla: true, viktG: 1000, egenVikt: new Map([['o', 780], ['a', null]]) })

  it('räknar var och ens egen vikt och annars radens', () => {
    expect(radvikt(sovsack, 'o')).toBe(780)
    expect(radvikt(sovsack, 'a')).toBe(1000)
    expect(radvikt(sovsack, 'p')).toBe(1000)
    expect(radvikt(sovsack)).toBe(1000)
  })

  it('bryr sig inte om egen vikt på en rad som en person bär', () => {
    expect(radvikt(rad({ barsAv: 'o', viktG: 500, egenVikt: new Map([['o', 1]]) }), 'o')).toBe(500)
  })

  it('går in i packvikterna per person', () => {
    const v = packvikter([sovsack], [oscar, andreas, bamse])
    expect(v.get('o')!.bas).toBe(780)
    expect(v.get('a')!.bas).toBe(1000)
    expect(v.get('b')!.bas).toBe(0)
  })
})

describe('startvikter', () => {
  it('är basvikt, förbrukning och mat, utan det man har på sig', () => {
    const rader = [
      rad({ barsAv: 'o', viktG: 1800 }),
      rad({ barsAv: 'o', viktG: 390, typ: 'forbrukas' }),
      rad({ alla: true, viktG: 400, typ: 'kropp' }),
    ]
    const v = startvikter(rader, [oscar, andreas], new Map([['o', { gram: 2500, andel: 0, saknas: 0 }], ['a', { gram: 2500, andel: 400, saknas: 1 }]]))
    expect(v.get('o')).toEqual({ bas: 1800, forbrukas: 390, kropp: 400, saknas: 0, mat: 2500, matAndel: 0, matSaknas: 0, start: 4690 })
    expect(v.get('a')).toEqual({ bas: 0, forbrukas: 0, kropp: 400, saknas: 1, mat: 2500, matAndel: 400, matSaknas: 1, start: 2500 })
  })

  it('räknar 0 g mat för den som inte finns i matvikterna', () => {
    expect(startvikter([], [pichi], new Map()).get('p')!.start).toBe(0)
  })
})


describe('basPerKategori', () => {
  const rader = [
    rad({ kategori: 'talt', viktG: 1400, barsAv: 'a' }),
    rad({ kategori: 'kok', viktG: 300, barsAv: 'a' }),
    rad({ kategori: 'kok', viktG: 2, antal: 150, barsAv: 'a' }),
    rad({ kategori: 'sov', viktG: 900, alla: true, egenVikt: new Map([['o', 1200]]) }),
    rad({ kategori: 'klader', viktG: 500, typ: 'kropp', barsAv: 'a' }),
    rad({ kategori: 'kok', viktG: 450, typ: 'forbrukas', barsAv: 'a' }),
    rad({ kategori: 'talt', viktG: 800, barsAv: 'a', med: false }),
    rad({ viktG: 100, barsAv: 'a' }),
    rad({ kategori: 'sakerhet', viktG: null, barsAv: 'a' }),
  ]

  it('summerar basvikten per kategori, tyngst först', () => {
    expect(basPerKategori(rader, andreas)).toEqual([
      { kategori: 'talt', vikt: 1400 },
      { kategori: 'sov', vikt: 900 },
      { kategori: 'kok', vikt: 600 },
      { kategori: 'ovrigt', vikt: 100 },
    ])
  })

  it('räknar var och ens egen modell och bara det deltagaren bär', () => {
    expect(basPerKategori(rader, oscar)).toEqual([{ kategori: 'sov', vikt: 1200 }])
    expect(basPerKategori(rader, bamse)).toEqual([])
  })
})

describe('det tyngsta i ryggsäcken', () => {
  const rader = [
    rad({ viktG: 100, antal: 4, barsAv: 'a' }),
    rad({ viktG: 900, alla: true, egenVikt: new Map([['o', 1200]]) }),
    rad({ viktG: 2000, typ: 'kropp', barsAv: 'a' }),
    rad({ viktG: 450, typ: 'forbrukas', barsAv: 'a' }),
    rad({ viktG: null, barsAv: 'a' }),
    rad({ viktG: 3000, barsAv: 'o' }),
    rad({ viktG: 5000, barsAv: 'a', med: false }),
  ]

  it('räknar vikt gånger antal och tar inte med det man har på sig, det som inte ska med eller andras saker', () => {
    expect(tyngst(rader, andreas, 5)).toEqual([
      { plats: 1, vikt: 900 },
      { plats: 3, vikt: 450 },
      { plats: 0, vikt: 400 },
    ])
  })

  it('räknar var och ens egen modell och tar bara med så många man ber om', () => {
    expect(tyngst(rader, oscar, 5)).toEqual([
      { plats: 5, vikt: 3000 },
      { plats: 1, vikt: 1200 },
    ])
    expect(tyngst(rader, andreas, 1)).toEqual([{ plats: 1, vikt: 900 }])
  })
})

describe('viktMedLuckor', () => {
  const g = (n: number) => `${n} g`
  it('skriver minst och hur många vikter som saknas', () => {
    expect(viktMedLuckor(950, 0, g)).toBe('950 g')
    expect(viktMedLuckor(950, 1, g)).toBe('minst 950 g · 1 vikt saknas')
    expect(viktMedLuckor(2600, 3, g)).toBe('minst 2600 g · 3 vikter saknas')
  })
})

describe('inteMed', () => {
  it('säger vad som inte räknas, och bara det som gäller', () => {
    expect(inteMed(false, [])).toBe('Inte med: vatten.')
    expect(inteMed(true, [])).toBe('Inte med: vatten och matens förpackning.')
    expect(inteMed(true, [{ antal: 2, vikt_g: 2500 }])).toBe('Inte med: vatten, matens förpackning och 5 kg utrustning som ingen bär.')
  })

  it('räknar aldrig en saknad vikt som noll', () => {
    expect(inteMed(false, [{ antal: 1, vikt_g: 2000 }, { antal: 1, vikt_g: null }])).toBe('Inte med: vatten och minst 2 kg utrustning som ingen bär.')
    expect(inteMed(false, [{ antal: 1, vikt_g: null }])).toBe('Inte med: vatten och utrustning som ingen bär.')
  })
})
