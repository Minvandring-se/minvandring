import { describe, expect, it } from 'vitest'
import { delaILedet, dagsslut, flyttbart, forenkla, gpxDagar, jamnaDagsslut, lasGpx, narmasteIndex, slaIhop } from './gpx'
import { avstandKm, linjeKm, type Punkt } from './karta'

const gpx = (innehall: string) => `<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1">${innehall}</gpx>`
const trkpt = (lat: number, lon: number, extra = '') => `<trkpt lat="${lat}" lon="${lon}"><ele>${extra || 500}</ele></trkpt>`

describe('lasGpx', () => {
  it('läser ett spår med flera segment och en rutt, i ordning', () => {
    const r = lasGpx(
      gpx(
        `<wpt lat="1" lon="1"><name>Stuga</name></wpt>` +
          `<trk><name>Dag 1</name><trkseg>${trkpt(68.3584, 18.7936)}${trkpt(68.33, 18.7)}</trkseg><trkseg>${trkpt(68.33, 18.7)}${trkpt(68.2895, 18.5933)}</trkseg></trk>` +
          `<rte><rtept lon="18.41" lat="68.13"/><rtept lat='68.1' lon='18.4'/></rte>`,
      ),
    )
    expect(r).toEqual({
      ok: true,
      delar: [
        [
          [18.7936, 68.3584],
          [18.7, 68.33],
        ],
        [
          [18.7, 68.33],
          [18.5933, 68.2895],
        ],
        [
          [18.41, 68.13],
          [18.4, 68.1],
        ],
      ],
    })
  })

  it('hoppar över punkter utan giltiga koordinater, upprepade punkter och delar med en punkt', () => {
    const r = lasGpx(gpx(`<trk><trkseg>${trkpt(68, 18)}<trkpt lat="x" lon="18"/>${trkpt(68, 18)}${trkpt(95, 18)}${trkpt(68.1, 18)}</trkseg><trkseg>${trkpt(68, 18)}</trkseg></trk>`))
    expect(r).toEqual({
      ok: true,
      delar: [
        [
          [18, 68],
          [18, 68.1],
        ],
      ],
    })
  })

  it('säger till när filen inte är GPX eller saknar spår', () => {
    expect(lasGpx('<kml></kml>').ok).toBe(false)
    expect(lasGpx(gpx('<wpt lat="68" lon="18"/>')).ok).toBe(false)
  })
})

const led: Punkt[] = Array.from({ length: 101 }, (_, i) => [18, 68 + i / 1000])

describe('dagsslut', () => {
  it('delar en lång led i lika långa dagar', () => {
    const slut = jamnaDagsslut(led, 4)
    expect(slut).toEqual([25, 50, 75])
    const dagar = delaILedet(led, slut)
    expect(dagar).toHaveLength(4)
    expect(dagar[1][0]).toEqual(dagar[0][dagar[0].length - 1])
    expect(dagar[3][dagar[3].length - 1]).toEqual(led[100])
  })

  it('ger varje dag minst ett steg även när punkterna är ojämnt fördelade', () => {
    const ojamn: Punkt[] = [[18, 68], [18, 68.0001], [18, 68.0002], [18, 69]]
    expect(jamnaDagsslut(ojamn, 3)).toEqual([1, 2])
    expect(jamnaDagsslut([[18, 68], [18, 69]], 3)).toEqual([])
  })

  it('använder delarnas gränser när filen har en del per dag', () => {
    const delar: Punkt[][] = [led.slice(0, 11), led.slice(10, 31), led.slice(30)]
    expect(slaIhop(delar)).toEqual(led)
    expect(dagsslut(delar, 3)).toEqual([10, 30])
    expect(dagsslut(delar, 2)).toEqual(jamnaDagsslut(led, 2))
    expect(dagsslut(delar, 1)).toEqual([])
  })
})

describe('narmasteIndex', () => {
  it('väljer närmaste punkt inom gränserna', () => {
    expect(narmasteIndex(led, [18.01, 68.0403], 0, 100)).toBe(40)
    expect(narmasteIndex(led, [18, 68.09], 10, 50)).toBe(50)
  })
})

describe('forenkla', () => {
  it('rör inte en kort linje', () => {
    expect(forenkla(led, 1000)).toEqual(led)
  })

  it('ger högst max punkter, behåller ändarna och nästan samma längd', () => {
    // En slingrande led med 5000 punkter.
    const lang: Punkt[] = Array.from({ length: 5000 }, (_, i) => [18 + Math.sin(i / 50) * 0.01, 68 + i / 20000])
    const kort = forenkla(lang, 1000)
    expect(kort.length).toBeLessThanOrEqual(1000)
    expect(kort[0]).toEqual(lang[0])
    expect(kort[kort.length - 1]).toEqual(lang[lang.length - 1])
    expect(Math.abs(linjeKm(kort) - linjeKm(lang)) / linjeKm(lang)).toBeLessThan(0.02)
    expect(avstandKm(kort[0], lang[0])).toBe(0)
  })
})

describe('gpxDagar och flyttbart', () => {
  it('fördelar leden på dagarna med km', () => {
    const d = gpxDagar(led, [50], [1, 2, 3])
    expect(d.map((x) => x.dag)).toEqual([1, 2])
    expect(d[0].km).toBeCloseTo(5.6, 1)
  })

  it('låter ett dagsslut flyttas bara mellan grannarna', () => {
    expect(flyttbart([25, 50, 75], 0, 101)).toEqual([1, 49])
    expect(flyttbart([25, 50, 75], 1, 101)).toEqual([26, 74])
    expect(flyttbart([25, 50, 75], 2, 101)).toEqual([51, 99])
  })
})
