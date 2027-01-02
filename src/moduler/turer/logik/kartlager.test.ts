import { describe, expect, it } from 'vitest'
import {
  arLagerfil,
  arLagerindex,
  arLedlista,
  delarAvLed,
  FORVALDA_LAGER,
  gallra,
  kartplatser,
  lagerVidZoom,
  landText,
  LAGERTYPER,
  lasLagerval,
  ledlinjer,
  packaLinje,
  packaUppLinje,
  platsrader,
  rutnyckel,
  rutorIOmradet,
  sakerHemsida,
  sokLeder,
  sparaLagerval,
  synligaPlatser,
  type Kartplats,
  type Lagertyp,
  type Platssort,
} from './kartlager'
import { arEgenLed, byggKartlager, delaIRutor, kedja, ledernaForEtapp, ledOchEtapp, lederna, unikaStrackor, type Osmled, type Osmplats } from './kartlagerimport'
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

  it('visar inget vad öster om Vaisaluokta, där det är en bro', () => {
    const fil = { leder: [], linjer: [], platser: [['vad', 1707050, 6760314], ['vad', 1712892, 6718720]] as never }
    expect(kartplatser('17_135', fil).map((p) => p.id)).toEqual(['17_135/1'])
  })
})

describe('vad som visas', () => {
  it('hämtar rutorna som syns, bara de som finns', () => {
    expect(rutnyckel([18.4, 68.1])).toBe('18_136')
    expect(rutnyckel([-0.5, 59.9])).toBe('-1_119')
    expect(rutorIOmradet({ vast: 17.9, syd: 68.4, ost: 18.2, nord: 68.6 }, new Set(['17_136', '18_136', '18_137', '19_136']))).toEqual(['17_136', '18_136', '18_137'])
  })

  it('visar inget utzoomat, sedan lederna och stugorna och sist allt', () => {
    const val = new Set<Lagertyp>(['leder', 'stugor', 'eld'])
    expect([...lagerVidZoom(val, 8)]).toEqual([])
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

  it('låter stationen vara kvar bredvid en busshållplats', () => {
    expect(gallra([plats('a', 'buss', [18.5, 68.25]), plats('b', 'tag', [18.5, 68.25])], 11)).toHaveLength(2)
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

  it('visar parkeringar, hållplatser och vägar för den som valde lager innan de fanns', () => {
    const lagring = () => ({ getItem: () => '["eld"]' })
    expect([...lasLagerval(lagring)]).toEqual(['parkering', 'hallplats', 'vagar', 'eld'])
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

  const ledav = (namn: string | null, huvudled: string | null = null) => ledOchEtapp({ id: 1, namn, huvudled, network: 'nwn' })?.led

  it('vet vilken led en etapp hör till', () => {
    expect(ledav('Kungsleden Etapp 1: Abisko - Abiskojaure', 'Kungsleden')).toBe('Kungsleden')
    expect(ledav('Bohusleden - Etapp 12 Vassbovik - Glimmingen', 'Nordsøstien')).toBe('Bohusleden')
    expect(ledav('Bergslagsleden Etapp 9', 'Europaled 1, Sverige, Örebro län')).toBe('Bergslagsleden')
    expect(ledav('Skåneleden 1, Etapp 22: Vejbystrand-Ängelholm', 'Skåneleden 1: Kust till kust')).toBe('Skåneleden 1: Kust till kust')
    expect(ledav('Etapp 6: Jällabjär – S Hultarp', 'Skåneleden 3: Ås till ås')).toBe('Skåneleden 3: Ås till ås')
    expect(ledav('St. Olavsleden dagsetapp Mörsil – Hålland', 'Pilegrimsleden')).toBe('St. Olavsleden')
    expect(ledav('Ammenäs – Saxenhov', 'Kuststigen')).toBe('Kuststigen')
    expect(ledav('SAT Etapp Ingmarsö', 'Stockholm Archipelago Trail')).toBe('Stockholm Archipelago Trail')
    expect(ledav('Jämtlandstriangeln sommar')).toBe('Jämtlandstriangeln')
    expect(ledav('Nordkalottruta Etapp 2: Čunovuohppi', 'Nordkalottruta')).toBe('Nordkalottleden')
    expect(ledav(null)).toBeUndefined()
  })

  it('låter en etapp höra till alla leder som delar den', () => {
    const p = { id: 1, namn: 'Nordkalottruta Etapp 37: Låddejåkkå - Arasluokta', huvudled: 'Padjelantaleden', network: 'rwn' }
    expect(ledernaForEtapp({ ...p, huvudleder: ['Nordkalottruta', 'Padjelantaleden', 'European long distance path E1'] })).toEqual([
      { led: 'Nordkalottleden', etapp: p.namn },
      { led: 'Padjelantaleden', etapp: '' },
    ])
    // Med bara en huvudled gäller etappens eget namn, som när S:t Olavsleden ligger i Pilegrimsleden.
    expect(ledernaForEtapp({ id: 2, namn: 'St. Olavsleden dagsetapp Mörsil – Hålland', huvudled: 'Pilegrimsleden', huvudleder: ['Pilegrimsleden'], network: 'nwn' }).map((l) => l.led)).toEqual(['St. Olavsleden'])
  })

  it('skriver de nationella lederna först, varje led en gång och med sin etapp', () => {
    expect(lederna([led(1, 'Nordkalottruta', 'iwn'), led(2, 'Dag Hammarskjöldsleden', 'rwn'), led(3, 'Kungsleden', 'nwn'), led(4, 'Kungsleden Etapp 1', 'nwn'), led(5, null, 'nwn')])).toEqual([
      { led: 'Kungsleden', etapp: 'Kungsleden Etapp 1' },
      { led: 'Dag Hammarskjöldsleden', etapp: '' },
      { led: 'Nordkalottleden', etapp: '' },
    ])
  })

  it('tar inte med europalederna, som annars binder ihop allt till en enda led', () => {
    for (const n of ['European long distance path E1', 'European Long distance path E1 - Norway, Finnmark', 'Europaled 1, Sverige, Dalarnas län', 'E1 hiking section of Vasaloppsleden', 'Connector Vasaloppsleden - Gagnefs fäbodstigar', 'North Sea Trail, Sweden', 'Nordsøstien'])
      expect(arEgenLed(led(1, n, 'iwn')), n).toBe(false)
    for (const n of ['Kungsleden Etapp 1', 'Nordkalottruta', 'Vasaloppsleden', 'Nordsjøløypen i Øygarden', 'Etapp 1', null]) expect(arEgenLed(led(1, n, 'nwn')), String(n)).toBe(true)
  })

  it('tar bara med eldplatser nära en led, toppar med namn och vatten som går att dricka', () => {
    const { rutor } = byggKartlager(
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
    expect(ledlinjer(rutor.get('18_136')!).map((l) => l.leder.map((x) => x.led))).toEqual([['Leden'], ['Regional']])
  })

  it('listar lederna att söka på med område och rutor, men inte lösa sträckor', () => {
    const medLand = (l: Osmled, land: string[]) => ({ ...l, properties: { ...l.properties, land } })
    const { leder, rutor } = byggKartlager(
      [medLand(led(1, 'Långa leden Etapp 1', 'nwn', [a, b]), ['SE']), medLand(led(2, 'Långa leden Etapp 2', 'nwn', [b, [19.2, 68.1]]), ['NO', 'SE']), led(3, 'Finse – Geiterygghytta', 'rwn', [a, c])],
      [],
    )
    expect(leder).toEqual([{ namn: 'Långa leden', land: ['SE', 'NO'], ram: [18.1, 68.1, 19.2, 68.1], rutor: ['18_136'] }])
    expect(delarAvLed(rutor.get('18_136')!, 'Långa leden').flat()).toHaveLength(4)
    expect(arLedlista({ leder })).toBe(true)
    expect(arLedlista({ leder: [{ namn: 'x' }] })).toBe(false)
  })
})

describe('sökningen bland lederna', () => {
  const lista = ['Skåneleden 1: Kust till kust', 'Södra Kungsleden', 'Kungsleden', 'Höga Kusten-leden'].map((namn) => ({ namn, land: ['SE' as const], ram: [0, 0, 1, 1] as [number, number, number, number], rutor: [] }))

  it('visar leden man skriver först', () => {
    expect(sokLeder(lista, 'kungsleden').map((l) => l.namn)).toEqual(['Kungsleden', 'Södra Kungsleden'])
    expect(sokLeder(lista, 'höga kustenleden').map((l) => l.namn)).toEqual(['Höga Kusten-leden'])
    expect(sokLeder(lista, 'k')).toEqual([])
  })

  it('skriver landet', () => {
    expect(landText(['SE', 'NO'])).toBe('Sverige och Norge')
  })

})
