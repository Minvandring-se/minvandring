import { describe, expect, it } from 'vitest'
import {
  bandEnergi,
  forpackningsord,
  forvalFor,
  helaTurenPaDagen,
  helaTurensEnergi,
  snabbmangd,
  SNABBVAL,
  snabbvaror,
  standardTurbarare,
  stega,
  stEtikett,
  tolkaTurfalt,
  turmangd,
  turSammanfattning,
  type Turval,
} from './helaTuren'
import { ALLA_DELAR, turportioner, type Matdata } from './mat'
import { tolkaVanligaIngredienser } from './vanligaIngredienser'
import csv from '../data/vanliga-ingredienser.csv?raw'
import type { Ingrediens, Ratt, Vara } from '@/lib/typer'

const choklad = { namn: 'Mjölkchoklad', kcal_per_100g: 550, protein_per_100g: 7, gPerSt: null, gPerDl: null }
const notter = { namn: 'Nötter', kcal_per_100g: 600, protein_per_100g: 20, gPerSt: null, gPerDl: 60 }

describe('SNABBVAL', () => {
  it('pekar bara på vanliga ingredienser som finns', () => {
    const vanliga = tolkaVanligaIngredienser(csv)
    for (const s of SNABBVAL) {
      if (s.vanlig) expect(vanliga.map((v) => v.namn), s.namn).toContain(s.vanlig)
    }
  })

  it('har godis per dag, nötter och torkad frukt för turen och basvarorna för gruppen', () => {
    const val = (namn: string) => SNABBVAL.find((s) => s.namn === namn)!
    expect(['Choklad', 'Godis', 'Chips'].map((n) => val(n).lage)).toEqual(['dag', 'dag', 'dag'])
    expect(['Nötter', 'Torkad frukt'].map((n) => val(n).lage)).toEqual(['tur', 'tur'])
    expect(['Kaffe', 'Te', 'Kryddor', 'Olja'].map((n) => val(n).lage)).toEqual(['grupp', 'grupp', 'grupp', 'grupp'])
    expect([val('Choklad'), val('Nötter'), val('Chips')].map((s) => [s.perDag, s.enhet])).toEqual([
      [50, 'g'],
      [50, 'g'],
      [30, 'g'],
    ])
  })

  it('räknar om mängden efter läget', () => {
    const val = (namn: string) => SNABBVAL.find((s) => s.namn === namn)!
    expect(snabbmangd(val('Choklad'), 'dag', 4, 5)).toBe(50)
    // Nötter 50 g per dag för en person i 5 dagar, oavsett hur många som äter.
    expect(snabbmangd(val('Nötter'), 'tur', 4, 5)).toBe(250)
    // Kaffe 2 tsk per person och dag, för 4 personer i 5 dagar.
    expect(snabbmangd(val('Kaffe'), 'grupp', 4, 5)).toBe(40)
    // Bara jag i en tur utan dagar räknas som en person och en dag.
    expect(snabbmangd(val('Kaffe'), 'grupp', 1, 0)).toBe(2)
    expect(snabbmangd(val('Nötter'), 'tur', 1, 0)).toBe(50)
  })
})

describe('tolkaTurfalt', () => {
  it('kopplar till den vanliga ingrediensen med energin och räknar vikten från mängden', () => {
    expect(tolkaTurfalt({ namn: 'Choklad', mangd: '100', enhet: 'g' }, choklad)).toEqual({
      ok: true,
      namn: 'Choklad',
      rader: [{ vara: 'Mjölkchoklad', mangd: 100, enhet: 'g', gram: 100, kcalPer100g: 550, proteinPer100g: 7, varukatalogId: null }],
    })
    // 2 dl nötter à 60 g per dl.
    const svar = tolkaTurfalt({ namn: 'Nötter', mangd: '2', enhet: 'dl' }, notter)
    expect(svar.ok && svar.rader[0]).toMatchObject({ vara: 'Nötter', mangd: 2, enhet: 'dl', gram: 120 })
  })

  it('sparar fritext utan koppling, och utan mängd när den saknas', () => {
    const svar = tolkaTurfalt({ namn: ' Torkad mango ', mangd: '', enhet: 'g' }, null)
    expect(svar).toEqual({ ok: true, namn: 'Torkad mango', rader: [{ vara: 'Torkad mango', mangd: null, enhet: null, gram: null, kcalPer100g: null, proteinPer100g: null, varukatalogId: null }] })
    // En butiksvara ur sökningen följer med, så att allergenerna är kända.
    const butik = tolkaTurfalt({ namn: 'Marabou Mjölkchoklad', mangd: '50', enhet: 'g' }, { ...choklad, namn: 'Marabou Mjölkchoklad', varukatalogId: 'v1' })
    expect(butik.ok && butik.rader[0]).toMatchObject({ vara: 'Marabou Mjölkchoklad', gram: 50, varukatalogId: 'v1' })
    // Utan vikt per st blir vikten tom, aldrig noll.
    const te = tolkaTurfalt({ namn: 'Te', mangd: '10', enhet: 'st' }, null)
    expect(te.ok && te.rader[0].gram).toBeNull()
  })

  it('stoppar tomt namn, fel mängd och för stor vikt', () => {
    expect(tolkaTurfalt({ namn: ' ', mangd: '', enhet: 'g' }, null)).toMatchObject({ ok: false })
    expect(tolkaTurfalt({ namn: 'Godis', mangd: 'mycket', enhet: 'g' }, null)).toMatchObject({ ok: false })
    expect(tolkaTurfalt({ namn: 'Godis', mangd: '0', enhet: 'g' }, null)).toMatchObject({ ok: false })
    expect(tolkaTurfalt({ namn: 'Godis', mangd: '6', enhet: 'kg' }, null)).toMatchObject({ ok: false })
    // En volym som blir över 5 kg sparas utan vikt.
    const mycket = tolkaTurfalt({ namn: 'Nötter', mangd: '100', enhet: 'dl' }, notter)
    expect(mycket.ok && mycket.rader[0].gram).toBeNull()
  })
})

const ratt = (id: string): Ratt => ({ id, namn: id, matprodukt_id: null, ansvarig: null, klart: false })
const vara = (id: string, kcal: number | null): Vara => ({ id, namn: id, kcal_per_100g: kcal, protein_per_100g: 5, extra_g: 0, varifran: 'kopa', ansvarig: null, klart: false })
const ing = (ratt_id: string, vara_id: string, mangd: number, enhet: Ingrediens['enhet'], gram: number | null): Ingrediens => ({ id: `${ratt_id}-${vara_id}`, ratt_id, vara_id, mangd, enhet, gram_per_portion: gram })

describe('turmangd', () => {
  const data = { ingredienser: [ing('choklad', 'mjolkchoklad', 100, 'g', 100), ing('kaffe', 'snabbkaffe', 20, 'tsk', 40)] }
  it('säger vad mängden gäller', () => {
    expect(turmangd('choklad', 'dag', data)).toBe('100 g per person och dag')
    expect(turmangd('choklad', 'tur', data)).toBe('100 g per person för hela turen')
    expect(turmangd('kaffe', 'grupp', data)).toBe('20 tsk för gruppen')
    expect(turmangd('tom', 'grupp', data)).toBeNull()
  })
})

describe('helaTurensEnergi', () => {
  const personer = ['anna', 'erik']
  const data = (extra: Partial<Matdata> = {}): Matdata => ({
    ratter: [ratt('choklad'), ratt('kaffe'), ratt('fritext')],
    ingredienser: [ing('choklad', 'mjolkchoklad', 100, 'g', 100), ing('kaffe', 'snabbkaffe', 20, 'tsk', 40)],
    varor: [vara('mjolkchoklad', 550), vara('snabbkaffe', 250)],
    pasar: new Map(),
    maltider: [],
    turmat: [
      { id: 't1', ratt_id: 'choklad', sortering: 0, delas: false },
      { id: 't2', ratt_id: 'kaffe', sortering: 1, delas: true },
    ],
    ...extra,
  })

  it('räknar per person och dag, och delar en sak för gruppen på personerna och dagarna', () => {
    // Choklad 550 kcal per person och dag, och kaffe 100 kcal för gruppen på 2 personer och 2 dagar: 550 + 25.
    expect(helaTurensEnergi(data(), personer, 2)).toEqual({ kcal: 575, minst: false })
  })

  it('räknar efter dem som äter', () => {
    expect(helaTurensEnergi(data({ atare: [{ maltid_id: 't1', deltagare_id: 'anna' }] }), personer, 1)).toEqual({ kcal: 325, minst: false })
  })

  it('säger minst när en sak saknar energi, och null när Hela turen är tom eller saknar dagar', () => {
    const utan = data({ turmat: [{ id: 't3', ratt_id: 'fritext', sortering: 0, delas: false }] })
    expect(helaTurensEnergi(utan, personer, 3)).toEqual({ kcal: 0, minst: true })
    expect(helaTurensEnergi(data({ turmat: [] }), personer, 3)).toBeNull()
    expect(helaTurensEnergi(data(), personer, 0)).toBeNull()
    expect(helaTurensEnergi(data(), [], 3)).toBeNull()
  })

  it('räknar en sak per person för hela turen gånger ätarna men inte dagarna', () => {
    // Choklad 550 kcal per person för hela turen, på 2 dagar: 275 per person och dag, och kaffet 25.
    const d = data({ turmat: [{ id: 't1', ratt_id: 'choklad', sortering: 0, delas: false, per_tur: true }, { id: 't2', ratt_id: 'kaffe', sortering: 1, delas: true }] })
    expect(helaTurensEnergi(d, personer, 2)).toEqual({ kcal: 300, minst: false })
    expect(helaTurensEnergi(d, personer, 2, 'anna')).toEqual({ kcal: 300, minst: false })
  })

  it('räknar för en person bara det hen äter, och hens del av det som delas', () => {
    // Anna äter bara kaffet, 100 kcal för gruppen på 2 personer och 2 dagar.
    const d = data({ atare: [{ maltid_id: 't1', deltagare_id: 'erik' }] })
    expect(helaTurensEnergi(d, personer, 2, 'anna')).toEqual({ kcal: 25, minst: false })
    expect(helaTurensEnergi(d, personer, 2, 'erik')).toEqual({ kcal: 575, minst: false })
  })
})

describe('helaTurenPaDagen', () => {
  const personer = ['anna', 'erik']
  const data = (extra: Partial<Matdata> = {}): Matdata => ({
    ratter: [ratt('choklad'), ratt('kaffe')],
    ingredienser: [ing('choklad', 'mjolkchoklad', 50, 'g', 50), ing('kaffe', 'snabbkaffe', 8, 'tsk', 16)],
    varor: [vara('mjolkchoklad', 550), vara('snabbkaffe', 250)],
    pasar: new Map(),
    maltider: [],
    turmat: [
      { id: 't2', ratt_id: 'kaffe', sortering: 1, delas: true },
      { id: 't1', ratt_id: 'choklad', sortering: 0, delas: false },
    ],
    ...extra,
  })

  it('visar dagens del per person, och delar det som är för gruppen på ätarna och dagarna', () => {
    // Kaffe 8 tsk för 2 personer i 2 dagar: 2 tsk per person och dag.
    const svar = helaTurenPaDagen(data(), personer, 2, null)
    expect(svar.saker.map((s) => [s.rattId, s.mangd, s.ensam])).toEqual([
      ['choklad', '50 g', null],
      ['kaffe', '2 tsk', null],
    ])
    expect(svar.energi).toEqual(helaTurensEnergi(data(), personer, 2))
  })

  it('delar en sak per person för hela turen på vandringsdagarna', () => {
    const d = data({ turmat: [{ id: 't1', ratt_id: 'choklad', sortering: 0, delas: false, per_tur: true }] })
    // 50 g per person för hela turen på 2 dagar: 25 g per person och dag.
    expect(helaTurenPaDagen(d, personer, 2, null).saker.map((s) => s.mangd)).toEqual(['25 g'])
  })

  it('säger vem som äter när bara en gör det, och visar bara det den valda personen äter', () => {
    const d = data({ atare: [{ maltid_id: 't1', deltagare_id: 'erik' }] })
    expect(helaTurenPaDagen(d, personer, 2, null).saker.map((s) => s.ensam)).toEqual(['erik', null])
    expect(helaTurenPaDagen(d, personer, 2, 'anna').saker.map((s) => s.rattId)).toEqual(['kaffe'])
    expect(helaTurenPaDagen(d, personer, 2, 'anna').energi).toEqual(helaTurensEnergi(d, personer, 2, 'anna'))
  })

  it('skriver energin avrundad till tiotal, och minst när något saknar energi', () => {
    expect(bandEnergi({ kcal: 306, minst: false }, true)).toBe('+ ca 310 kcal per person')
    expect(bandEnergi({ kcal: 306, minst: true }, false)).toBe('+ minst 300 kcal')
    expect(bandEnergi({ kcal: 0, minst: true }, true)).toBeNull()
    expect(bandEnergi(null, true)).toBeNull()
  })

  it('är tomt utan saker', () => {
    expect(helaTurenPaDagen(data({ turmat: [] }), personer, 2, null)).toEqual({ saker: [], energi: null })
  })
})

describe('turportioner', () => {
  it('räknar per ätare och vandringsdag, per ätare för turen, en för gruppen, och ingenting utan ätare', () => {
    expect(turportioner({ delas: false }, 3, 5)).toBe(15)
    expect(turportioner({ delas: false, per_tur: true }, 3, 5)).toBe(3)
    expect(turportioner({ delas: true }, 3, 5)).toBe(1)
    expect(turportioner({ delas: false }, 2, 0)).toBe(2)
    expect(turportioner({ delas: true }, 0, 5)).toBe(0)
    expect(turportioner({ delas: false, per_tur: true }, 0, 5)).toBe(0)
  })
})

describe('standardTurbarare', () => {
  it('låter var och en bära sin del per person, och det som är för hela gruppen bär ingen än', () => {
    expect(standardTurbarare('dag', 3, 'jag')).toBe(ALLA_DELAR)
    expect(standardTurbarare('tur', 3, 'jag')).toBe(ALLA_DELAR)
    expect(standardTurbarare('dag', 1, 'jag')).toBe('jag')
    expect(standardTurbarare('grupp', 3, 'jag')).toBeNull()
    expect(standardTurbarare('grupp', 1, 'jag')).toBeNull()
  })
})

const daim = { namn: 'Marabou Daim Mini 200 g', kcal_per_100g: 520, protein_per_100g: 4, gPerSt: 200, gPerDl: null, varukatalogId: 'v1', forpackningG: 200, sort: 'choklad' as const }

describe('butiksvaror i förpackningar', () => {
  it('räknar 1 st som en förpackning, med vikten från förpackningen', () => {
    const svar = tolkaTurfalt({ namn: daim.namn, mangd: '2', enhet: 'st' }, daim)
    expect(svar.ok && svar.rader[0]).toMatchObject({ vara: daim.namn, mangd: 2, enhet: 'st', gram: 400, kcalPer100g: 520, varukatalogId: 'v1' })
  })

  it('heter påse för chips, godis, nötter och torkad frukt, annars förpackning', () => {
    expect(forpackningsord('chips')).toBe('påse')
    expect(forpackningsord('notter', 3)).toBe('påsar')
    expect(forpackningsord('choklad')).toBe('förpackning')
    expect(forpackningsord(null, 2)).toBe('förpackningar')
    expect(stEtikett({ forpackningG: 210, sort: 'chips' })).toBe('st (påse om 210 g)')
    expect(stEtikett(null)).toBe('st')
  })
})

describe('forvalFor', () => {
  it('är 1 st per person för hela turen för en butiksvara', () => {
    expect(forvalFor(daim, 'g', 4, 5)).toEqual({ mangd: 1, enhet: 'st', lage: 'tur' })
  })

  it('följer snabbvalet när det man valde är snabbvalets vanliga ingrediens', () => {
    expect(forvalFor(notter, 'g', 4, 5)).toEqual({ mangd: 250, enhet: 'g', lage: 'tur' })
  })

  it('är en rimlig mängd per person och dag för annat', () => {
    expect(forvalFor({ namn: 'Havregryn' }, 'dl', 4, 5)).toEqual({ mangd: 1, enhet: 'dl', lage: 'dag' })
    expect(forvalFor({ namn: 'Ost' }, 'g', 4, 5)).toEqual({ mangd: 50, enhet: 'g', lage: 'dag' })
    expect(forvalFor({ namn: 'Ost' }, 'kg', 4, 5)).toEqual({ mangd: 50, enhet: 'g', lage: 'dag' })
  })
})

describe('stega', () => {
  it('går till nästa hela steg, aldrig under ett steg', () => {
    expect(stega('1', 'st', 1)).toBe('2')
    expect(stega('2', 'st', -1)).toBe('1')
    expect(stega('1', 'st', -1)).toBe('1')
    expect(stega('', 'st', 1)).toBe('1')
    expect(stega('48', 'g', 1)).toBe('50')
    expect(stega('48', 'g', -1)).toBe('40')
    expect(stega('1,5', 'st', 1)).toBe('2')
    expect(stega('0,2', 'kg', 1)).toBe('0,3')
    expect(stega('10000', 'st', 1)).toBe('10000')
  })
})

describe('turSammanfattning', () => {
  const bas: Turval = { mangd: 1, enhet: 'st', koppling: { forpackningG: 200, sort: 'chips' }, lage: 'tur', vem: 'alla', valda: [], flera: true, barare: ALLA_DELAR, jag: 'jag', namnFor: (id) => (id === 'b' ? 'Bodil' : 'Någon') }

  it('säger förpackningen, vad mängden gäller, vem och vem som bär', () => {
    expect(turSammanfattning(bas)).toBe('1 påse (200 g) per person för hela turen, alla, var och en bär sin del')
    expect(turSammanfattning({ ...bas, mangd: 2 })).toBe('2 påsar (200 g) per person för hela turen, alla, var och en bär sin del')
  })

  it('utelämnar alla för hela gruppen', () => {
    expect(turSammanfattning({ ...bas, mangd: 40, enhet: 'tsk', koppling: null, lage: 'grupp', barare: null })).toBe('40 tsk för hela gruppen, ingen bär än')
  })

  it('säger bara du, de valda och vem som bär', () => {
    expect(turSammanfattning({ ...bas, vem: 'jag', barare: 'jag', lage: 'dag', mangd: 50, enhet: 'g', koppling: null })).toBe('50 g per person och dag, bara du, du bär')
    expect(turSammanfattning({ ...bas, vem: 'valda', valda: ['Ada', 'Bodil'], barare: 'b' })).toBe('1 påse (200 g) per person för hela turen, 2 personer, Bodil bär')
    expect(turSammanfattning({ ...bas, vem: 'valda', valda: ['Bodil'], barare: 'b' })).toBe('1 påse (200 g) per person för hela turen, Bodil, Bodil bär')
    expect(turSammanfattning({ ...bas, flera: false, barare: 'jag', mangd: null })).toBe('Ingen mängd per person för hela turen, du bär')
  })
})

describe('snabbvaror', () => {
  const varor = [
    { marke: 'Marabou', namn: 'Daim 28 g', sort: 'choklad' as const },
    { marke: 'OLW', namn: 'Chips Grill 275 g', sort: 'chips' as const },
    { marke: 'NESCAFÉ', namn: 'Gold Sticks 300 × 2 g', sort: 'dryck' as const },
    { marke: 'Maurten', namn: 'Drink Mix 160 40 g', sort: 'dryck' as const },
  ]
  it('ger sortens varor, också de utan ordet i namnet, och för Kaffe bara kaffet', () => {
    const s = (namn: string) => SNABBVAL.find((x) => x.namn === namn)!
    expect(snabbvaror(s('Choklad'), varor).map((v) => v.namn)).toEqual(['Daim 28 g'])
    expect(snabbvaror(s('Kaffe'), varor).map((v) => v.namn)).toEqual(['Gold Sticks 300 × 2 g'])
    expect(snabbvaror(s('Kryddor'), varor)).toEqual([])
  })
})
