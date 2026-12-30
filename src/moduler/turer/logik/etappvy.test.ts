import { describe, expect, it } from 'vitest'
import type { Etapp } from '@/lib/typer'
import { bokningslage, etappdagar, etappsumma } from '@/moduler/turer/logik/etapper'
import type { Dagslinje, Punkt } from '@/moduler/turer/logik/karta'
import { boendetext, helaTuren, hogstaDagen, kurva, kurvskala, lasMerOm, namnsidor, punktITuren, punktPaDagen, terrangpalett, terrangruta, turrubrik, turstracka, mercator, perioder, utsnitt } from '@/moduler/turer/logik/etappvy'

const etapp = (dag: number, v: Partial<Etapp> = {}): Etapp => ({
  id: String(dag), tur_id: 't', dag, fran: null, till: null, km: null, natt: null, boende: null, bokad: false, notering: null, linje: null, led: null, ...v,
})

describe('etappvyn', () => {
  it('skriver rubriken efter leden och dagarna', () => {
    const pad = [etapp(1, { fran: 'Kvikkjokk', till: 'Njunjes', led: 'Padjelantaleden' }), etapp(2, { fran: 'Njunjes', till: 'Såmmarlappa', led: 'Padjelantaleden' })]
    expect(turrubrik(etappdagar(2, pad))).toBe('Två dagar på Padjelantaleden')
    expect(turstracka(etappdagar(2, pad))).toBe('Kvikkjokk till Såmmarlappa')
    expect(lasMerOm(etappdagar(2, pad))?.namn).toBe('STF')
    const blandat = [pad[0], etapp(2, { till: 'Hem' })]
    expect(turrubrik(etappdagar(2, blandat))).toBe('Två dagar')
    const tvaLeder = [pad[0], etapp(2, { fran: 'Låddejåhkå', till: 'Kutjaure', led: 'Nordkalottleden' })]
    expect(turrubrik(etappdagar(2, tvaLeder))).toBe('Två dagar på Padjelantaleden och Nordkalottleden')
    expect(lasMerOm(etappdagar(2, tvaLeder))).toMatchObject({ led: 'Padjelantaleden', namn: 'STF' })
    expect(turrubrik(etappdagar(14, []))).toBe('14 dagar')
    expect(lasMerOm(etappdagar(1, [etapp(1, { led: 'Okänd led' })]))).toBeNull()
  })

  it('hittar punkten en bit in på dagen', () => {
    expect(punktPaDagen({ linje: [[0, 0], [1, 0], [2, 0]], lage: { led: 'x', langd: 4, fran: 0, till: 4, km: [0, 1, 4], texter: [] } }, 0.625)).toEqual([1.5, 0])
    expect(punktPaDagen({ linje: [[0, 0], [2, 0]] }, 1)).toEqual([2, 0])
  })

  it('ritar kurvan från kant till kant, och en flack dag som flack', () => {
    const k = kurva([100, 200], { bredd: 10, topp: 0, botten: 100 }, { lagst: 100, hogst: 200 })
    expect(k).toBe('M0.0 100.0L10.0 0.0')
    const s = kurvskala({ lagst: 500, hogst: 520 })
    expect(s.hogst - s.lagst).toBeGreaterThan(320)
    expect(kurvskala({ lagst: 0, hogst: 50 }).lagst).toBe(0)
  })

  it('lägger platsnamnen där de inte krockar, och döljer dem annars', () => {
    expect(namnsidor([{ x: 100, y: 50, bredd: 60 }], [], 300)).toEqual(['hoger'])
    expect(namnsidor([{ x: 270, y: 50, bredd: 60 }], [], 300)).toEqual(['vanster'])
    expect(namnsidor([{ x: 150, y: 50, bredd: 60 }, { x: 200, y: 50, bredd: 0 }], [], 300)).toEqual(['vanster', null])
    expect(namnsidor([{ x: 50, y: 50, bredd: 60 }, { x: 100, y: 50, bredd: 0 }], [], 300)[0]).toBeNull()
    expect(namnsidor([{ x: 150, y: 50, bredd: 60 }], [{ x: 190, y: 50 }], 300)).toEqual(['vanster'])
  })

  it('färgar terrängkartan från vatten till ljus', () => {
    const p = terrangpalett({ vatten: [1, 1, 1], skugga: [50, 50, 50], mark: [100, 100, 100], ljus: [200, 200, 200] })
    expect([p[0], p[100 * 3], p[208 * 3], p[255 * 3]]).toEqual([1, 50, 100, 200])
  })

  it('tar en större ruta när den egna saknas', () => {
    const rutor = new Set(['8/10/20', '9/3/3'])
    expect(terrangruta(rutor, 9, 3, 3, 4)).toEqual({ nyckel: '9/3/3', delar: 1, dx: 0, dy: 0 })
    expect(terrangruta(rutor, 9, 21, 40, 4)).toEqual({ nyckel: '8/10/20', delar: 2, dx: 1, dy: 0 })
    expect(terrangruta(rutor, 9, 500, 500, 4)).toBeNull()
  })

  it('påminner inte om stugor som inte går att boka i förväg', () => {
    const natt = (natt: string, v: Partial<Etapp> = {}) => etapp(1, { boende: 'stuga', natt, ...v })
    for (const n of ['Kisuris Fjällstuga', 'Låddejåhkå Fjällstuga', 'Árasluokta Fjällstuga', 'Stáloluokta Fjällstuga', 'Duottar Fjällstuga', 'Darreluoppal Fjällstuga']) expect(bokningslage(natt(n)), n).toBe('gar-inte')
    expect(bokningslage(natt('Såmmarlappa Fjällstuga'))).toBe('inte-bokad')
    expect(bokningslage(natt('Kisuris Fjällstuga', { bokad: true }))).toBe('bokad')
    expect(bokningslage(natt('Kisuris Fjällstuga', { boende: 'talt' }))).toBeNull()
    expect(etappsumma(etappdagar(1, [natt('Duottar Fjällstuga')])).obokade).toEqual([])
  })
})

describe('dagarna som slutar på samma ställe', () => {
  it('slår ihop dagar i följd', () => {
    expect(perioder([2, 3, 4, 5, 6, 7])).toBe('2–7')
    expect(perioder([1, 8])).toBe('1·8')
  })
})

describe('utsnittet för bilden av turen', () => {
  it('rymmer leden med kanten runt om och centrerar den', () => {
    const linje: Punkt[] = [[17, 67], [18, 67.2]]
    const u = utsnitt([linje], { bredd: 700, hojd: 460, kantX: 100, kantY: 40 }, 12)!
    const [a, b] = linje.map(mercator).map((m) => ({ x: (m.x - u.x) * u.skala, y: (m.y - u.y) * u.skala }))
    expect(a.x).toBeCloseTo(100)
    expect(b.x).toBeCloseTo(600)
    expect(a.y + b.y).toBeCloseTo(460)
  })
})

describe('turen i korthet', () => {
  const profil = (hogst: number, langd: number) => ({ hojder: [100, hogst], langd, upp: hogst - 100, ner: 0, lagst: 100, hogst })
  const dagar = etappdagar(3, [
    etapp(1, { fran: 'A', till: 'B', km: 10, boende: 'stuga' }),
    etapp(2, { fran: 'B', till: 'C', km: 30, boende: 'talt' }),
    etapp(3, { fran: 'C', till: 'C', boende: 'talt' }),
  ])
  const profiler = new Map([[1, profil(300, 10)], [2, profil(900, 30)]])

  it('räknar hela turen, men bara när alla dagar man går har höjder', () => {
    expect(helaTuren(dagar, profiler)?.dagar).toEqual([{ dag: 1, langd: 10 }, { dag: 2, langd: 30 }])
    expect(helaTuren(dagar, new Map([[1, profil(300, 10)]]))).toBeNull()
    expect(hogstaDagen(profiler)).toEqual({ dag: 2, hojd: 900 })
    expect(hogstaDagen(new Map())).toBeNull()
  })

  it('hittar punkten på rätt dag', () => {
    const linjer = dagar.slice(0, 2).map((dag, i): Dagslinje => ({ dag, linje: [[i, 0], [i + 1, 0]] }))
    expect(punktITuren(linjer, profiler, 0.125)).toEqual([0.5, 0])
    expect(punktITuren(linjer, profiler, 0.625)).toEqual([1.5, 0])
    expect(punktITuren([], profiler, 0.5)).toBeNull()
  })

  it('säger hur man sover', () => {
    expect(boendetext(dagar)).toBe('1 natt i stuga och 2 i tält')
    expect(boendetext(etappdagar(2, []))).toBeNull()
  })
})
