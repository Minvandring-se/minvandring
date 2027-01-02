import { describe, expect, it } from 'vitest'
import { ankomster3D, anslutningsplatser, arAnslutningsfil, naraTuren, placeraMarken, turensAndar, vaglinjer, visarVag } from '@/moduler/turer/logik/anslutning'
import type { Kartplats, Platssort } from '@/moduler/turer/logik/kartlager'
import type { Dagslinje, Punkt } from '@/moduler/turer/logik/karta'

const plats = (sort: Platssort, punkt: Punkt): Kartplats => ({ id: `${sort}${punkt}`, sort, punkt, namn: null, fakta: {} })
/** En karta där en grad är 1000 px. */
const px = ([x, y]: Punkt) => ({ x: x * 1000, y: y * 1000 })

describe('filen', () => {
  const fil = { vagar: [[1, [[1800000, 6800000, 100, 50]]]], platser: [['parkering', 1810116, 6758136, 'Vakkotavare'], ['rymdbas', 1, 1]] }

  it('läser vägarna och platserna och hoppar över det som är okänt', () => {
    if (!arAnslutningsfil(fil)) throw new Error('fel form')
    expect(vaglinjer(fil)).toEqual([{ klass: 1, delar: [[[18, 68], [18.001, 68.0005]]] }])
    expect(anslutningsplatser('18_135', fil)).toMatchObject([{ id: 'anslutning/18_135/0', sort: 'parkering', namn: 'Vakkotavare' }])
  })

  it('stoppar en fil med fel form', () => {
    for (const v of [null, {}, { vagar: [], platser: null }, { vagar: [[7, []]], platser: [] }]) expect(arAnslutningsfil(v)).toBe(false)
  })
})

it('visar de stora vägarna först och de små när man har zoomat in', () => {
  expect([1, 2, 3].map((k) => visarVag(k as 1, 8))).toEqual([true, false, false])
  expect([1, 2, 3].map((k) => visarVag(k as 1, 12))).toEqual([true, true, true])
})

describe('det som ligger nära turen', () => {
  const linjer: Punkt[][] = [[[18, 68], [18, 68.1]], [[18, 68.1], [18, 68.2]]]

  it('tar med en parkering inom 1,5 km och en station inom 3 km', () => {
    const [nara, langt, station, stuga] = [plats('parkering', [18.02, 68]), plats('parkering', [18.05, 68]), plats('tag', [18.05, 68]), plats('stuga', [18, 68])]
    expect(naraTuren([nara, langt, station, stuga], linjer)).toEqual([nara, station])
  })

  it('kan begränsas till där turen börjar och slutar', () => {
    const [borjan, mitten] = [plats('parkering', [18, 68]), plats('parkering', [18, 68.1])]
    expect(naraTuren([borjan, mitten], turensAndar(linjer))).toEqual([borjan])
    expect(turensAndar([])).toEqual([])
  })
})

describe('i 3D', () => {
  it('visar det nära turen med dagarna det hör till, och det vid turens ändar först', () => {
    const dag = (nr: number, linje: Punkt[]) => ({ dag: { dag: nr }, linje }) as unknown as Dagslinje
    const linjer = [dag(1, [[18, 68], [18, 68.1]]), dag(2, [[18, 68.1], [18, 68.2]])]
    const ut = ankomster3D(linjer, [plats('buss', [18, 68.1]), plats('buss', [18, 68.2]), plats('parkering', [18, 68]), plats('parkering', [19, 68])])
    expect(ut.map((p) => [p.namn, p.dagar, p.vidAnde])).toEqual([['Parkering', [1], true], ['Busshållplats', [2], true], ['Busshållplats', [1, 2], false]])
  })
})

describe('var märkena ritas', () => {
  it('lägger det som hamnar bakom en siffra på rad under den, ett av varje slag', () => {
    const ut = placeraMarken([plats('buss', [1, 1]), plats('parkering', [1.005, 1]), plats('parkering', [1, 1.005])], [[1, 1]], px)
    expect(ut.map((m) => m.plats.sort)).toEqual(['parkering', 'buss'])
    const [p, b] = ut.map((m) => ({ x: px(m.plats.punkt).x + m.flytt[0], y: px(m.plats.punkt).y + m.flytt[1] }))
    expect(p.y).toBe(b.y)
    expect(p.y).toBeGreaterThan(1030)
    expect(b.x - p.x).toBeGreaterThanOrEqual(22)
  })

  it('flyttar isär två som ligger på varandra och väntar med den som inte får plats', () => {
    const ut = placeraMarken(['parkering', 'tag', 'bat', 'buss'].map((s) => plats(s as Platssort, [1, 1])), [], px)
    expect(ut.map((m) => [m.plats.sort, m.flytt[0]])).toEqual([['parkering', 0], ['tag', 24], ['bat', -24]])
  })

  it('lägger inget bakom ett platsnamn', () => {
    expect(placeraMarken([plats('bat', [1, 1])], [], px, [{ vanster: 900, hoger: 1100, topp: 990, botten: 1010 }])).toEqual([])
  })
})
