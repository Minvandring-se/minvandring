import { describe, expect, it } from 'vitest'
import { packaLinje, type Filplats, type Lagerfil, type Ledpost } from '@/moduler/turer/logik/kartlager'
import type { Punkt } from '@/moduler/turer/logik/karta'
import { LEDFAKTA } from '@/moduler/turer/logik/ledfakta'
import { ledvag } from '@/moduler/turer/logik/ledvag'
import {
  bytNatt,
  bytsUt,
  etapprader,
  foreslaNatter,
  helaLeden,
  forvaldaDagar,
  ledlinjerForDagar,
  nyaTurdagar,
  ortnamn,
  plandagar,
  saknadeLagen,
  skapaLedplan,
  slutstallen,
  startstallen,
  strackKm,
  valForNatt,
  varvetFran,
  type Ledplan,
  type Stracka,
} from '@/moduler/turer/logik/ledplan'
import type { Etapp } from '@/lib/typer'

const KM = 1 / 111.195
/** En punkt x km österut och y km söderut från en startpunkt på 60:e breddgraden. */
const p = (x: number, y: number): Punkt => [15 + (x * KM) / Math.cos((60 * Math.PI) / 180), 60 - y * KM]
const plats = (sort: Filplats[0], y: number, namn = '', x = 0): Filplats => {
  const [lng, lat] = p(x, y)
  return [sort, Math.round(lng * 1e5), Math.round(lat * 1e5), namn]
}
const rak = (fran: number, till: number) => Array.from({ length: till - fran + 1 }, (_, i) => p(0, fran + i))
const fil = (delar: Punkt[][], platser: Filplats[] = []): { ruta: string; fil: Lagerfil }[] => [
  { ruta: 'a', fil: { leder: [['Leden', '']], linjer: [[[0], delar.map(packaLinje)]], platser } },
]

// De riktiga kartfilerna, så att lederna provas som de ser ut i appen.
const filer = import.meta.glob<string>('/public/osm/**/*.json', { query: '?raw', import: 'default', eager: true })
const lasLed = (namn: string) => {
  const las = (f: string): unknown => JSON.parse(filer[`/public/osm/${f}`])
  const led = (las('leder.json') as { leder: Ledpost[] }).leder.find((l) => l.namn === namn)!
  return ledvag(led.rutor.map((ruta) => ({ ruta, fil: las(`rutor/${ruta}.json`) as Lagerfil })), namn)!
}
const planFor = (namn: string) => skapaLedplan(namn, lasLed(namn))
const strackan = (plan: Ledplan, fran: string, till: string): Stracka => {
  const s = startstallen(plan)
  return { start: s.find((x) => x.ort === fran)!, slut: s.find((x) => x.ort === till)! }
}

describe('vägen längs leden', () => {
  it('lägger ihop bitarna från norr till söder, vilket håll de än är ritade åt', () => {
    const v = ledvag(fil([rak(10, 20).reverse(), rak(0, 10)]), 'Leden')!
    expect(v.langd).toBeCloseTo(20, 1)
    expect(v.linje[0]).toEqual(p(0, 0).map((n) => Math.round(n * 1e5) / 1e5))
    expect(v.glapp).toEqual([])
  })

  it('tar inte med en återvändsgränd', () => {
    const v = ledvag(fil([rak(0, 20), [p(0, 10), p(2, 10)]]), 'Leden')!
    expect(v.langd).toBeCloseTo(20, 1)
  })

  it('lagar ett litet glapp men säger till om ett stort, och räknar inte in det', () => {
    expect(ledvag(fil([rak(0, 10), [p(0, 10.3), p(0, 20)]]), 'Leden')!.glapp).toEqual([])
    const v = ledvag(fil([rak(0, 10), rak(15, 30)]), 'Leden')!
    expect(v.langd).toBeCloseTo(25, 1)
    expect(v.glapp).toHaveLength(1)
    expect(v.glapp[0].km).toBeCloseTo(10, 1)
    expect(v.glapp[0].langd).toBeCloseTo(5, 1)
  })

  it('går en runda två varv, så att man kan börja var som helst och gå åt båda hållen', () => {
    const runda = [p(0, 0), p(0, 10), p(10, 10), p(10, 0), p(0, 0)]
    const v = ledvag(fil([runda]), 'Leden')!
    expect(v.varv).toBeCloseTo(40, 0)
    expect(v.langd).toBeCloseTo(80, 0)
    expect(v.linje[0]).toEqual(v.linje.at(-1))
  })

  it('ger null för en led som saknas', () => {
    expect(ledvag(fil([rak(0, 5)]), 'En annan led')).toBeNull()
  })

  it('tar platserna nära leden, i ordning', () => {
    const v = ledvag(fil([rak(0, 20)], [plats('stuga', 15, 'B'), plats('stuga', 5, 'A', 0.5), plats('stuga', 8, 'Långt bort', 3)]), 'Leden')!
    expect(v.platser.map((x) => [x.namn, Math.round(x.km)])).toEqual([
      ['A', 5],
      ['B', 15],
    ])
  })
})

describe('förslaget dag för dag', () => {
  const vag = ledvag(
    fil([rak(0, 60)], [plats('stuga', 14, 'STF Alfa Fjällstuga'), plats('hydda', 20, 'Bergets Rastskydd'), plats('stuga', 31, 'Beta Fjällstuga'), plats('stuga', 46, 'Gamma Fjällstuga'), plats('talt', 24), plats('talt', 31.2)]),
    'Leden',
  )!
  const plan = skapaLedplan('Leden', vag)
  const hela: Stracka = { start: plan.stallen[0], slut: plan.stallen.at(-1)! }

  it('sover i stugorna och ger jämna dagar', () => {
    const natter = foreslaNatter(plan, hela, 4, 'stuga')
    expect(natter.map((n) => n.ort)).toEqual(['Alfa', 'Beta', 'Gamma'])
    expect(plandagar(plan, hela, natter).map((d) => d.km)).toEqual([14, 17, 15, 14])
  })

  it('föreslår aldrig ett rastskydd', () => {
    expect(plan.stallen.some((s) => /rastskydd/i.test(s.namn))).toBe(false)
  })

  it('med tält används utmärkta tältplatser, annars ett eget ställe som får namn efter det man passerat', () => {
    const natter = foreslaNatter(plan, hela, 5, 'talt')
    expect(natter).toHaveLength(4)
    expect(natter.map((n) => n.sort)).not.toContain('stuga')
    expect(natter.some((n) => n.namn === 'Tältplats 7 km från Beta')).toBe(true)
    expect(natter.filter((n) => n.sort === 'fri').every((n) => /^Tält (vid|[\d,]+ km efter) /.test(n.namn))).toBe(true)
  })

  it('fungerar åt andra hållet', () => {
    const omvant = { start: hela.slut, slut: hela.start }
    const natter = foreslaNatter(plan, omvant, 4, 'stuga')
    expect(natter.map((n) => n.ort)).toEqual(['Gamma', 'Beta', 'Alfa'])
  })

  it('en dag ger inga nätter', () => {
    expect(foreslaNatter(plan, hela, 1, 'stuga')).toEqual([])
    expect(plandagar(plan, hela, [])).toHaveLength(1)
  })

  it('byter en natt och behåller de andra, men delar om resten när den nya ligger förbi nästa', () => {
    const natter = foreslaNatter(plan, hela, 4, 'stuga')
    const [alfa, beta, gamma] = natter
    const talt = plan.stallen.find((s) => s.sort === 'talt')!
    expect(bytNatt(plan, hela, [alfa, beta, gamma], 0, talt, 'stuga')).toEqual([talt, beta, gamma])
    const nya = bytNatt(plan, hela, natter, 0, beta, 'stuga')
    expect(nya[0]).toBe(beta)
    expect(nya).toHaveLength(3)
    expect(nya[1].pos).toBeGreaterThan(beta.pos)
    expect(nya[2].pos).toBeGreaterThan(nya[1].pos)
  })

  it('valen för en natt ligger efter där dagen börjar, i ordning, med ett eget tältställe', () => {
    const natter = foreslaNatter(plan, hela, 4, 'stuga')
    const val = valForNatt(plan, hela, natter, 1)
    expect(val.every((v) => v.km >= 1 && v.stalle.pos > natter[0].pos)).toBe(true)
    expect(val.map((v) => v.km)).toEqual([...val.map((v) => v.km)].sort((a, b) => a - b))
    expect(val.filter((v) => v.stalle.sort === 'fri')).toHaveLength(1)
  })

  it('utgår från turens dagar när de är rimliga', () => {
    expect(forvaldaDagar(136, 8)).toBe(8)
    expect(forvaldaDagar(136, 3)).toBe(9)
    expect(forvaldaDagar(136, null)).toBe(9)
    expect(forvaldaDagar(12, 1)).toBe(1)
    expect(forvaldaDagar(5000, null)).toBe(30)
  })
})

describe('det som sparas i turen', () => {
  const plan = planFor('Padjelantaleden')
  const hela = strackan(plan, 'Kvikkjokk', 'Akka')
  const dagar = plandagar(plan, hela, foreslaNatter(plan, hela, 8, 'stuga'))
  const etapp = (r: Partial<Etapp> & { dag: number }): Etapp => ({ id: `e${r.dag}`, tur_id: 't', fran: null, till: null, km: null, natt: null, boende: null, bokad: false, notering: null, linje: null, led: null, ...r })

  it('är bara namn, km och boende, aldrig en linje ur kartlagret', () => {
    const rader = etapprader(plan, dagar, [])
    expect(rader[0]).toEqual({ dag: 1, fran: 'Kvikkjokk', till: dagar[0].till.ort, km: dagar[0].km, natt: dagar[0].till.namn, boende: 'stuga', bokad: false, notering: null, led: 'Padjelantaleden', linje: null })
    expect(rader.every((r) => r.linje === null)).toBe(true)
    expect(rader.at(-1)).toMatchObject({ till: 'Akka', natt: null, boende: 'ingen' })
  })

  it('behåller egna anteckningar, och bokat bara för samma stuga', () => {
    const [d1] = dagar
    const rader = etapprader(plan, dagar, [
      etapp({ dag: 1, natt: d1.till.namn, boende: 'stuga', bokad: true, notering: 'Ta med kontanter' }),
      etapp({ dag: 2, natt: 'En annan stuga', boende: 'stuga', bokad: true }),
    ])
    expect(rader[0]).toMatchObject({ bokad: true, notering: 'Ta med kontanter' })
    expect(rader[1]).toMatchObject({ bokad: false, notering: null })
  })

  it('byter ut en anteckning om en båt från ett tidigare förslag', () => {
    const k = planFor('Kungsleden')
    const s = strackan(k, 'Abisko', 'Vakkotavare')
    const d = plandagar(k, s, foreslaNatter(k, s, 8, 'stuga'))
    const forsta = etapprader(k, d, [])
    const medBat = forsta.find((r) => r.notering?.startsWith('Båt över Teusajaure'))!
    expect(medBat).toBeDefined()
    const kortare = strackan(k, 'Abisko', 'Teusajaure')
    const andra = etapprader(k, plandagar(k, kortare, foreslaNatter(k, kortare, 8, 'stuga')), forsta.map((r) => etapp(r)))
    expect(andra.every((r) => r.notering === null)).toBe(true)
  })

  it('säger vilka dagar som byts ut', () => {
    expect(bytsUt(3, [etapp({ dag: 1 }), etapp({ dag: 2, till: 'Alesjaure' }), etapp({ dag: 5, till: 'Sälka' })])).toEqual([2])
  })

  it('flyttar hemkomsten bara när dagarna inte ryms', () => {
    expect(nyaTurdagar({ avresa: null, hemkomst: null }, 8)).toEqual({ dagar: 8 })
    expect(nyaTurdagar({ avresa: '2027-07-10', hemkomst: '2027-07-20' }, 8)).toEqual({ dagar: 8 })
    expect(nyaTurdagar({ avresa: '2027-07-28', hemkomst: '2027-07-30' }, 8)).toEqual({ dagar: 8, hemkomst: '2027-08-04' })
  })

  it('räknar fram dagarnas linjer ur namnen, åt båda hållen', () => {
    for (const [a, b] of [['Kvikkjokk', 'Akka'], ['Akka', 'Kvikkjokk']]) {
      for (const sovval of ['stuga', 'talt'] as const) {
        const s = strackan(plan, a, b)
        const d = plandagar(plan, s, foreslaNatter(plan, s, 8, sovval))
        const rader = etapprader(plan, d, []).map((r) => ({ dag: r.dag, etapp: etapp(r), efterTuren: false }))
        const linjer = ledlinjerForDagar(plan, rader)
        expect(linjer.map((l) => l.dag.dag)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
        // Varje dag börjar där förra slutade.
        for (let i = 1; i < linjer.length; i++) {
          const [slut, borjan] = [linjer[i - 1].linje.at(-1)!, linjer[i].linje[0]]
          expect(Math.abs(slut[1] - borjan[1])).toBeLessThan(0.01)
        }
      }
    }
  })

  it('hoppar över en dag med egen linje, en annan led eller en plats som inte finns på leden', () => {
    const rad = (r: Partial<Etapp> & { dag: number }) => ({ dag: r.dag, etapp: etapp(r), efterTuren: false })
    expect(ledlinjerForDagar(plan, [rad({ dag: 1, fran: 'Kvikkjokk', till: 'Njunjes', km: 15.6, led: null })])).toEqual([])
    expect(ledlinjerForDagar(plan, [rad({ dag: 1, fran: 'Kvikkjokk', till: 'Njunjes', led: 'Padjelantaleden', linje: [[17, 67], [17.1, 67]] })])).toEqual([])
    expect(ledlinjerForDagar(plan, [rad({ dag: 1, fran: 'Umeå', till: 'Njunjes', km: 15, led: 'Padjelantaleden' })])).toEqual([])
  })
})

describe('lederna som är jämförda med andra källor', () => {
  it.each(Object.keys(LEDFAKTA))('%s har alla lägen kvar i kartdatan', (led) => {
    expect(saknadeLagen(led, lasLed(led))).toEqual([])
  })

  // Etappernas längd hos STF och Länsstyrelsen Norrbotten, hämtade 2026-12-28. Kartan får skilja 3 km.
  it.each([
    ['Kungsleden', [['Abisko', 'Abiskojaure', 15], ['Abiskojaure', 'Alesjaure', 21], ['Alesjaure', 'Tjäktja', 13], ['Tjäktja', 'Sälka', 12], ['Sälka', 'Singi', 12], ['Kaitumjaure', 'Teusajaure', 9], ['Vakkotavare', 'Saltoluokta', 0], ['Saltoluokta', 'Sitojaure', 19], ['Sitojaure', 'Aktse', 10], ['Aktse', 'Pårte', 22], ['Pårte', 'Kvikkjokk', 17], ['Vuonatjviken', 'Jäkkvik', 18], ['Jäkkvik', 'Adolfström', 22], ['Rävfallsstugan', 'Ammarnäs', 23], ['Aigert', 'Serve', 19], ['Tärnasjö', 'Syter', 14]]],
    ['Padjelantaleden', [['Tarrekaise', 'Njunjes', 7], ['Såmmarlappa', 'Tarrekaise', 13], ['Darreluoppal', 'Såmmarlappa', 15], ['Akka', 'Kisuris', 14]]],
  ] as [string, [string, string, number][]][])('%s har samma avstånd som källorna', (led, etapper) => {
    const plan = planFor(led)
    for (const [a, b, km] of etapper) expect(Math.abs(strackKm(strackan(plan, a, b)) - km), `${a} till ${b}`).toBeLessThanOrEqual(3)
  })

  it('föreslår inget eget tältställe där man bara får tälta på anvisade platser', () => {
    const plan = planFor('Kungsleden')
    const s = strackan(plan, 'Abisko', 'Alesjaure')
    for (const dagar of [2, 3, 4, 5]) {
      for (const n of foreslaNatter(plan, s, dagar, 'talt')) if (n.sort === 'fri') expect(n.pos).toBeGreaterThan(plan.omraden[0].till)
    }
  })
})

describe('ortnamn', () => {
  it.each([
    ['STF Såmmarlappa Fjällstuga', 'Såmmarlappa'],
    ['Sylarnas Fjällstation', 'Sylarna'],
    ['Grövelsjöns Fjällstation', 'Grövelsjön'],
    ['Fjällstuga Skedbro', 'Skedbro'],
    ['Vindskydd Bäverholmen', 'Bäverholmen'],
    ['Rogenstugan', 'Rogenstugan'],
  ])('%s blir %s', (namn, ort) => expect(ortnamn(namn)).toBe(ort))
})

describe('texterna och höjderna för en dag', () => {
  const dag = (dag: number, fran: string, till: string, km: number) => ({ dag, efterTuren: false, etapp: { dag, fran, till, km, natt: null, led: 'Padjelantaleden', linje: null } as unknown as Etapp })

  it('ger dagens läge på leden och texterna i den riktning man går', () => {
    const plan = planFor('Padjelantaleden')
    const [soder] = ledlinjerForDagar(plan, [dag(1, 'Stáloluokta', 'Låddejåhkå', 23)])
    expect(soder.lage?.texter.map((t) => `${t.fran}-${t.till}`)).toEqual(['Stáloluokta-Árasluokta', 'Árasluokta-Låddejåhkå'])
    const [norr] = ledlinjerForDagar(plan, [dag(1, 'Låddejåhkå', 'Stáloluokta', 23)])
    expect(norr.lage?.texter.map((t) => `${t.fran}-${t.till}`)).toEqual(['Låddejåhkå-Árasluokta', 'Árasluokta-Stáloluokta'])
    // Lägena räknas i kartdatans ordning, som höjderna, åt vilket håll man än går.
    expect(soder.lage!.fran).toBeCloseTo(norr.lage!.till, 5)
    expect(soder.lage!.km).toHaveLength(soder.linje.length)
    expect(soder.lage!.km.at(-1)).toBeCloseTo(23, 0)
  })

  it('har en text för varje sträcka mellan två stugor på Kungsleden och Padjelantaleden', () => {
    for (const namn of ['Kungsleden', 'Padjelantaleden']) {
      const { texter, slut } = planFor(namn)
      expect(texter, namn).toHaveLength(LEDFAKTA[namn].texter!.length)
      expect(texter.every((t) => t.tillPos > t.franPos && t.fran !== t.till && t.tillPos <= slut)).toBe(true)
    }
  })
})

describe('rundor', () => {
  const plan = planFor('Jämtlandstriangeln')
  const stalle = (ort: string) => startstallen(plan).find((s) => s.ort === ort)!

  it('delar Jämtlandstriangeln på tre dagar, från Storulvån och runt', () => {
    const v = varvetFran(plan, stalle('Storulvån'), 1)
    expect(strackKm(v)).toBeGreaterThan(40)
    expect(strackKm(v)).toBeLessThan(55)
    const natter = foreslaNatter(plan, v, 3, 'stuga')
    expect(natter.map((n) => n.ort).sort()).toEqual(['Blåhammaren', 'Sylarna'])
    // Åt andra hållet är det samma väg baklänges.
    const bak = varvetFran(plan, stalle('Storulvån'), -1)
    expect(strackKm(bak)).toBeCloseTo(strackKm(v), 5)
    expect(foreslaNatter(plan, bak, 3, 'stuga').map((n) => n.ort)).toEqual(natter.map((n) => n.ort).reverse())
  })

  it('går att sluta på alla andra ställen, och sist runt till starten', () => {
    const slut = slutstallen(plan, stalle('Storulvån'), 1)
    expect(slut.at(-1)!.ort).toBe('Storulvån')
    expect(slut.map((s) => s.ort)).toEqual(expect.arrayContaining(['Blåhammaren', 'Sylarna']))
    expect(helaLeden(plan)).toEqual(varvetFran(plan, stalle('Storulvån'), 1))
    expect(helaLeden(plan, 'sylarna').slut.ort).toBe('Sylarna')
  })

  it('hittar dagarna på kartan igen när de är sparade', () => {
    for (const riktning of [1, -1] as const) {
      const v = varvetFran(plan, stalle('Storulvån'), riktning)
      const dagar = plandagar(plan, v, foreslaNatter(plan, v, 3, 'stuga'))
      const etapper = etapprader(plan, dagar, []).map((r) => ({ id: String(r.dag), tur_id: 't', ...r }) as Etapp)
      const linjer = ledlinjerForDagar(plan, etapper.map((e) => ({ dag: e.dag, etapp: e, efterTuren: false })))
      expect(linjer.map((l) => l.gissad)).toEqual([undefined, undefined, undefined])
      expect(linjer.at(-1)!.linje.at(-1)).toEqual(linjer[0].linje[0])
    }
  })
})
