import { describe, expect, it } from 'vitest'
import { rutaMedEgnaStugor } from '@/moduler/turer/logik/egnastugor'
import type { Etappdag } from '@/moduler/turer/logik/etapper'
import { kedja, tolkaEtappnamn } from '@/moduler/turer/logik/etappimport'
import type { Ledpost } from '@/moduler/turer/logik/kartlager'
import { arEtappfil, dagarForLeden, etapplista, natterUrEtapper, somDagar, vanligSovval, type Etappfil } from '@/moduler/turer/logik/ledetapper'
import { etapprader, helaLeden, ledlinjerForDagar, plandagar, skapaLedplan, type Ledplan } from '@/moduler/turer/logik/ledplan'
import { ledvag, rutfil } from '@/moduler/turer/logik/ledvag'

const filer = import.meta.glob<string>(['/public/osm/etapper.json', '/public/osm/leder.json', '/public/osm/slingor.json', '/public/osm/namn/andar.json', '/public/osm/rutor/*.json', '/public/osm/slingor/*.json'], { query: '?raw', import: 'default', eager: true })
const las = (fil: string) => JSON.parse(filer[`/public/osm/${fil}`])
const fil: Etappfil = las('etapper.json')
const leder = new Map<string, Ledpost>([...las('leder.json').leder, ...las('slingor.json').leder].map((l: Ledpost) => [l.namn, l]))
const { andar } = las('namn/andar.json') as { andar: Record<string, [string, number, number][]> }

function plan(led: string): Ledplan | null {
  const l = leder.get(led)!
  const vag = ledvag(l.rutor.map((ruta) => ({ ruta, fil: rutaMedEgnaStugor(ruta, las(rutfil(ruta))) })), led)
  return vag && skapaLedplan(led, vag, (l.andar ?? andar[led] ?? []).map(([namn, lng, lat]) => ({ namn, punkt: [lng, lat] })))
}

describe('filen med etapper', () => {
  it('har rätt form, och varje led finns på kartan', () => {
    expect(arEtappfil(fil)).toBe(true)
    expect(Object.keys(fil.leder).length).toBeGreaterThanOrEqual(40)
    for (const led of [...Object.keys(fil.leder), ...Object.keys(fil.finns)]) expect(leder.has(led), led).toBe(true)
  })

  it('stämmer med kartan: samma längd, och etapperna ligger efter varandra', () => {
    for (const [led, { etapper, langd }] of Object.entries(fil.leder)) {
      for (const [fran, till, km] of etapper) {
        expect(km, `${led}: ${fran} till ${till}`).toBeGreaterThanOrEqual(0)
        if (fran) expect(fran, led).not.toBe(till)
      }
      if (langd === undefined) continue
      expect(Math.abs(plan(led)!.slut - langd), `${led} har ändrats på kartan, kör npm run etapper`).toBeLessThan(0.2)
      for (const e of etapper) expect(e[3] !== null && e[4] !== null, led).toBe(true)
    }
  })
})

describe('etapplista', () => {
  it('delar upp Vildmarksleden med stoppen på vägen, som ett eget förslag', () => {
    const p = plan('Vildmarksleden')!
    const lista = etapplista('Vildmarksleden', p, fil, ['Skatås', 'Hindås'])!
    expect(lista.sort).toBe('forslag')
    expect(lista.rader).toHaveLength(3)
    expect(lista.linjer).toHaveLength(3)
    expect(lista.rader[0].namn).toMatch(/^Skatås till /)
    expect(lista.rader[2].namn).toMatch(/ till Hindås$/)
    // Varje sovplats längs leden står på exakt en rad.
    const ids = lista.rader.flatMap((r) => r.stopp.map((s) => s.id))
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.length).toBe(p.stallen.filter((s) => s.sort !== 'ande').length)
  })

  it('visar ledens egna etapper, åt det håll de går', () => {
    const lista = etapplista('Bohusleden', plan('Bohusleden'), fil)!
    expect(lista.sort).toBe('ledens')
    expect(lista.rader).toHaveLength(27)
    expect(lista.rader[2]).toMatchObject({ nr: '3', namn: 'Skatås till Kåsjön', km: 10 })
    expect(lista.start).toBe('Älvsåker')
    const [a, b] = lista.linjer
    expect(a.linje.at(-1)![1]).toBeCloseTo(b.linje[0][1], 1)
  })

  it('visar etapperna utan plats på vägen för en led med flera vägar', () => {
    const lista = etapplista('Hallandsleden', null, fil)!
    expect(lista.rader.length).toBeGreaterThan(20)
    expect(lista.linjer).toEqual([])
  })

  it('använder ett eget förslag när kartan har ändrats eller etapperna inte gick att hämta', () => {
    const p = plan('Gotaleden')!
    const gammal = { ...fil, leder: { Gotaleden: { ...fil.leder.Gotaleden, langd: 10 } } }
    expect(etapplista('Gotaleden', p, gammal)!.linjer).toEqual([])
    expect(etapplista('Gotaleden', p, null)!.sort).toBe('forslag')
  })

  it('säger till när leden har etapper som vi inte har', () => {
    expect(etapplista('Sörmlandsleden', null, fil)!.finns?.antal).toBe(62)
  })
})

describe('planera efter ledens etapper', () => {
  it('ger en dag per etapp, och kartan hittar dagarna igen efter sparningen', () => {
    for (const led of ['Bohusleden', 'Bergslagsleden', 'Gotaleden']) {
      const p = plan(led)!
      const stracka = helaLeden(p)
      const natter = natterUrEtapper(p, stracka, fil.leder[led])!
      const dagar = plandagar(p, stracka, natter)
      expect(dagar).toHaveLength(fil.leder[led].etapper.length)
      expect(dagar.every((d) => d.km > 0)).toBe(true)
      const rader = etapprader(p, dagar, [])
      const linjer = ledlinjerForDagar(p, rader.map((e) => ({ dag: e.dag, etapp: { ...e, id: '', tur_id: '' }, efterTuren: false }) as unknown as Etappdag))
      expect(linjer).toHaveLength(dagar.length)
      for (const [i, l] of linjer.entries()) expect(Math.abs(l.lage!.till - l.lage!.fran), `${led} dag ${i + 1}`).toBeCloseTo(dagar[i].km, -1)
    }
  })

  it('följer inte etapperna på en del av leden', () => {
    const p = plan('Bohusleden')!
    const hela = helaLeden(p)
    expect(natterUrEtapper(p, { start: hela.start, slut: p.stallen[3] }, fil.leder.Bohusleden)).toBeNull()
    expect(natterUrEtapper(p, hela, null)).toBeNull()
  })

  it('föreslår stugor bara på leder som har några', () => {
    expect(vanligSovval(plan('Vildmarksleden')!)).toBe('blandat')
    expect(vanligSovval(plan('Kungsleden')!)).toBe('stuga')
  })
})

describe('etappernas namn i kartdatan', () => {
  it('tolkar nummer och orter', () => {
    expect(tolkaEtappnamn('Bohusleden', 'Bohusleden - Etapp 3 Skatås - Kåsjön')).toEqual({ nr: 3, fran: 'Skatås', till: 'Kåsjön' })
    expect(tolkaEtappnamn('Skåneleden 1: Kust till kust', 'Skåneleden 1, Etapp 10: Vittsjö-Hårsjö')).toEqual({ nr: 10, fran: 'Vittsjö', till: 'Hårsjö' })
    expect(tolkaEtappnamn('Gotaleden', 'Götaleden, Göteborg - Skatås')).toEqual({ nr: null, fran: 'Göteborg', till: 'Skatås' })
    expect(tolkaEtappnamn('Huddingeleden', 'Huddingeleden (4)')).toEqual({ nr: 4, fran: null, till: null })
  })

  it('lägger sträckor utan nummer efter varandra', () => {
    const s = (fran: string, till: string) => ({ fran, till })
    expect(kedja([s('C', 'B'), s('C', 'D'), s('A', 'B')])).toEqual([s('A', 'B'), s('B', 'C'), s('C', 'D')].map((x) => x))
  })
})

describe('somDagar', () => {
  it('gör etapperna till dagar som 3D kan visa, med läget på leden för höjdkurvan', () => {
    const { dagar, linjer } = somDagar(etapplista('Jämtlandstriangeln', plan('Jämtlandstriangeln'), fil)!, 'Jämtlandstriangeln')
    expect(linjer.length).toBe(dagar.length)
    for (const [i, l] of linjer.entries()) {
      expect(l.dag).toBe(dagar[i])
      expect(Math.abs(Math.abs(l.lage!.till - l.lage!.fran) - l.lage!.km.at(-1)!)).toBeLessThan(0.3)
      if (i) expect(dagar[i].etapp!.fran).toBe(dagar[i - 1].etapp!.till)
    }
  })
})

describe('dagarForLeden', () => {
  it('ger varje led på kartan minst en dag med en linje och en längd', () => {
    for (const led of leder.keys()) {
      const p = plan(led)
      if (!p) continue
      
      const { dagar, linjer } = dagarForLeden(p, etapplista(led, p, fil), null)
      expect(linjer.length, led).toBe(dagar.length)
      for (const l of linjer) expect(l.linje.length, led).toBeGreaterThan(1)
      expect(dagar.reduce((s, d) => s + Number(d.etapp!.km), 0), led).toBeGreaterThan(0)
    }
  }, 30_000)

  it('gör en kort runda till en dag som börjar och slutar på samma ställe', () => {
    const led = [...leder.keys()].find((l) => plan(l)?.varv)!
    const { dagar, forslag } = dagarForLeden(plan(led)!, null, null, ['Parkeringen'])
    expect(forslag).toBe(true)
    expect(dagar).toHaveLength(1)
    expect([dagar[0].etapp!.fran, dagar[0].etapp!.till]).toEqual(['Parkeringen', 'Parkeringen'])
  })
})
