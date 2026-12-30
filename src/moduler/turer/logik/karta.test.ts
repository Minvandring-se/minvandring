import { describe, expect, it } from 'vitest'
import { arINorge, avrundaPunkt, dagklass, dagslinjer, foljandeLinjer, kmMedLinje, platsfraga, ritfokus, startutkast, avstandKm, forvaldKalla, kartkallor, kmForLinje, linjeKm, omrade, tolkaLinje, type Punkt } from './karta'

const ABISKO: Punkt = [18.7936, 68.3584]
const ABISKOJAURE: Punkt = [18.5933, 68.2895]
const NARVIK: Punkt = [17.4272, 68.4385]

describe('avstånd och längd', () => {
  it('räknar avståndet längs jordytan', () => {
    // En breddgrad är ungefär 111,2 km.
    expect(avstandKm([18, 68], [18, 69])).toBeCloseTo(111.2, 0)
    expect(avstandKm(ABISKO, ABISKO)).toBe(0)
  })

  it('lägger ihop linjens delar', () => {
    const fram = avstandKm(ABISKO, ABISKOJAURE)
    expect(linjeKm([ABISKO, ABISKOJAURE, ABISKO])).toBeCloseTo(2 * fram, 6)
    expect(linjeKm([ABISKO])).toBe(0)
  })

  it('ger km med en decimal inom etappens gränser', () => {
    expect(kmForLinje([ABISKO, ABISKOJAURE])).toBe(Math.round(avstandKm(ABISKO, ABISKOJAURE) * 10) / 10)
    expect(kmForLinje([ABISKO, [18.7937, 68.3584]])).toBeNull()
    expect(kmForLinje([[18, 60], [18, 62]])).toBeNull()
  })
})

describe('linjen från databasen', () => {
  it('godtar en lista med punkter', () => {
    expect(tolkaLinje([ABISKO, ABISKOJAURE])).toEqual([ABISKO, ABISKOJAURE])
  })

  it('nekar annat än 2 till 1000 giltiga punkter', () => {
    expect(tolkaLinje(null)).toBeNull()
    expect(tolkaLinje([ABISKO])).toBeNull()
    expect(tolkaLinje({ linje: [ABISKO, ABISKOJAURE] })).toBeNull()
    expect(tolkaLinje([ABISKO, [18]])).toBeNull()
    expect(tolkaLinje([ABISKO, ['18', 68]])).toBeNull()
    expect(tolkaLinje([ABISKO, [181, 68]])).toBeNull()
    expect(tolkaLinje(Array.from({ length: 1001 }, () => ABISKO))).toBeNull()
  })

  it('avrundar till fem decimaler', () => {
    expect(avrundaPunkt(18.7936123, 68.3584987)).toEqual([18.79361, 68.3585])
  })
})

describe('området', () => {
  it('rymmer alla linjer', () => {
    expect(omrade([[ABISKO, ABISKOJAURE], [NARVIK, ABISKO]])).toEqual([
      [68.2895, 17.4272],
      [68.4385, 18.7936],
    ])
    expect(omrade([])).toBeNull()
  })
})

describe('kartkällorna', () => {
  it('har bara Norge utan nyckel', () => {
    expect(kartkallor(undefined).map((k) => k.nyckel)).toEqual(['norge'])
    expect(kartkallor('  ').map((k) => k.nyckel)).toEqual(['norge'])
  })

  it('har Sverige först med nyckel', () => {
    const k = kartkallor('abc 123')
    expect(k.map((x) => x.nyckel)).toEqual(['sverige', 'norge'])
    expect(k[0].url).toContain('apikey=abc%20123')
    expect(k.every((x) => x.attribution.length > 0)).toBe(true)
  })

  it('väljer Norge när linjerna ligger i Norge', () => {
    const k = kartkallor('nyckel')
    expect(forvaldKalla(k, [[NARVIK, [17.5, 68.45]]]).nyckel).toBe('norge')
    expect(forvaldKalla(k, [[ABISKO, ABISKOJAURE]]).nyckel).toBe('sverige')
    expect(forvaldKalla(k, []).nyckel).toBe('sverige')
  })

  it('skiljer grovt på Sverige och Norge', () => {
    expect(arINorge(NARVIK)).toBe(true)
    expect(arINorge(ABISKO)).toBe(false)
    expect(arINorge([10.75, 59.91])).toBe(true) // Oslo
    expect(arINorge([18.07, 59.33])).toBe(false) // Stockholm
    expect(arINorge([13.0, 63.4])).toBe(false) // Åre
    expect(arINorge([10.4, 63.43])).toBe(true) // Trondheim
  })
})

describe('dagarnas linjer', () => {
  it('tar bara dagar med en giltig linje, i ordning', () => {
    const etapp = (dag: number, linje: unknown) => ({ id: `e${dag}`, tur_id: 't', dag, fran: null, till: null, km: null, natt: null, boende: null, bokad: false, notering: null, linje }) as never
    const dagar = [
      { dag: 1, etapp: etapp(1, [ABISKO, ABISKOJAURE]), efterTuren: false },
      { dag: 2, etapp: null, efterTuren: false },
      { dag: 3, etapp: etapp(3, [ABISKO]), efterTuren: false },
      { dag: 4, etapp: etapp(4, [ABISKOJAURE, NARVIK]), efterTuren: false },
    ]
    expect(dagslinjer(dagar).map((d) => d.dag.dag)).toEqual([1, 4])
  })
})

describe('dagarnas nyanser och fokus', () => {
  it('ger varje dag en nyans som börjar om efter sex', () => {
    expect([1, 2, 6, 7, 13].map(dagklass)).toEqual(['kartdag-1', 'kartdag-2', 'kartdag-6', 'kartdag-1', 'kartdag-1'])
  })

  it('visar dagens linje, annars förra dagens slut', () => {
    const l = (dag: number, linje: Punkt[]) => ({ dag: { dag, etapp: null, efterTuren: false }, linje })
    const linjer = [l(1, [ABISKO, ABISKOJAURE]), l(3, [NARVIK, ABISKO])]
    expect(ritfokus(linjer, 1)).toEqual([ABISKO, ABISKOJAURE])
    expect(ritfokus(linjer, 2)).toEqual([ABISKOJAURE])
    expect(ritfokus(linjer, 5)).toEqual([ABISKO])
    expect(ritfokus([], 1)).toBeNull()
  })
})

describe('att börja rita en dag', () => {
  const l = (dag: number, linje: Punkt[]) => ({ dag: { dag, etapp: null, efterTuren: false }, linje })

  it('börjar vid förra dagens sovplats, eller med dagens egen linje', () => {
    const linjer = [l(1, [ABISKO, ABISKOJAURE])]
    expect(startutkast(linjer, 1)).toEqual([ABISKO, ABISKOJAURE])
    expect(startutkast(linjer, 2)).toEqual([ABISKOJAURE])
    expect(startutkast([], 1)).toEqual([])
  })

  it('söker dagens Från, annars startpunkten och sist destinationen', () => {
    expect(platsfraga('Nynäshamn', 'Stockholm', 'Sörmland')).toBe('Nynäshamn')
    expect(platsfraga('  ', 'Nynäshamn', 'Sörmland')).toBe('Nynäshamn')
    expect(platsfraga(null, null, 'Sörmland')).toBe('Sörmland')
    expect(platsfraga(null, undefined, 'x')).toBeNull()
  })
})

describe('ändra en ritad linje', () => {
  const linje = (dag: number, ...punkter: Punkt[]) => ({ dag: { dag } as never, linje: punkter })
  const tur = [linje(1, [17, 67], [17.1, 67]), linje(2, [17.1, 67], [17.2, 67]), linje(3, [17.3, 67], [17.4, 67])]

  it('flyttar med dagen efter när sovplatsen flyttas, och dagen före när starten flyttas', () => {
    expect(foljandeLinjer(tur, 1, [[17, 67], [17.1, 67.01]])).toEqual([{ dag: 2, linje: [[17.1, 67.01], [17.2, 67]] }])
    expect(foljandeLinjer(tur, 2, [[17.1, 67.01], [17.2, 67]])).toEqual([{ dag: 1, linje: [[17, 67], [17.1, 67.01]] }])
  })

  it('rör inte dagar som inte satt ihop, eller när ändarna är kvar', () => {
    expect(foljandeLinjer(tur, 2, [[17.1, 67], [17.25, 67]])).toEqual([])
    expect(foljandeLinjer(tur, 1, [[17, 67], [17.05, 67.1], [17.1, 67]])).toEqual([])
    expect(foljandeLinjer(tur, 4, [[17.4, 67], [17.5, 67]])).toEqual([])
  })

  it('räknar om km som kom från linjen men behåller det man skrev själv', () => {
    const [gammal, ny]: Punkt[][] = [[[17, 67], [17.1, 67]], [[17, 67], [17.2, 67]]]
    expect(kmMedLinje(ny, null, null)).toBe(kmForLinje(ny))
    expect(kmMedLinje(ny, kmForLinje(gammal), gammal)).toBe(kmForLinje(ny))
    expect(kmMedLinje(ny, 12, gammal)).toBeUndefined()
  })
})
