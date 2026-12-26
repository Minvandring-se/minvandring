import { describe, expect, it } from 'vitest'
import {
  arLagerfil,
  arLagerindex,
  FORVALDA_LAGER,
  gallra,
  kartplatser,
  lagerVidZoom,
  LAGERTYPER,
  lasLagerval,
  ledlinjer,
  packaLinje,
  packaUppLinje,
  platsrader,
  rutnyckel,
  rutorIOmradet,
  sakerHemsida,
  sparaLagerval,
  synligaPlatser,
  type Kartplats,
  type Lagertyp,
  type Platssort,
} from './kartlager'
import { arEgenLed, byggKartlager, delaIRutor, forenklaGrader, kedja, lednamn, unikaStrackor, type Osmled, type Osmplats } from './kartlagerimport'
import type { Punkt } from './karta'

const plats = (id: string, sort: Platssort, punkt: Punkt, namn: string | null = null, fakta = {}): Kartplats => ({ id, sort, punkt, namn, fakta })
const led = (id: number, namn: string | null, network: string, ...coordinates: Punkt[][]): Osmled => ({ properties: { id, namn, network }, geometry: { coordinates } })
const osm = (typ: string, coordinates: Punkt, mer = {}): Osmplats => ({ properties: { typ, ...mer }, geometry: { coordinates } })
const OMRADE = { vast: 18, syd: 68, ost: 19, nord: 68.5 }
const alla = new Set(LAGERTYPER.map((t) => t.nyckel))

describe('filerna', () => {
  it('packar och packar upp en linje utan att den flyttas', () => {
    const linje: Punkt[] = [[18.7936, 68.3584], [18.5933, 68.2895], [18.41415, 68.13676]]
    expect(packaUppLinje(packaLinje(linje))).toEqual(linje)
    expect(packaLinje([[1, 2], [1.00001, 1.99999]])).toEqual([100000, 200000, 1, -1])
  })

  it('godtar bara filer med rätt form', () => {
    expect(arLagerindex({ hamtad: '2026-12-03', rutor: ['18_136', '-1_120'] })).toBe(true)
    expect(arLagerindex({ hamtad: '2026-12-03', rutor: ['../hemligt'] })).toBe(false)
    expect(arLagerindex(null)).toBe(false)
    expect(arLagerfil({ leder: [], linjer: [], platser: [] })).toBe(true)
    expect(arLagerfil('<!doctype html>')).toBe(false)
  })

  it('hoppar över sorter som appen inte känner till', () => {
    const fil = { leder: [], linjer: [], platser: [['stuga', 1840000, 6810000, 'Alesjaure'], ['rymdbas', 1, 1], ['toString', 1, 1]] as never }
    expect(kartplatser('18_136', fil).map((p) => [p.id, p.namn, p.punkt])).toEqual([['18_136/0', 'Alesjaure', [18.4, 68.1]]])
  })
})

describe('vad som visas', () => {
  it('hämtar rutorna som syns, bara de som finns', () => {
    expect(rutnyckel([18.4, 68.1])).toBe('18_136')
    expect(rutnyckel([-0.5, 59.9])).toBe('-1_119')
    expect(rutorIOmradet({ vast: 17.9, syd: 68.4, ost: 18.2, nord: 68.6 }, new Set(['17_136', '18_136', '18_137', '19_136']))).toEqual(['17_136', '18_136', '18_137'])
  })

  it('visar bara lederna utzoomat, sedan stugorna och sist allt', () => {
    const val = new Set<Lagertyp>(['leder', 'stugor', 'eld'])
    expect([...lagerVidZoom(val, 8)]).toEqual(['leder'])
    expect([...lagerVidZoom(val, 9)]).toEqual(['leder', 'stugor'])
    expect([...lagerVidZoom(val, 11)]).toEqual(['leder', 'stugor', 'eld'])
  })

  it('tar bara med valda lager inom området', () => {
    const p = [plats('a', 'stuga', [18.5, 68.2]), plats('b', 'eld', [18.5, 68.2]), plats('c', 'obemannad', [20, 68.2])]
    expect(synligaPlatser(p, OMRADE, new Set(['stugor'])).map((x) => x.id)).toEqual(['a'])
  })

  it('behåller stugorna och det som är närmast mitten när det är för många', () => {
    const p = [plats('nara', 'eld', [18.5, 68.25]), plats('langt', 'eld', [18.95, 68.45]), plats('stuga', 'stuga', [18.01, 68.01])]
    expect(synligaPlatser(p, OMRADE, alla, 2).map((x) => x.id)).toEqual(['stuga', 'nara'])
  })

  it('slår ihop samma slag på samma ställe tills man zoomar in, helst till ett med namn', () => {
    const p = [plats('a', 'eld', [18.5, 68.25]), plats('b', 'eld', [18.5001, 68.25], 'Grillplatsen'), plats('c', 'vatten', [18.5, 68.25])]
    expect(gallra(p, 11).map((x) => x.id)).toEqual(['b', 'c'])
    expect(gallra([plats('a', 'eld', [18.5, 68.25]), plats('b', 'eld', [18.502, 68.25])], 18)).toHaveLength(2)
  })
})

describe('rutan om en plats', () => {
  it('visar slaget och det som är känt', () => {
    expect(platsrader(plats('a', 'obemannad', [18, 68], 'Nallo', { agare: 'STF', baddar: '20' }))).toEqual(['Obemannad stuga', 'STF', '20 bäddar'])
    expect(platsrader(plats('a', 'topp', [18, 68], 'Kebnekaise', { hojd: '2097' }))).toEqual(['Topp', '2097 m ö.h.'])
    // Utan namn är slaget rubriken och skrivs inte en gång till.
    expect(platsrader(plats('a', 'eld', [18, 68]))).toEqual([])
  })

  it('länkar bara till vanliga webbadresser', () => {
    expect(sakerHemsida('https://ut.no/hytte/x')).toBe('https://ut.no/hytte/x')
    expect(sakerHemsida('www.stf.se')).toBe('https://www.stf.se/')
    for (const a of ['javascript:alert(1)', 'data:text/html,x', 'mailto:a@b.se', 'nej', '', undefined]) expect(sakerHemsida(a), String(a)).toBeNull()
  })
})

describe('valet i webbläsaren', () => {
  it('börjar med de förvalda och minns det man ändrar', () => {
    const minne = new Map<string, string>()
    const lagring = () => ({ getItem: (k: string) => minne.get(k) ?? null, setItem: (k: string, v: string) => void minne.set(k, v) })
    expect([...lasLagerval(lagring)]).toEqual([...FORVALDA_LAGER])
    sparaLagerval(lagring, new Set(['eld']))
    expect([...lasLagerval(lagring)]).toEqual(['eld'])
    sparaLagerval(lagring, new Set())
    expect(lasLagerval(lagring).size).toBe(0)
  })

  it('klarar en webbläsare utan lagring', () => {
    const spärrad = () => {
      throw new Error('spärrad')
    }
    expect(lasLagerval(spärrad).size).toBe(FORVALDA_LAGER.length)
    expect(() => sparaLagerval(spärrad, alla)).not.toThrow()
  })
})

describe('importen från OpenStreetMap', () => {
  const a: Punkt = [18.1, 68.1]
  const b: Punkt = [18.2, 68.1]
  const c: Punkt = [18.3, 68.1]

  it('ritar en väg en gång även när den ingår i flera leder, och lägger ihop delarna', () => {
    const s = unikaStrackor([led(1, 'Leden', 'nwn', [a, b], [c, b]), led(2, 'Etapp 1', 'nwn', [a, b])])
    expect(s.map((x) => x.leder)).toEqual([[0, 1], [0]])
    expect(kedja([{ leder: [0], linje: [a, b] }, { leder: [0], linje: [c, b] }])).toEqual([{ leder: [0], linje: [a, b, c] }])
  })

  it('delar linjen mellan rutorna utan lucka', () => {
    const delar = delaIRutor([[18.8, 68.1], [18.9, 68.1], [19.3, 68.1], [19.4, 68.1]])
    expect(delar.map((d) => d.ruta)).toEqual(['18_136', '19_136'])
    expect(delar[0].linje.at(-1)).toEqual(delar[1].linje[0])
  })

  it('förenklar men behåller ändarna', () => {
    expect(forenklaGrader([a, [18.2, 68.10001], c], 0.002)).toEqual([a, c])
    expect(forenklaGrader([a, [18.2, 68.2], c], 0.002)).toHaveLength(3)
  })

  it('skriver de nationella lederna först, och huvudleden när etappen saknar namn', () => {
    expect(
      lednamn([
        led(2, 'Nordkalottruta', 'iwn'),
        { ...led(3, null, 'nwn'), properties: { id: 3, namn: null, huvudled: 'Skåneleden 3: Ås till ås', network: 'nwn' } },
        led(4, 'Dag Hammarskjöldsleden', 'rwn'),
        led(5, 'Kungsleden Etapp 1', 'nwn'),
        led(6, null, 'nwn'),
      ]),
    ).toEqual(['Skåneleden 3: Ås till ås', 'Kungsleden Etapp 1', 'Dag Hammarskjöldsleden', 'Nordkalottruta'])
  })

  it('tar inte med europalederna, som annars binder ihop allt till en enda led', () => {
    for (const n of ['European long distance path E1', 'European Long distance path E1 - Norway, Finnmark', 'Europaled 1, Sverige, Dalarnas län', 'E1 hiking section of Vasaloppsleden', 'Connector Vasaloppsleden - Gagnefs fäbodstigar', 'North Sea Trail, Sweden', 'Nordsøstien'])
      expect(arEgenLed(led(1, n, 'iwn')), n).toBe(false)
    for (const n of ['Kungsleden Etapp 1', 'Nordkalottruta', 'Vasaloppsleden', 'Nordsjøløypen i Øygarden', 'Etapp 1', null]) expect(arEgenLed(led(1, n, 'nwn')), String(n)).toBe(true)
  })

  it('tar bara med eldplatser nära en led, toppar med namn och vatten som går att dricka', () => {
    const { rutor, oversikt } = byggKartlager(
      [led(1, 'Leden', 'nwn', [a, b]), led(2, 'Regional', 'rwn', [b, c])],
      [
        osm('eldplats', [18.15, 68.105]),
        osm('eldplats', [18.15, 68.2]),
        osm('stuga', [18.15, 68.2], { namn: 'Stugan', agare: 'STF', baddar: 'många', hemsida: null }),
        osm('topp', [18.15, 68.2]),
        osm('topp', [18.15, 68.2], { namn: 'Toppen', hojd: '1234.5' }),
        osm('vatten', [18.15, 68.2], { drickbart: 'no' }),
        osm('okänd', [18.15, 68.1]),
      ],
    )
    expect([...rutor.keys()]).toEqual(['18_136'])
    expect(rutor.get('18_136')!.platser).toEqual([
      ['eld', 1815000, 6810500],
      ['stuga', 1815000, 6820000, 'Stugan', { agare: 'STF' }],
      ['topp', 1815000, 6820000, 'Toppen', { hojd: '1234' }],
    ])
    expect(ledlinjer(rutor.get('18_136')!).map((l) => l.namn)).toEqual([['Leden'], ['Regional']])
    expect(ledlinjer(oversikt).map((l) => l.namn)).toEqual([['Leden']])
  })
})
