import { describe, expect, it } from 'vitest'
import {
  FORVALDA_VAL,
  adressFranVal,
  forradsadress,
  antalPerKategori,
  antalPerUnderkategori,
  doljsAvFiltret,
  filtrera,
  harFilter,
  utanFilter,
  kategorierIForradet,
  kategorivalIForradet,
  matcharSok,
  sortera,
  underkategorivalIForradet,
  valFranAdress,
  valjKategori, menyval, medSok, fininval, antalIBilden, valjZon, lasOppna, sparaOppna } from './forradslista'
import type { Forradssak } from '@/lib/typer'

function sak(delar: Partial<Forradssak>): Forradssak {
  return { id: delar.namn ?? 'x', produkt_id: null, namn: 'Sak', kategori: 'ovrigt', underkategori: null, antal: 1, vikt_g: null, typ: 'ryggsack', notering: null, ...delar }
}

const produkt = (marke: string, version: string | null) => ({
  id: 'p',
  marke,
  modell: 'M',
  packvikt_g: 1,
  kontrollerad: null,
  granskad: null,
  kalla_typ: 'tillverkare' as const,
  version,
  underkategori: 'talt',
  minvikt_g: null,
  kalla: 'https://exempel.se',
  egenskaper: {},
})

const akto = sak({ namn: 'Hilleberg Akto', kategori: 'talt', vikt_g: 1700, skapad: '2026-11-01T10:00:00Z', produkter: produkt('Hilleberg', 'Red Label') })
const sovsack = sak({ namn: 'Neutrino', kategori: 'sova', vikt_g: 870, skapad: '2026-11-03T10:00:00Z', notering: 'Vintersäcken', produkter: produkt('Rab', 'Regular') })
const flaskor = sak({ namn: 'Flaska', kategori: 'vatten', vikt_g: 150, antal: 3, skapad: '2026-11-02T10:00:00Z' })
const kniv = sak({ namn: 'Kniv', kategori: 'verktyg', vikt_g: null, skapad: '2026-11-04T10:00:00Z' })
const karta = sak({ namn: 'Karta', kategori: 'sakerhet', vikt_g: null })
const alla = [akto, sovsack, flaskor, kniv, karta]
const namn = (lista: Forradssak[]) => lista.map((s) => s.namn)

describe('matcharSok', () => {
  it('söker i namnet utan hänsyn till stora och små bokstäver', () => {
    expect(matcharSok(akto, 'akto')).toBe(true)
    expect(matcharSok(akto, 'AKT')).toBe(true)
    expect(matcharSok(akto, 'nallo')).toBe(false)
  })

  it('söker i märke, version och anteckning', () => {
    expect(matcharSok(sovsack, 'rab')).toBe(true)
    expect(matcharSok(sovsack, 'regular')).toBe(true)
    expect(matcharSok(sovsack, 'vinter')).toBe(true)
    expect(matcharSok(akto, 'red label')).toBe(true)
  })

  it('kräver att alla ord finns, var som helst', () => {
    expect(matcharSok(sovsack, 'rab vinter')).toBe(true)
    expect(matcharSok(sovsack, 'rab sommar')).toBe(false)
  })

  it('matchar allt när söktexten är tom', () => {
    expect(matcharSok(karta, '')).toBe(true)
    expect(matcharSok(karta, '   ')).toBe(true)
  })

  it('klarar en egen sak utan produkt och anteckning', () => {
    expect(matcharSok(kniv, 'kniv')).toBe(true)
    expect(matcharSok(kniv, 'mora')).toBe(false)
  })

  it('hittar saken på sorten när namnet bara är märke och modell', () => {
    const anjan = sak({ namn: 'Hilleberg Anjan 2', kategori: 'talt', underkategori: 'talt' })
    const tarp = sak({ namn: 'Hilleberg Tarp 5', kategori: 'talt', underkategori: 'tarp' })
    const exos = sak({ namn: 'Osprey Exos 48', kategori: 'packning', underkategori: 'ryggsack' })
    const pase = sak({ namn: 'Exped Fold', kategori: 'packning', underkategori: 'packpasar' })
    expect(matcharSok(exos, 'ryggsäck')).toBe(true)
    expect(matcharSok(pase, 'ryggsäck')).toBe(false)
    expect(matcharSok(anjan, 'tält')).toBe(true)
    expect(matcharSok(tarp, 'tält')).toBe(false)
    expect(matcharSok(anjan, 'tält hilleberg')).toBe(true)
    expect(matcharSok(anjan, 'tält fjällräven')).toBe(false)
  })

  it('hittar hela kategorin när ingen sort heter så', () => {
    expect(matcharSok(sak({ namn: 'Rab Neutrino', kategori: 'sova', underkategori: 'sovsack' }), 'sova')).toBe(true)
    expect(matcharSok(sak({ namn: 'Filt', kategori: 'sova' }), 'sova')).toBe(true)
    expect(matcharSok(kniv, 'sova')).toBe(false)
  })
})

describe('filtrera', () => {
  it('visar allt utan val', () => {
    expect(filtrera(alla, FORVALDA_VAL)).toEqual(alla)
  })

  it('visar bara en kategori', () => {
    expect(namn(filtrera(alla, { sok: '', kategori: 'sova' }))).toEqual(['Neutrino'])
    expect(filtrera(alla, { sok: '', kategori: 'kok' })).toEqual([])
  })

  it('kombinerar kategori och sökning', () => {
    expect(namn(filtrera(alla, { sok: 'rab', kategori: 'sova' }))).toEqual(['Neutrino'])
    expect(filtrera(alla, { sok: 'rab', kategori: 'talt' })).toEqual([])
  })

  it('räknar en sak med okänd kategori som Övrigt', () => {
    const gammal = sak({ namn: 'Gammal', kategori: 'finns-inte' })
    expect(namn(filtrera([gammal, akto], { sok: '', kategori: 'ovrigt' }))).toEqual(['Gammal'])
  })

  it('ändrar inte listan den får in', () => {
    const lista = [...alla]
    filtrera(lista, { sok: 'a', kategori: '' })
    expect(lista).toEqual(alla)
  })

  it('visar bara en underkategori, och saker utan underkategori bara när alla visas', () => {
    const quilt = sak({ namn: 'Quilt', kategori: 'sova', underkategori: 'quilt' })
    const liggunderlag = sak({ namn: 'Xlite', kategori: 'sova', underkategori: 'liggunderlag' })
    const utan = sak({ namn: 'Utan', kategori: 'sova' })
    const lista = [quilt, liggunderlag, utan, akto]
    expect(namn(filtrera(lista, { sok: '', kategori: 'sova', underkategori: 'quilt' }))).toEqual(['Quilt'])
    expect(namn(filtrera(lista, { sok: '', kategori: 'sova', underkategori: '' }))).toEqual(['Quilt', 'Xlite', 'Utan'])
    expect(namn(filtrera(lista, { sok: 'x', kategori: 'sova', underkategori: 'quilt' }))).toEqual([])
  })
})

describe('forradsadress', () => {
  it('pekar på Mitt förråd med kategori och underkategori', () => {
    expect(forradsadress('sova', 'sovsack')).toBe('/forrad?kategori=sova&under=sovsack')
  })

  it('tar bara med det som finns och hör ihop', () => {
    expect(forradsadress('sova', '')).toBe('/forrad?kategori=sova')
    expect(forradsadress('talt', 'sovsack')).toBe('/forrad?kategori=talt')
    expect(forradsadress('finns-inte', 'sovsack')).toBe('/forrad')
  })
})

describe('valjKategori', () => {
  it('sätter kategori och underkategori', () => {
    expect(valjKategori(FORVALDA_VAL, 'sova', 'quilt')).toEqual({ ...FORVALDA_VAL, kategori: 'sova', underkategori: 'quilt' })
  })

  it('sätter underkategorin till alla när kategorin byts', () => {
    const val = { ...FORVALDA_VAL, kategori: 'sova', underkategori: 'quilt' } as const
    expect(valjKategori(val, 'talt', '')).toEqual({ ...FORVALDA_VAL, kategori: 'talt', underkategori: '' })
  })

  it('byter en okänd kategori eller en underkategori från fel kategori mot alla', () => {
    expect(valjKategori(FORVALDA_VAL, 'finns-inte', 'quilt')).toEqual(FORVALDA_VAL)
    expect(valjKategori(FORVALDA_VAL, 'talt', 'quilt')).toEqual({ ...FORVALDA_VAL, kategori: 'talt' })
    expect(valjKategori(FORVALDA_VAL, '', 'quilt')).toEqual(FORVALDA_VAL)
  })

  it('behåller sök, sortering och vy', () => {
    const val = { ...FORVALDA_VAL, sok: 'rab', sortering: 'namn', vy: 'rutnat' } as const
    expect(valjKategori(val, 'sova', '')).toEqual({ ...val, kategori: 'sova' })
  })
})

describe('sortera', () => {
  it('tyngst först räknar antal gånger vikt, med saker utan vikt sist', () => {
    expect(namn(sortera(alla, 'tyngst'))).toEqual(['Hilleberg Akto', 'Neutrino', 'Flaska', 'Karta', 'Kniv'])
  })

  it('lättast först har också saker utan vikt sist', () => {
    expect(namn(sortera(alla, 'lattast'))).toEqual(['Flaska', 'Neutrino', 'Hilleberg Akto', 'Karta', 'Kniv'])
  })

  it('sorterar lika tunga saker på namn', () => {
    const a = sak({ namn: 'Bestick', vikt_g: 50 })
    const b = sak({ namn: 'Ask', vikt_g: 50 })
    expect(namn(sortera([a, b], 'tyngst'))).toEqual(['Ask', 'Bestick'])
    expect(namn(sortera([a, b], 'lattast'))).toEqual(['Ask', 'Bestick'])
  })

  it('namn sorterar på svenska, med å, ä och ö sist och siffror som tal', () => {
    const lista = [sak({ namn: 'Öl' }), sak({ namn: 'Tält 10' }), sak({ namn: 'Ask' }), sak({ namn: 'Tält 2' }), sak({ namn: 'Ärm' })]
    expect(namn(sortera(lista, 'namn'))).toEqual(['Ask', 'Tält 2', 'Tält 10', 'Ärm', 'Öl'])
  })

  it('ändrar inte listan den får in', () => {
    const lista = [...alla]
    sortera(lista, 'tyngst')
    expect(lista).toEqual(alla)
  })
})

describe('valen i adressen', () => {
  const las = (fraga: string) => valFranAdress(new URLSearchParams(fraga))

  it('ger förvalen för en adress utan val', () => {
    expect(las('')).toEqual(FORVALDA_VAL)
    expect(adressFranVal(FORVALDA_VAL)).toEqual({})
    expect(harFilter(FORVALDA_VAL)).toBe(false)
  })

  it('läser söktext, sortering, kategori och vy', () => {
    expect(las('q=akto&sortera=lattast&kategori=talt&vy=rutnat')).toEqual({ sok: 'akto', sortering: 'lattast', kategori: 'talt', underkategori: '', vy: 'rutnat' })
  })

  it('skriver bara det som skiljer sig från förvalen', () => {
    expect(adressFranVal({ sok: 'akto', sortering: 'tyngst', kategori: '', underkategori: '', vy: 'lista' })).toEqual({ q: 'akto' })
    expect(adressFranVal({ sok: '', sortering: 'namn', kategori: 'sova', underkategori: '', vy: 'rutnat' })).toEqual({ sortera: 'namn', kategori: 'sova', vy: 'rutnat' })
    expect(adressFranVal({ sok: '   ', sortering: 'tyngst', kategori: '', underkategori: '', vy: 'lista' })).toEqual({})
  })

  it('räknar bara sök, kategori och underkategori som filter', () => {
    expect(harFilter({ sok: 'akto', kategori: '' })).toBe(true)
    expect(harFilter({ sok: '', kategori: 'sova' })).toBe(true)
    expect(harFilter({ sok: '', kategori: 'sova', underkategori: 'quilt' })).toBe(true)
    expect(harFilter({ sok: '  ', kategori: '' })).toBe(false)
  })

  it('läser och skriver underkategorin som under, bara ihop med sin kategori', () => {
    expect(las('kategori=sova&under=quilt')).toEqual({ ...FORVALDA_VAL, kategori: 'sova', underkategori: 'quilt' })
    expect(adressFranVal({ ...FORVALDA_VAL, kategori: 'sova', underkategori: 'quilt' })).toEqual({ kategori: 'sova', under: 'quilt' })
    expect(las('kategori=talt&under=quilt')).toEqual({ ...FORVALDA_VAL, kategori: 'talt' })
    expect(las('under=quilt')).toEqual(FORVALDA_VAL)
  })

  it('går runt: det som skrivs till adressen läses tillbaka likadant', () => {
    const val = { sok: 'röd säck', sortering: 'namn', kategori: 'packning', underkategori: 'ryggsack', vy: 'rutnat' } as const
    expect(valFranAdress(new URLSearchParams(adressFranVal(val)))).toEqual(val)
  })

  it('byter okända värden mot förvalen', () => {
    expect(las('sortera=dyrast&kategori=Tält')).toEqual(FORVALDA_VAL)
    expect(las('sortera=toString')).toEqual(FORVALDA_VAL)
    expect(las('vy=tabell')).toEqual(FORVALDA_VAL)
  })

  it('kortar en orimligt lång söktext', () => {
    expect(las(`q=${'a'.repeat(500)}`).sok).toHaveLength(80)
  })
})

describe('antalPerKategori', () => {
  it('räknar rader per huvudkategori', () => {
    expect(antalPerKategori(alla)).toEqual({ talt: 1, sova: 1, vatten: 1, sakerhet: 1, verktyg: 1 })
    expect(antalPerKategori([])).toEqual({})
  })
})

describe('kategorierIForradet', () => {
  it('ger kategorierna som har saker, i visningsordning', () => {
    expect(kategorierIForradet(alla).map((k) => k.nyckel)).toEqual(['talt', 'sova', 'vatten', 'sakerhet', 'verktyg'])
    expect(kategorierIForradet(alla)[0].etikett).toBe('Tält och vindskydd')
  })

  it('ger en tom lista för ett tomt förråd', () => {
    expect(kategorierIForradet([])).toEqual([])
  })
})

describe('alternativen i kategorifiltret', () => {
  const quilt = sak({ namn: 'Quilt', kategori: 'sova', underkategori: 'quilt' })
  const sovsack2 = sak({ namn: 'Säck', kategori: 'sova', underkategori: 'sovsack' })
  const sovsack3 = sak({ namn: 'Säck 2', kategori: 'sova', underkategori: 'sovsack' })
  const utan = sak({ namn: 'Utan', kategori: 'sova' })
  const fel = sak({ namn: 'Fel', kategori: 'sova', underkategori: 'talt' })
  const forrad = [quilt, sovsack2, sovsack3, utan, fel, akto]

  it('kategorierna med antal, i visningsordning', () => {
    expect(kategorivalIForradet(forrad, '')).toEqual([
      { nyckel: 'talt', etikett: 'Tält och vindskydd', antal: 1 },
      { nyckel: 'sova', etikett: 'Sova', antal: 5 },
    ])
  })

  it('räknar underkategorierna i en kategori, utan saker som saknar eller har fel underkategori', () => {
    expect(antalPerUnderkategori(forrad, 'sova')).toEqual({ sovsack: 2, quilt: 1 })
    expect(antalPerUnderkategori(forrad, '')).toEqual({})
  })

  it('underkategorierna med antal, i samma ordning som i KATEGORIER', () => {
    expect(underkategorivalIForradet(forrad, 'sova', '')).toEqual([
      { nyckel: 'sovsack', etikett: 'Sovsäck', antal: 2 },
      { nyckel: 'quilt', etikett: 'Quilt', antal: 1 },
    ])
    expect(underkategorivalIForradet(forrad, '', '')).toEqual([])
  })

  it('tar med den valda kategorin och underkategorin med 0 när de saknar saker', () => {
    // Till exempel efter att den sista saken tagits bort, eller via en gammal länk.
    expect(kategorivalIForradet(forrad, 'kok')).toEqual([
      { nyckel: 'talt', etikett: 'Tält och vindskydd', antal: 1 },
      { nyckel: 'sova', etikett: 'Sova', antal: 5 },
      { nyckel: 'kok', etikett: 'Kök', antal: 0 },
    ])
    expect(kategorivalIForradet([], 'sova')).toEqual([{ nyckel: 'sova', etikett: 'Sova', antal: 0 }])
    expect(underkategorivalIForradet(forrad, 'sova', 'liggunderlag')).toEqual([
      { nyckel: 'sovsack', etikett: 'Sovsäck', antal: 2 },
      { nyckel: 'quilt', etikett: 'Quilt', antal: 1 },
      { nyckel: 'liggunderlag', etikett: 'Liggunderlag', antal: 0 },
    ])
    expect(underkategorivalIForradet([], 'kok', 'brannare')).toEqual([{ nyckel: 'brannare', etikett: 'Brännare', antal: 0 }])
  })
})

describe('doljsAvFiltret', () => {
  const talt = sak({ id: 't', namn: 'Tält', kategori: 'talt' })
  const sovsack = sak({ id: 's', namn: 'Sovsäck', kategori: 'sova' })

  it('är sant när saken finns i förrådet men inte syns med filtret', () => {
    const alla = [talt, sovsack]
    expect(doljsAvFiltret('t', alla, filtrera(alla, { ...FORVALDA_VAL, kategori: 'sova' }))).toBe(true)
    expect(doljsAvFiltret('s', alla, filtrera(alla, { ...FORVALDA_VAL, kategori: 'sova' }))).toBe(false)
  })

  it('är falskt medan listan ännu inte har hämtats om, så att rutan inte blinkar till', () => {
    expect(doljsAvFiltret('ny', [talt], [])).toBe(false)
  })
})

describe('utanFilter', () => {
  it('tar bort sök, kategori och underkategori men behåller sortering och vy', () => {
    const val = { sok: 'akto', sortering: 'lattast' as const, kategori: 'sova' as const, underkategori: 'sovsack', vy: 'rutnat' as const }
    expect(utanFilter(val)).toEqual({ ...FORVALDA_VAL, sortering: 'lattast', vy: 'rutnat' })
    expect(harFilter(utanFilter(val))).toBe(false)
  })
})

describe('Granska vikter', () => {
  const p = { ...produkt('Hilleberg', null), packvikt_g: 1700 }
  const saker = [
    sak({ namn: 'utan', vikt_g: null }),
    sak({ namn: 'katalog', produkt_id: 'p', vikt_g: 1700, produkter: p }),
    sak({ namn: 'granskad', produkt_id: 'p', vikt_g: 1700, produkter: { ...p, granskad: '2026-11-01' } }),
    sak({ namn: 'egen', vikt_g: 300 }),
  ]

  it('visar bara saker vars vikt saknas eller är uppskattad', () => {
    expect(filtrera(saker, { ...FORVALDA_VAL, granska: true }).map((s) => s.namn)).toEqual(['utan', 'katalog'])
  })

  it('sparas i adressen och räknas som ett filter som Visa hela förrådet tar bort', () => {
    const val = { ...FORVALDA_VAL, granska: true }
    expect(adressFranVal(val)).toEqual({ granska: '1' })
    expect(valFranAdress(new URLSearchParams('granska=1'))).toEqual(val)
    expect(harFilter(val)).toBe(true)
    expect(utanFilter(val)).toEqual(FORVALDA_VAL)
  })
})

const jacka = sak({ namn: 'Skaljacka', kategori: 'klader', underkategori: 'regnklader' })
const regnbyxor = sak({ namn: 'Regnbyxor', kategori: 'klader', underkategori: 'regnklader' })
const ull = sak({ namn: 'Ulltröja', kategori: 'klader', underkategori: 'understall' })
const kangor = sak({ namn: 'Kängor', kategori: 'skor', underkategori: 'kangor' })
const strumpor = sak({ namn: 'Strumpor', kategori: 'klader', underkategori: 'strumpor' })
const kajka = sak({ namn: 'Kajka 65', kategori: 'packning', underkategori: 'ryggsack' })
const garderob = [jacka, regnbyxor, ull, kangor, strumpor, kajka, akto]

describe('menyval', () => {
  const rader = (...a: Parameters<typeof menyval>) => menyval(...a).utrustning.map((k) => [k.kort, k.antal, k.saknas])

  it('har Ryggsäckar först och sedan kategorierna i listans ordning med antal, och det som saknas som tomt', () => {
    expect(rader([flaskor, akto], FORVALDA_VAL, ['kok', 'talt'])).toEqual([
      ['Ryggsäckar', 0, true],
      ['Tält', 1, false],
      ['Kök', 0, true],
      ['Vatten', 1, false],
    ])
  })

  it('räknar sökningens träffar i alla kategorier, också när en är vald', () => {
    expect(rader([flaskor, akto], { ...FORVALDA_VAL, sok: akto.namn, kategori: 'vatten' })).toEqual([
      ['Ryggsäckar', 0, true],
      ['Tält', 1, false],
      ['Vatten', 0, false],
    ])
  })

  it('behåller den valda kategorin när den är tom', () => {
    expect(rader([akto], { ...FORVALDA_VAL, kategori: 'hygien' }, ['kok']).map(([kort]) => kort)).toEqual(['Ryggsäckar', 'Tält', 'Kök', 'Hygien'])
  })

  it('har kroppens zoner uppifrån och ner, och Övriga kläder bara när det behövs', () => {
    const namn = (saker: Forradssak[]) => menyval(saker, FORVALDA_VAL).klader.map((k) => k.etikett)
    expect(namn(garderob)).toEqual(['Huvud', 'Överkropp', 'Händer', 'Ben', 'Fötter'])
    expect(namn([sak({ namn: 'Halsduk', kategori: 'klader' })])).toContain('Övriga kläder')
  })

  it('har samma antal som bilden', () => {
    const meny = menyval(garderob, FORVALDA_VAL)
    for (const scen of ['klader', 'utrustning'] as const) {
      const bild = antalIBilden(garderob, scen)
      for (const k of meny[scen]) if (k.nyckel in bild) expect(k.antal).toBe(bild[k.nyckel])
    }
  })
})

describe('zoner i valen', () => {
  const overkropp = valjZon(FORVALDA_VAL, 'overkropp')

  it('visar zonens saker, och en sort av dem', () => {
    expect(namn(filtrera(garderob, overkropp))).toEqual(['Skaljacka', 'Ulltröja'])
    expect(namn(filtrera(garderob, valjZon(overkropp, 'overkropp', 'regnklader')))).toEqual(['Skaljacka'])
    expect(namn(filtrera(garderob, valjZon(FORVALDA_VAL, 'fotter')))).toEqual(['Kängor', 'Strumpor'])
  })

  it('sparas i adressen, och en sort som inte hör till zonen blir alla', () => {
    const val = valjZon(FORVALDA_VAL, 'overkropp', 'regnklader')
    expect(adressFranVal(val)).toEqual({ zon: 'overkropp', under: 'regnklader' })
    expect(valFranAdress(new URLSearchParams(adressFranVal(val)))).toEqual(val)
    expect(valFranAdress(new URLSearchParams('zon=overkropp&under=kangor')).underkategori).toBe('')
    expect(valFranAdress(new URLSearchParams('zon=finns-inte'))).toEqual(FORVALDA_VAL)
  })

  it('försvinner när man väljer en kategori eller hela förrådet', () => {
    expect(valjKategori(overkropp, 'kok', '').zon).toBeUndefined()
    expect(utanFilter(overkropp)).toEqual(FORVALDA_VAL)
  })

  it('går att förfina med sorterna som finns, men inte när det bara finns en', () => {
    expect(fininval(garderob, overkropp).map((v) => [v.etikett, v.antal])).toEqual([
      ['Underställ', 1],
      ['Skaljackor', 1],
    ])
    expect(fininval(garderob, valjZon(FORVALDA_VAL, 'ryggsackar'))).toEqual([])
    expect(fininval(garderob, FORVALDA_VAL)).toEqual([])
  })

  it('en ny sökning gäller hela förrådet, men en kategori som väljs under sökningen är kvar', () => {
    expect(namn(filtrera(garderob, medSok(overkropp, 'kajka')))).toEqual(['Kajka 65'])
    expect(medSok({ ...overkropp, sok: 'ul' }, 'ull').zon).toBe('overkropp')
  })
})

describe('öppna kategorier', () => {
  it('är inga från start, och valet sparas på enheten', () => {
    let sparat: string | null = null
    const l = { getItem: () => sparat, setItem: (_: string, v: string) => void (sparat = v) }
    expect(lasOppna(() => l).size).toBe(0)
    sparaOppna(() => l, new Set(['kok', 'sova']))
    expect([...lasOppna(() => l)]).toEqual(['kok', 'sova'])
    sparat = 'trasigt'
    expect(lasOppna(() => l).size).toBe(0)
  })

  it('fungerar också när lagringen är spärrad', () => {
    const sparrad = () => {
      throw new Error('blockerad')
    }
    expect(lasOppna(sparrad).size).toBe(0)
    expect(() => sparaOppna(sparrad, new Set(['kok']))).not.toThrow()
  })
})
