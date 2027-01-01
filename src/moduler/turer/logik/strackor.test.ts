import { describe, expect, it } from 'vitest'
import { rutaMedEgnaStugor } from '@/moduler/turer/logik/egnastugor'
import type { Ledpost } from '@/moduler/turer/logik/kartlager'
import { etapperForDel, type Etappfil } from '@/moduler/turer/logik/ledetapper'
import { skapaLedplan, startstallen, strackKm, type Ledplan } from '@/moduler/turer/logik/ledplan'
import { ledvag } from '@/moduler/turer/logik/ledvag'
import { andarPaLed, arLedstallen, ledadress, sokFranStalle, sokStrackor, stallenForSok, stallforslag, strackaMedNamn, tolkaLedadress } from '@/moduler/turer/logik/strackor'

const filer = import.meta.glob<string>(['/public/osm/ledstallen.json', '/public/osm/etapper.json', '/public/osm/leder.json', '/public/osm/namn/andar.json', '/public/osm/rutor/*.json'], { query: '?raw', import: 'default', eager: true })
const las = (fil: string) => JSON.parse(filer[`/public/osm/${fil}`])
const stallen = las('ledstallen.json')
const { andar } = las('namn/andar.json') as { andar: Record<string, [string, number, number][]> }

function plan(led: string): Ledplan {
  const l = (las('leder.json').leder as Ledpost[]).find((x) => x.namn === led)!
  const vag = ledvag(l.rutor.map((ruta) => ({ ruta, fil: rutaMedEgnaStugor(ruta, las(`rutor/${ruta}.json`)) })), led)!
  return skapaLedplan(led, vag, (andar[led] ?? []).map(([namn, lng, lat]) => ({ namn, punkt: [lng, lat] })))
}

describe('sök mellan två stugor', () => {
  it('har samma ställen som kartan', () => {
    expect(arLedstallen(stallen)).toBe(true)
    for (const led of ['Kungsleden', 'Padjelantaleden', 'Bohusleden']) expect(stallen.leder[led], `${led} har ändrats, kör npm run ledstallen`).toEqual(stallenForSok(plan(led)))
  })

  it('hittar biten hur man än skriver den', () => {
    for (const t of ['Saltoluokta till Kvikkjokk', 'saltoluokta kvikkjokk', 'Saltoluokta - Kvikkjokk', 'Saltoluokta-Kvikkjokk', 'mellan Saltoluokta och Kvikkjokk', 'salto kvikk'])
      expect(sokStrackor(stallen, t)[0], t).toMatchObject({ led: 'Kungsleden', fran: 'Saltoluokta', till: 'Kvikkjokk' })
    expect(sokStrackor(stallen, 'Kvikkjokk Saltoluokta')[0]).toMatchObject({ fran: 'Kvikkjokk', till: 'Saltoluokta' })
    expect(sokStrackor(stallen, 'staloluokta kvikkjokk').map((s) => s.led)).toContain('Padjelantaleden')
    expect(sokStrackor(stallen, 'Abisko Nikkaluokta')[0].led).toBe('Dag Hammarskjöldsleden')
  })

  it('visar inget för två ställen på olika leder, en led eller en vanlig ort med två ord', () => {
    for (const t of ['Saltoluokta Hemavan stad', 'Saltoluokta Stáloluokta', 'Höga Kusten', 'Kungsleden', 'Saltoluokta']) expect(sokStrackor(stallen, t), t).toEqual([])
  })

  it('visar lederna från ett enda ställe', () => {
    expect(sokFranStalle(stallen, 'Saltoluokta')).toEqual([{ led: 'Kungsleden', fran: 'Saltoluokta', till: null, km: null }])
    expect(sokFranStalle(stallen, 'Saltoluokta till ')).toHaveLength(1)
    expect(sokFranStalle(stallen, 'sa')).toEqual([])
  })
})

describe('Från och Till', () => {
  it('visar bara det man når från det andra stället, med leden och hur långt det är', () => {
    const fran = stallforslag(stallen, 'kvikk', null, null)
    expect(fran[0].ort).toBe('Kvikkjokk')
    expect(fran[0].leder).toEqual(expect.arrayContaining(['Kungsleden', 'Padjelantaleden']))
    const till = stallforslag(stallen, 'salto', 'Kvikkjokk', null)
    expect(till).toHaveLength(1)
    expect(till[0]).toMatchObject({ ort: 'Saltoluokta', leder: ['Kungsleden'], andra: { ort: 'Kvikkjokk' } })
    expect(Math.round(till[0].andra!.km)).toBe(64)
    expect(stallforslag(stallen, 'Storulvån', 'Kvikkjokk', null)).toEqual([])
    expect(stallforslag(stallen, '', null, null)).toEqual([])
  })

  it('räknar Abisko och Abisko Turiststation som samma ställe', () => {
    expect(stallforslag(stallen, 'nikka', 'Abisko', null)[0]).toMatchObject({ ort: 'Nikkaluokta', leder: ['Dag Hammarskjöldsleden'], andra: { ort: 'Abisko Turiststation' } })
  })

  it('visar den valda ledens ställen i ordning när man inte har skrivit något', () => {
    const f = stallforslag(stallen, '', 'Kvikkjokk', 'Padjelantaleden')
    expect(new Set(f.flatMap((x) => x.leder))).toEqual(new Set(['Padjelantaleden']))
    expect(f[0].ort).toBe('Njunjes')
    // Nordkalottleden går samma väg till Njunjes, och visas inte en gång till.
    expect(stallforslag(stallen, 'njunjes', 'Kvikkjokk', null).map((x) => x.leder)).toEqual([['Padjelantaleden']])
  })

  it('vet ledens ändar, och den bortre när bara ett ställe är valt', () => {
    expect(andarPaLed(stallen, 'Kungsleden')).toEqual({ fran: 'Abisko', till: 'Hemavan' })
    expect(andarPaLed(stallen, 'Kungsleden', 'Aigert')).toEqual({ fran: 'Aigert', till: 'Abisko' })
    expect(andarPaLed(stallen, 'Jämtlandstriangeln')).toBeNull()
  })
})

describe('en del av en led', () => {
  const kungs = plan('Kungsleden')
  it('tolkar namnen, och utan slut går man mot den bortre änden', () => {
    expect(strackaMedNamn(kungs, 'saltoluokta', 'Kvikkjokk')!.slut.ort).toBe('Kvikkjokk')
    expect(strackaMedNamn(kungs, 'Aigert', null)!.slut.ort).toBe('Abisko')
    expect(strackaMedNamn(kungs, null, 'Sälka')!.start.ort).toBe('Hemavan')
    for (const [a, b] of [[null, null], ['Finns inte', null], ['Sälka', 'Sälka']]) expect(strackaMedNamn(kungs, a, b)).toBeNull()
  })

  it('delar upp biten på dagar som hänger ihop, åt båda hållen', () => {
    const fil: Etappfil = las('etapper.json')
    for (const [a, b] of [['Saltoluokta', 'Kvikkjokk'], ['Hemavan', 'Ammarnäs']]) {
      const del = strackaMedNamn(kungs, a, b)!
      const { rader, linjer } = etapperForDel(kungs, del, fil)
      expect(rader.length).toBeGreaterThanOrEqual(4)
      expect(rader[0].namn.startsWith(a)).toBe(true)
      expect(rader.at(-1)!.till).toBe(b)
      expect(linjer).toHaveLength(rader.length)
      expect(Math.abs(rader.reduce((s, r) => s + r.km, 0) - strackKm(del))).toBeLessThan(3)
    }
  })

  it('följer ledens egna etapper när biten börjar och slutar vid dem', () => {
    const fil: Etappfil = las('etapper.json')
    const led = plan('Bohusleden')
    const nara = (pos: number) => startstallen(led).toSorted((x, y) => Math.abs(x.pos - pos) - Math.abs(y.pos - pos))[0]
    const { etapper } = fil.leder.Bohusleden
    const par = etapper.flatMap((e, i) => etapper.slice(i + 2, i + 6).map((f) => [e[3]!, f[4]!])).find(([x, y]) => Math.abs(nara(x).pos - x) < 0.9 && Math.abs(nara(y).pos - y) < 0.9)!
    const lista = etapperForDel(led, { start: nara(par[0]), slut: nara(par[1]) }, fil)
    expect(lista.sort).toBe('ledens')
    expect(lista.rader.length).toBeGreaterThanOrEqual(3)
  })
})

it('biten i adressen går att läsa tillbaka', () => {
  expect(ledadress('Kungsleden')).toBe('Kungsleden')
  expect(tolkaLedadress(ledadress('Kungsleden', 'Saltoluokta', 'Kvikkjokk'))).toEqual({ led: 'Kungsleden', fran: 'Saltoluokta', till: 'Kvikkjokk' })
  expect(tolkaLedadress(ledadress('Kungsleden', null, 'Sälka'))).toEqual({ led: 'Kungsleden', fran: null, till: 'Sälka' })
  expect(tolkaLedadress('Kungsleden')).toEqual({ led: 'Kungsleden', fran: null, till: null })
})
