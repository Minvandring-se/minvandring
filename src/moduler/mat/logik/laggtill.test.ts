import { describe, expect, it } from 'vitest'
import { ALLA_DELAR } from './mat'
import {
  antalIFlikar,
  standardBarare,
  forslag,
  forslagForpackningar,
  forslagIFlik,
  forslagUtanSok,
  grupperIFlik,
  passarInteText,
  portionstext,
  raderForButiksvara,
  rattMedNamn,
  traffpoang,
  type Kallor,
} from './laggtill'
import type { Katalogforslag } from './varukatalog'
import type { Katalogrecept } from './receptkatalog'
import type { Matprodukt, Ratt, Recept, Skafferiratt } from '@/lib/typer'

const pase = (id: string, namn: string, extra: Partial<Matprodukt> = {}): Matprodukt =>
  ({
    id,
    marke: 'Testmat',
    namn,
    andra_namn: [],
    svenskt_namn: null,
    maltid: 'lunch_middag',
    vikt_torr_g: 120,
    portioner: 1,
    kcal: 500,
    protein_g: 20,
    vegetarisk: true,
    vegansk: true,
    glutenfri: true,
    laktosfri: true,
    allergener: [],
    fler_allergener: [],
    spar: [],
    ...extra,
  }) as Matprodukt
const ratt = (id: string, namn: string, matprodukt_id: string | null = null): Ratt => ({ id, namn, matprodukt_id, ansvarig: null, klart: false })

const kallor = (extra: Partial<Kallor> = {}): Kallor => ({
  pasar: [
    pase('p-gryta', 'Reindeer Stew', { svenskt_namn: 'Rengryta' }),
    pase('p-pasta', 'Pasta Bolognese', { svenskt_namn: 'Pasta med köttfärssås', glutenfri: false, allergener: ['gluten'] }),
    pase('p-gryta2', 'Hearty Stew', { svenskt_namn: 'Gryta med nötkött' }),
    pase('p-musli', 'Fruit Muesli', { svenskt_namn: 'Fruktmüsli', maltid: 'frukost' }),
  ],
  ratter: [ratt('r-pannkaka', 'Pannkakor'), ratt('r-pase', 'Testmat Reindeer Stew', 'p-gryta')],
  recept: [{ id: 'rec-gryta', namn: 'Linsgryta' } as Recept],
  katalogrecept: [{ id: 'kat-gryta', namn: 'Bönsgryta' } as Katalogrecept],
  ratterHemma: [{ id: 'h-gryta', namn: 'Mammas gryta' } as Skafferiratt],
  hemma: new Map([['p-gryta2', 2]]),
  favoriter: new Set(['p-musli']),
  senast: ['p-pasta', 'p-musli'],
  behov: [{ namn: 'Oscar', vegetarisk: false, vegansk: false, utan: ['gluten'] }],
  maltid: 'middag',
  ...extra,
})

describe('forslag', () => {
  it('har alltid det man skrivit först, som en ny egen rätt', () => {
    const f = forslag('Gryta', kallor())
    expect(f[0]).toEqual({ typ: 'fritext', nyckel: 'fritext', namn: 'Gryta' })
    expect(forslag('pannkaka med sylt', kallor())[0]).toMatchObject({ namn: 'Pannkaka med sylt' })
    expect(forslag('  ', kallor())).toEqual([])
  })

  it('använder turens egna rätt när namnet redan finns', () => {
    expect(forslag('pannkakor', kallor())[0]).toMatchObject({ typ: 'egen', ratt: { id: 'r-pannkaka' } })
    expect(forslag('pannkakor', kallor()).filter((f) => f.typ === 'egen')).toHaveLength(1)
  })

  it('tar hemma, egna rätter, påsar och recept i den ordningen', () => {
    expect(forslag('gryta', kallor()).map((f) => f.typ)).toEqual(['fritext', 'hemma', 'pase', 'pase', 'recept', 'katalogrecept'])
  })

  it('ställer påsen man har hemma först och hittar svenska namn', () => {
    const pasar = forslag('gryta', kallor()).filter((f) => f.typ === 'pase')
    expect(pasar.map((f) => (f.typ === 'pase' ? f.pase.id : ''))).toEqual(['p-gryta2', 'p-gryta'])
    expect(pasar[0]).toMatchObject({ hemma: 2 })
  })

  it('ställer det som inte passar sist, med namnen, och påsar för måltiden före andra', () => {
    const f = forslag('a', kallor())
    const pasar = f.flatMap((x) => (x.typ === 'pase' ? [x] : []))
    expect(pasar.at(-1)).toMatchObject({ pase: { id: 'p-pasta' }, passarInte: ['Oscar'] })
    // Müslin är frukost och kommer efter middagspåsarna som passar.
    expect(pasar.findIndex((x) => x.pase.id === 'p-musli')).toBeGreaterThan(pasar.findIndex((x) => x.pase.id === 'p-gryta'))
    expect(passarInteText(['Oscar', 'Adde'])).toBe('Passar inte Oscar och Adde')
    expect(passarInteText([])).toBeNull()
  })
})

describe('forslagUtanSok', () => {
  it('visar hemma, turens egna rätter, favoriter och senast använda, varje sak en gång', () => {
    const g = forslagUtanSok(kallor())
    expect(g.map((x) => [x.rubrik, x.forslag.map((f) => f.nyckel)])).toEqual([
      ['Mitt skafferi', ['hemma:h-gryta', 'pase:p-gryta2']],
      ['Turens egna rätter', ['egen:r-pannkaka']],
      ['Favoriter', ['pase:p-musli']],
      ['Senast använda', ['pase:p-pasta']],
    ])
  })
})

describe('hjälparna', () => {
  it('räknar hur väl en text passar', () => {
    expect(traffpoang('Gryta', 'gryta')).toBe(5)
    expect(traffpoang('Gryta med nötkött', 'gryta')).toBe(4)
    expect(traffpoang('Linsgryta', 'gryta')).toBe(3)
    expect(traffpoang('Grytbitar', 'gryt')).toBe(2)
    expect(traffpoang('Mammas gryta', 'gryta')).toBe(1)
    expect(traffpoang('Pasta', 'gryta')).toBe(0)
  })

  it('hittar en egen rätt med samma namn, men aldrig en påse', () => {
    expect(rattMedNamn([ratt('a', 'Gröt'), ratt('b', 'Testmat Gröt', 'p')], ' gröt ')?.id).toBe('a')
    expect(rattMedNamn([ratt('b', 'Gröt', 'p')], 'gröt')).toBeUndefined()
  })

  it('säger hur många portioner och vilka som inte får något', () => {
    const personer = [
      { id: 'o', namn: 'Oscar' },
      { id: 'a', namn: 'Adde' },
      { id: 'm', namn: 'Mammuri' },
    ]
    expect(portionstext(['o', 'a', 'm'], personer)).toBe('3 portioner')
    expect(portionstext(['o'], personer)).toBe('1 portion. Adde och Mammuri får inget här.')
    expect(portionstext([], personer)).toBe('Ingen äter. Välj minst en.')
  })
})

const bullens = {
  id: 'v-bullens',
  marke: 'Bullens',
  namn: 'Pilsnerkorv 455 g',
  kategori: 'korv_chark',
  forpackning_g: 455,
  portion_g: null,
  kcal_per_100g: 200,
  protein_per_100g: 10,
  vegetarisk: false,
  vegansk: false,
  glutenfri: true,
  laktosfri: true,
  allergener: [],
  fler_allergener: [],
  spar: [],
  sort: null,
} as Katalogforslag

describe('filtren i Lägg till', () => {
  it('tar med butiksvarorna sist i Alla och hittar Bullens', () => {
    const f = forslag('bullens', kallor({ butiksvaror: [bullens] }))
    expect(f.map((x) => x.nyckel)).toEqual(['fritext', 'butik:v-bullens'])
  })

  it('har fritexten först utan filter och sist i filtren', () => {
    const f = forslag('gryta', kallor({ butiksvaror: [] }))
    expect(forslagIFlik(f, 'alla')[0].typ).toBe('fritext')
    expect(forslagIFlik(f, 'recept').map((x) => x.typ)).toEqual(['recept', 'katalogrecept', 'fritext'])
    expect(forslagIFlik(f, 'pasar').map((x) => x.typ)).toEqual(['pase', 'pase', 'fritext'])
    // I skafferiet: rätten hemma och påsen man har två av.
    expect(forslagIFlik(f, 'skafferi').map((x) => x.nyckel)).toEqual(['hemma:h-gryta', 'pase:p-gryta2', 'fritext'])
  })

  it('räknar träffarna per flik utan fritexten', () => {
    expect(antalIFlikar(forslag('gryta', kallor()))).toEqual({ alla: 5, recept: 2, pasar: 2, skafferi: 2 })
    // Butiksvarorna har inget eget filter, men räknas och visas när inget filter är valt.
    expect(antalIFlikar(forslag('bullens', kallor({ butiksvaror: [bullens] })))).toEqual({ alla: 1, recept: 0, pasar: 0, skafferi: 0 })
    const f = forslag('bullens', kallor({ butiksvaror: [bullens] }))
    expect(forslagIFlik(f, 'alla').map((x) => x.nyckel)).toContain('butik:v-bullens')
    expect(forslagIFlik(f, 'pasar').map((x) => x.nyckel)).not.toContain('butik:v-bullens')
  })

  it('visar recept i bokstavsordning och skafferiet utan sökning, och inga butiksvaror', () => {
    expect(grupperIFlik(kallor(), 'recept').map((g) => [g.rubrik, g.forslag.map((f) => f.nyckel)])).toEqual([
      ['Dina recept', ['recept:rec-gryta']],
      ['MinVandrings recept', ['katalogrecept:kat-gryta']],
    ])
    expect(grupperIFlik(kallor(), 'skafferi').map((g) => [g.rubrik, g.forslag.map((f) => f.nyckel)])).toEqual([['Mitt skafferi', ['hemma:h-gryta', 'pase:p-gryta2']]])
    expect(grupperIFlik(kallor(), 'pasar').map((g) => g.rubrik)).toEqual(['Mitt skafferi', 'Favoriter', 'Senast använda'])
  })
})

describe('en butiksvara i en måltid', () => {
  it('föreslår så många förpackningar som räcker efter portionen, annars en', () => {
    expect(forslagForpackningar(bullens, 4)).toBe(1)
    expect(forslagForpackningar({ forpackning_g: 300, portion_g: 100 }, 4)).toBe(2)
  })

  it('delar förpackningarna på ätarna i gram per portion, med kopplingen till varan', () => {
    expect(raderForButiksvara(bullens, '1', 3)).toEqual({
      ok: true,
      rader: [{ vara: 'Bullens Pilsnerkorv 455 g', mangd: 151.67, enhet: 'g', gram: 152, kcalPer100g: 200, proteinPer100g: 10, varukatalogId: 'v-bullens' }],
    })
    expect(raderForButiksvara(bullens, '0,5', 1)).toMatchObject({ ok: true, rader: [{ mangd: 227.5 }] })
    expect(raderForButiksvara(bullens, '', 3).ok).toBe(false)
    expect(raderForButiksvara(bullens, '0,2', 1).ok).toBe(false)
    expect(raderForButiksvara(bullens, '100', 1).ok).toBe(false)
    expect(raderForButiksvara(bullens, '20', 1).ok).toBe(false)
  })
})

describe('standardBarare', () => {
  it('låter var och en bära sin egen påse när flera äter, annars bär den som lägger till', () => {
    expect(standardBarare({ typ: 'pase' }, 3, 'jag')).toBe(ALLA_DELAR)
    expect(standardBarare({ typ: 'pase' }, 1, 'jag')).toBe('jag')
    expect(standardBarare({ typ: 'fritext' }, 3, 'jag')).toBe('jag')
    expect(standardBarare({ typ: 'recept' }, 3, 'jag')).toBe('jag')
  })
})
