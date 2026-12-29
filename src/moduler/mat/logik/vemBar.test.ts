import { describe, expect, it } from 'vitest'
import { ALLA_DELAR, matdagar, platsText, vemBarVad, type Matdata } from './mat'
import { matviktPerBarare, matviktPerDeltagare } from './handlingslista'
import { barlage, barradVikt, fordelaJamnt, ingenBar, lattast, medBarare, personviktText, vemBarMatenAdress, viktPerPerson } from './vemBar'
import type { Ingrediens, Maltid, Maltidsrad, Ratt, Turmatrad, Vara, PackradRad } from '@/lib/typer'
import { viktPerDeltagare } from '@/moduler/turer'

const ratt = (id: string, extra: Partial<Ratt> = {}): Ratt => ({ id, namn: id, matprodukt_id: null, ansvarig: null, klart: false, ...extra })
const ing = (ratt_id: string, gram: number | null): Ingrediens => ({ id: `${ratt_id}-i`, ratt_id, vara_id: 'v', mangd: gram, enhet: gram === null ? null : 'g', gram_per_portion: gram })
const rad = (id: string, dag: number, maltid: Maltid, ratt_id: string, bars_av: string | null = null): Maltidsrad => ({ id, dag, maltid, ratt_id, sortering: 0, bars_av })
const tur = (id: string, ratt_id: string, delas: boolean, bars_av: string | null = null): Turmatrad => ({ id, ratt_id, sortering: 0, delas, bars_av })

const dagar = matdagar(2, 1)
const personer = ['anna', 'erik']
const deltagare = personer.map((id) => ({ id, typ: 'person' as const, matandel: null }))
// Inköpslistan räknar bara varor som finns i turen.
const vara = { id: 'v', namn: 'v', kcal_per_100g: null, protein_per_100g: null, extra_g: 0, varifran: 'kopa', ansvarig: null, klart: false } as Vara
const data = (extra: Partial<Matdata> = {}): Matdata => ({
  ratter: [ratt('gryta'), ratt('fritext'), ratt('choklad'), ratt('pase', { matprodukt_id: 'mp' })],
  ingredienser: [ing('gryta', 200), ing('choklad', 50)],
  varor: [],
  pasar: new Map(),
  maltider: [rad('m1', 1, 'middag', 'gryta'), rad('m2', 2, 'middag', 'gryta'), rad('m3', -1, 'lunch', 'gryta'), rad('m4', 1, 'lunch', 'fritext'), rad('m5', 2, 'lunch', 'gryta', 'erik')],
  turmat: [tur('t1', 'choklad', false)],
  ...extra,
})

describe('ingenBar', () => {
  it('tar med reservdagen och Hela turen, men inte egna rätter utan ingredienser', () => {
    const rader = ingenBar(data(), dagar)
    expect(rader.map((r) => [r.rattId, r.helaTuren])).toEqual([
      ['gryta', false],
      ['choklad', true],
    ])
    expect(rader[0].platser.map(platsText)).toEqual(['Middag dag 1', 'Middag dag 2', 'Lunch reservdag 1'])
  })

  it('räknar inte rader på dagar som inte längre finns i turen', () => {
    expect(ingenBar(data({ maltider: [rad('x', 5, 'lunch', 'gryta')], turmat: [] }), dagar)).toEqual([])
  })
})

describe('raden Vem bär maten', () => {
  it('räknar samma rätter som listan Ingen bär än', () => {
    expect(barlage(data(), dagar)).toEqual({ text: '2 rätter utan bärare', varning: true })
    expect(barlage(data({ turmat: [] }), dagar)).toEqual({ text: '1 rätt utan bärare', varning: true })
  })

  it('säger att all mat har en bärare, eller att planen är tom', () => {
    expect(barlage(data({ maltider: [rad('m5', 2, 'lunch', 'gryta', 'erik')], turmat: [] }), dagar)).toEqual({ text: 'All mat har en bärare', varning: false })
    expect(barlage(data({ maltider: [], turmat: [] }), dagar)).toEqual({ text: 'Inga rätter i matplanen än', varning: false })
  })

  it('öppnas från matfliken i Planera', () => {
    expect(vemBarMatenAdress('/tur/1/packning')).toBe('/tur/1/packning?lage=planera&barmat=1')
  })
})

describe('medBarare', () => {
  it('byter bäraren på raderna direkt, i måltiderna och i Hela turen', () => {
    const ny = medBarare(data(), new Map([['m1', 'anna'], ['t1', 'erik'], ['m5', null]]))
    expect(ny.maltider.map((m) => m.bars_av)).toEqual(['anna', null, null, null, null])
    expect(ny.turmat!.map((m) => m.bars_av)).toEqual(['erik'])
  })
})

describe('barradVikt', () => {
  it('räknar portionerna efter ätarna, och Hela turen per person och vandringsdag', () => {
    const [gryta, choklad] = ingenBar(data(), dagar)
    // Gryta 200 g, 2 ätare, 3 måltider.
    expect(barradVikt(gryta, data(), personer, 2)).toEqual({ gram: 1200, saknas: false })
    // Choklad 50 g, 2 personer, 2 dagar.
    expect(barradVikt(choklad, data(), personer, 2)).toEqual({ gram: 200, saknas: false })
  })

  it('säger att vikt saknas när en ingrediens saknar vikt', () => {
    const d = data({ ingredienser: [ing('gryta', null)] })
    expect(barradVikt(ingenBar(d, dagar)[0], d, personer, 2)).toEqual({ gram: 0, saknas: true })
  })
})

describe('fordelaJamnt', () => {
  it('delar ut raderna så att vikten blir jämn, och kan dela en rätt mellan flera', () => {
    const d = data()
    const forslag = fordelaJamnt(ingenBar(d, dagar), d, personer, 2, new Map([['erik', 400]]))
    expect(forslag.map((f) => [f.person, f.rader.map((r) => [r.rattId, r.maltidIds])])).toEqual([
      ['anna', [['gryta', ['m1', 'm2']], ['choklad', ['t1']]]],
      ['erik', [['gryta', ['m3']]]],
    ])
    expect(forslag[1].rader[0].platser.map(platsText)).toEqual(['Lunch reservdag 1'])
  })

  it('föreslår ingenting utan personer', () => {
    expect(fordelaJamnt(ingenBar(data(), dagar), data(), [], 2, new Map())).toEqual([])
  })
})

describe('vikt per person', () => {
  const d = data({ maltider: [rad('m1', 1, 'middag', 'gryta', 'anna'), rad('m2', 1, 'lunch', 'fritext', 'erik')], ingredienser: [ing('gryta', 200), ing('fritext', null)], turmat: [], varor: [vara] })
  const utrustning = new Map([
    ['anna', { gram: 6000, saknas: 1 }],
    ['erik', { gram: 4000, saknas: 0 }],
  ])

  it('lägger ihop utrustning och mat, och räknar saknade vikter i båda', () => {
    const v = viktPerPerson(personer, matviktPerDeltagare(d, deltagare, dagar), utrustning)
    expect(v.get('anna')).toEqual({ utrustning: 6000, mat: 400, andel: 0, totalt: 6400, start: 6400, saknas: 1, andelSaknas: 0 })
    expect(v.get('erik')).toEqual({ utrustning: 4000, mat: 0, andel: 0, totalt: 4000, start: 4000, saknas: 1, andelSaknas: 0 })
  })

  it('säger vem som är lättast på totalvikten, men inte med en person', () => {
    const v = viktPerPerson(personer, new Map([['erik', { gram: 3000, andel: 0, saknas: 0, andelSaknas: 0 }]]), utrustning)
    expect(lattast(v, personer)).toBe('anna')
    expect(lattast(v, ['anna'])).toBeNull()
  })

  it('skriver mat + utrustning = startvikten, och minst när vikter saknas', () => {
    expect(personviktText({ utrustning: 6000, mat: 1500, andel: 0, start: 7500, saknas: 0 })).toBe('1,5 kg mat + 6 kg utrustning = 7,5 kg')
    expect(personviktText({ utrustning: 6000, mat: 1500, andel: 0, start: 7500, saknas: 2 })).toBe('1,5 kg mat + 6 kg utrustning = minst 7,5 kg, 2 vikter saknas')
    expect(personviktText({ utrustning: 6000, mat: 1500, andel: 500, start: 8000, saknas: 0 })).toBe('1,5 kg mat + 6 kg utrustning + 500 g av maten ingen bär än = 8 kg')
  })
})

describe('samma startvikt överallt', () => {
  // Annas rätt har vikt, Eriks saknar vikt, chokladen bär ingen och en rätt utan bärare saknar vikt.
  const d = data({
    ratter: [ratt('gryta'), ratt('okand'), ratt('okand2'), ratt('choklad')],
    ingredienser: [ing('gryta', 200), ing('okand', null), ing('okand2', null), ing('choklad', 50)],
    maltider: [rad('m1', 1, 'middag', 'gryta', 'anna'), rad('m2', 1, 'lunch', 'okand', 'erik'), rad('m3', 2, 'lunch', 'okand2')],
    varor: [vara],
  })
  const packrad = (id: string, over: Partial<PackradRad>): PackradRad => ({
    id, tur_id: 't', namn: id, kategori: 'ovrigt', underkategori: null, produkt_id: null, antal: 1, vikt_g: 1000, typ: 'ryggsack', bars_av: null,
    alla: false, gemensam: false, dubblett_ok: false, med: true, notering: null, sortering: 0, ...over,
  })
  const rader = [packrad('talt', { gemensam: true, bars_av: 'anna', vikt_g: 2400 }), packrad('sovsack', { alla: true }), packrad('kniv', { bars_av: 'erik', vikt_g: null })]

  it('ger samma vikt och samma antal saknade vikter i packlistan, översikten, utskriften och Vem bär maten', () => {
    const mat = matviktPerDeltagare(d, deltagare, dagar)
    // Packlistan, översikten och utskriften räknar med viktPerDeltagare.
    const packning = viktPerDeltagare(rader, [], deltagare, mat, new Map([['anna', { gram: 120, saknas: 1 }]]))
    const utrustning = new Map(personer.map((p) => {
      const v = packning.get(p)!.vikt
      return [p, { gram: v.bas + v.forbrukas, saknas: v.saknas - v.matSaknas }]
    }))
    const vemBar = viktPerPerson(personer, mat, utrustning)
    for (const p of personer) {
      expect(vemBar.get(p)!.start).toBe(packning.get(p)!.vikt.start)
      expect(vemBar.get(p)!.saknas).toBe(packning.get(p)!.vikt.saknas)
    }
    // Anna: tält, sovsäck, 120 g privat, gryta till två och halva chokladen (50 g, två personer, två dagar).
    expect(packning.get('anna')!.vikt).toMatchObject({ start: 2400 + 1000 + 120 + 400 + 100, saknas: 2, matAndel: 100, matSaknas: 1 })
    // Erik: sovsäck och halva chokladen. Kniven, hans rätt och rätten utan bärare saknar vikt.
    expect(packning.get('erik')!.vikt).toMatchObject({ start: 1000 + 100, saknas: 3, matSaknas: 2 })
  })

  it('fördelar jämnt på det man bär, utan delen av det som ingen bär än', () => {
    const v = viktPerPerson(personer, matviktPerDeltagare(d, deltagare, dagar), new Map())
    expect(v.get('anna')).toMatchObject({ totalt: 400, start: 500 })
  })
})

describe('Per person för hela turen', () => {
  it('väger en portion per ätare, inte per vandringsdag, och delar den med Alla delar', () => {
    const per = { ...tur('t1', 'choklad', false, 'anna'), per_tur: true }
    const d = data({ maltider: [], turmat: [per], varor: [{ id: 'v', namn: 'v', kcal_per_100g: null, protein_per_100g: null, extra_g: 0, varifran: 'kopa', ansvarig: null, klart: false } as Vara] })
    // 50 g choklad per person för hela turen, två ätare.
    expect(matviktPerBarare(d, dagar, personer).perBarare.get('anna')).toBe(100)
    const delad = data({ ...d, turmat: [{ ...per, bars_av: null, alla_delar: true }] })
    expect(vemBarVad(delad, dagar, personer).map((r) => barradVikt(r, delad, personer, 2).gram)).toEqual([50, 50])
  })
})

describe('Alla delar', () => {
  const delar = (r: Maltidsrad): Maltidsrad => ({ ...r, alla_delar: true })
  const d = data({
    maltider: [delar(rad('m1', 1, 'middag', 'gryta')), delar(rad('m2', 2, 'middag', 'gryta'))],
    turmat: [{ ...tur('t1', 'choklad', false), alla_delar: true }],
    atare: [{ maltid_id: 'm2', deltagare_id: 'anna' }],
    // Inköpslistan räknar bara varor som finns i turen.
    varor: [{ id: 'v', namn: 'v', kcal_per_100g: null, protein_per_100g: null, extra_g: 0, varifran: 'kopa', ansvarig: null, klart: false } as Vara],
  })

  it('räknas inte som att ingen bär', () => {
    expect(ingenBar(d, dagar)).toEqual([])
  })

  it('ger varje person som äter en rad med sin egen del', () => {
    const rader = vemBarVad(d, dagar, personer)
    expect(rader.map((r) => [r.rattId, r.barsAv, r.maltidIds, r.del])).toEqual([
      ['gryta', 'anna', ['m1', 'm2'], true],
      ['gryta', 'erik', ['m1'], true],
      ['choklad', 'anna', ['t1'], true],
      ['choklad', 'erik', ['t1'], true],
    ])
    // Anna äter gryta två gånger (200 g var), Erik en gång. Choklad 50 g per person och dag i två dagar.
    expect(rader.map((r) => barradVikt(r, d, personer, 2).gram)).toEqual([400, 200, 100, 100])
  })

  it('räknar varje persons del i vikten och lämnar inget till Fördela jämnt', () => {
    const vikt = matviktPerBarare(d, dagar, personer)
    expect(vikt.perBarare).toEqual(new Map([['anna', 500], ['erik', 300]]))
    expect(vikt.inteFordelat).toBe(0)
    expect(fordelaJamnt(ingenBar(d, dagar), d, personer, 2, new Map())).toEqual([])
  })

  it('står som var och en bär sin del på raden Vem bär maten', () => {
    expect(barlage(d, dagar)).toEqual({ text: 'Var och en bär sin del', varning: false })
  })

  it('byts direkt till och från en bärare för hela raden', () => {
    const ny = medBarare(d, new Map([['m1', 'erik'], ['t1', null]]))
    expect(ny.maltider.map((m) => [m.bars_av, m.alla_delar])).toEqual([
      ['erik', false],
      [null, true],
    ])
    expect(ny.turmat!.map((m) => [m.bars_av, m.alla_delar])).toEqual([[null, false]])
    const tillbaka = medBarare(ny, new Map([['m1', ALLA_DELAR]]))
    expect(tillbaka.maltider[0]).toMatchObject({ bars_av: null, alla_delar: true })
  })
})
