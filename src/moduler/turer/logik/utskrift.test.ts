import { describe, expect, it } from 'vitest'
import { kostbehovPerPerson, matIHelaTuren, matPerDag, matradText, packPerPerson, startviktstext, utskriftsdatum } from './utskrift'
import type { Kostbehov, PackradRad, PackstatusRad } from '@/lib/typer'

const deltagare = [
  { id: 'a', namn: 'Anna', typ: 'person' as const },
  { id: 'b', namn: 'Bo', typ: 'person' as const },
  { id: 'h', namn: 'Hunden Ludde', typ: 'hund' as const },
]

function rad(id: string, over: Partial<PackradRad> = {}): PackradRad {
  return {
    id,
    tur_id: 't',
    namn: id,
    kategori: 'ovrigt',
    underkategori: null,
    produkt_id: null,
    antal: 1,
    vikt_g: 100,
    typ: 'ryggsack',
    bars_av: null,
    alla: false,
    gemensam: false,
    dubblett_ok: false,
    med: true,
    notering: null,
    sortering: 0,
    ...over,
  }
}

function status(packrad_id: string, deltagare_id: string, over: Partial<PackstatusRad> = {}): PackstatusRad {
  return { packrad_id, deltagare_id, tur_id: 't', packad: false, namn: null, vikt_g: null, produkt_id: null, ...over }
}

describe('utskriftsdatum', () => {
  it('skriver dagen och klockslaget med punkt', () => {
    expect(utskriftsdatum(new Date(2026, 11, 1, 9, 5))).toBe('Utskriven 1 december 2026 kl. 09.05')
  })
})

describe('packPerPerson', () => {
  it('ger var och en det egna, det gemensamma hen bär och det alla ska ha med ens egen modell', () => {
    const rader = [
      rad('Tält', { bars_av: 'a', gemensam: true, vikt_g: 1500, sortering: 2 }),
      rad('Sovsäck', { alla: true, vikt_g: 900, sortering: 1 }),
      rad('Kniv', { bars_av: 'b', vikt_g: null, sortering: 3 }),
      rad('Kastrull', { gemensam: true, sortering: 4 }),
      rad('Glömd', { bars_av: 'a', med: false }),
    ]
    const st = [status('Sovsäck', 'a', { namn: 'Annas sovsäck', vikt_g: 700, packad: true }), status('Tält', 'a', { packad: true })]
    const { personer, ingenBar } = packPerPerson(rader, st, deltagare)
    expect(personer.map((p) => p.namn)).toEqual(['Anna', 'Bo'])
    const [anna, bo] = personer
    expect(anna.rader.map((r) => [r.namn, r.vikt, r.packad, r.gemensam])).toEqual([
      ['Annas sovsäck', 700, true, false],
      ['Tält', 1500, true, true],
    ])
    expect(bo.rader.map((r) => [r.namn, r.vikt])).toEqual([
      ['Sovsäck', 900],
      ['Kniv', null],
    ])
    expect(ingenBar).toEqual(['Kastrull'])
  })

  it('räknar antal gånger vikten och 0 g som en vikt', () => {
    const { personer } = packPerPerson([rad('Batteri', { bars_av: 'a', antal: 3, vikt_g: 20 }), rad('Lapp', { bars_av: 'a', vikt_g: 0 })], [], deltagare)
    expect(personer[0].rader.map((r) => r.vikt)).toEqual([60, 0])
  })
})

describe('startviktstext', () => {
  it('skriver startvikten med maten och det på kroppen, och minst när vikter saknas', () => {
    expect(startviktstext({ start: 12000, saknas: 0, mat: 0, matSaknas: 0, kropp: 0 })).toBe('Startvikt 12 kg.')
    expect(startviktstext({ start: 12000, saknas: 2, mat: 3000, matSaknas: 1, kropp: 1600 })).toBe('Startvikt minst 12 kg, 2 vikter saknas, varav mat minst 3 kg. På kroppen 1,6 kg.')
  })

  it('tar med den som bara bär mat', () => {
    expect(packPerPerson([], [], deltagare, new Set(['b'])).personer.map((p) => [p.namn, p.rader])).toEqual([['Bo', []]])
  })
})

describe('matPerDag', () => {
  const plan = {
    ratter: [
      { id: 'r1', namn: 'Gröt', matprodukt_id: null },
      { id: 'r2', namn: 'okänt', matprodukt_id: 'p1' },
    ],
    maltider: [
      { id: 'm1', dag: 1, maltid: 'frukost' as const, ratt_id: 'r1', sortering: 0, bars_av: 'a' },
      { id: 'm2', dag: 1, maltid: 'frukost' as const, ratt_id: 'r1', sortering: 1, bars_av: 'a' },
      { id: 'm3', dag: 1, maltid: 'middag' as const, ratt_id: 'r2', sortering: 0, bars_av: null },
      { id: 'm4', dag: -1, maltid: 'middag' as const, ratt_id: 'r2', sortering: 0, bars_av: 'b' },
    ],
    atare: [{ maltid_id: 'm3', deltagare_id: 'b' }],
    pasar: new Map([['p1', { marke: 'Real Turmat', namn: 'Pasta Bolognese', svenskt_namn: 'Pasta med köttfärssås' }]]),
  }
  const namn = new Map(deltagare.map((d) => [d.id, d.namn]))
  const dagar = [
    { dag: 1, reserv: false, namn: 'Dag 1' },
    { dag: 2, reserv: false, namn: 'Dag 2' },
    { dag: -1, reserv: true, namn: 'Reservdag 1' },
  ]

  it('ger dagarna i ordning med måltiderna och slår ihop samma rätt', () => {
    const ut = matPerDag(plan, dagar, '2026-12-04', namn)
    expect(ut.map((d) => [d.namn, d.datum])).toEqual([
      ['Dag 1', 'fredag 4 december'],
      ['Dag 2', 'lördag 5 december'],
      ['Reservdag 1', null],
    ])
    expect(ut[0].maltider).toEqual([
      { etikett: 'Frukost', ratter: [{ namn: 'Gröt', antal: 2, barsAv: 'Anna', allaDelar: false, atare: null }] },
      { etikett: 'Middag', ratter: [{ namn: 'Pasta med köttfärssås', antal: 1, barsAv: null, allaDelar: false, atare: ['Bo'] }] },
    ])
    expect(ut[1].maltider).toEqual([])
    expect(ut[2].maltider[0].ratter[0]).toMatchObject({ barsAv: 'Bo', atare: null })
  })

  it('skriver Hela turen för sig, och dagarna blir som förut med Hela turen i planen', () => {
    const medTuren = {
      ...plan,
      ratter: [...plan.ratter, { id: 'r3', namn: 'Choklad', matprodukt_id: null }],
      turmat: [
        { id: 't1', ratt_id: 'r3', sortering: 0, bars_av: 'b' },
        { id: 't2', ratt_id: 'r1', sortering: 1, bars_av: null },
      ],
      atare: [...plan.atare, { maltid_id: 't2', deltagare_id: 'a' }],
    }
    expect(matIHelaTuren(medTuren, namn)).toEqual([
      { namn: 'Choklad', antal: 1, barsAv: 'Bo', allaDelar: false, atare: null },
      { namn: 'Gröt', antal: 1, barsAv: null, allaDelar: false, atare: ['Anna'] },
    ])
    expect(matPerDag(medTuren, dagar, '2026-12-04', namn)).toEqual(matPerDag(plan, dagar, '2026-12-04', namn))
    expect(matIHelaTuren(plan, namn)).toEqual([])
  })

  it('skriver bärare och ätare', () => {
    expect(matradText({ namn: 'x', antal: 1, barsAv: 'Anna', allaDelar: false, atare: null })).toBe('Bär: Anna')
    expect(matradText({ namn: 'Äter hemma', antal: 1, barsAv: null, allaDelar: false, atare: null })).toBe('')
    expect(matradText({ namn: 'x', antal: 1, barsAv: null, allaDelar: false, atare: ['Bo'] })).toBe('Ingen bär än · Äter: Bo')
  })

  it('säger att var och en bär sin del med Alla delar', () => {
    const delad = { ...plan, maltider: [plan.maltider[0], { ...plan.maltider[1], bars_av: null, alla_delar: true }] }
    const [gjord, egen] = matPerDag(delad, dagar, null, namn)[0].maltider[0].ratter
    expect(matradText(gjord)).toBe('Bär: Anna')
    expect(matradText(egen)).toBe('Var och en bär sin del')
  })
})

describe('kostbehovPerPerson', () => {
  const k = (id: string, over: Partial<Kostbehov>): Kostbehov => ({ deltagare_id: id, vegetarisk: false, vegansk: false, utan: [], annat: null, samtycke_tid: '', ...over })

  it('har en rad per person i deltagarnas ordning, utan hundar', () => {
    expect(kostbehovPerPerson([k('b', {}), k('a', { vegetarisk: true, utan: ['gluten'] })], deltagare)).toEqual([
      { id: 'a', namn: 'Anna', kost: { etiketter: ['Vegetarisk', 'Tål inte gluten'], tom: null } },
      { id: 'b', namn: 'Bo', kost: { etiketter: [], tom: 'Inga kostbehov' } },
    ])
  })

  it('skriver Inte angett för den som inte har svarat', () => {
    expect(kostbehovPerPerson([], deltagare).map((p) => p.kost.tom)).toEqual(['Inte angett', 'Inte angett'])
  })
})
