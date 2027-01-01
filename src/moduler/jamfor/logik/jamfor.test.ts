import { describe, expect, it } from 'vitest'
import { bastaKolumner, borjaMed, egnaAvSorten, egnaVikter, ersatt, forslagAttJamfora, INTE_ANGETT, lasVal, laggTill, MAX_JAMFOR, livsmedelTillSak, naringsjamforelse, paseTillSak, pasrader, produktrader, produktTillSak, sammaSort, taBort, varaTillSak, type Jamforsak } from './jamfor'
import type { Katalogprodukt, Matprodukt } from '@/lib/typer'

const produkt = (id: string, andra: Partial<Katalogprodukt> = {}): Katalogprodukt => ({
  id,
  marke: 'Hilleberg',
  modell: `Modell ${id}`,
  version: null,
  kategori: 'talt',
  underkategori: 'talt',
  packvikt_g: 1500,
  kontrollerad: null,
  granskad: null,
  kalla_typ: 'tillverkare',
  minvikt_g: null,
  pris_sek_ca: null,
  kalla: 'https://hilleberg.com',
  egenskaper: {},
  ...andra,
})

const pase = (id: string, andra: Partial<Matprodukt> = {}): Matprodukt => ({
  id,
  marke: 'Real Turmat',
  namn: `Påse ${id}`,
  andra_namn: [],
  svenskt_namn: null,
  maltid: 'lunch_middag',
  torkning: 'frystorkad',
  vikt_torr_g: 100,
  portioner: 1,
  kcal: 500,
  protein_g: 20,
  fett_g: null,
  kolhydrater_g: null,
  vatten_ml: 350,
  tillagning_vatten: 'varmt',
  tillagning_min: 8,
  vegetarisk: null,
  vegansk: null,
  glutenfri: null,
  laktosfri: null,
  allergener: [],
  fler_allergener: [],
  spar: null,
  pris_sek_ca: null,
  pris_kalla: null,
  kalla: 'https://realturmat.no',
  kontrollerad: null,
  ...andra,
})

const talt = (id: string) => produktTillSak(produkt(id))
const sovsack = (id: string) => produktTillSak(produkt(id, { kategori: 'sova', underkategori: 'sovsack' }))
const pasen = (id: string) => paseTillSak(pase(id))

describe('vilka saker får jämföras', () => {
  it('jämför samma kategori och underkategori, och påsar med påsar', () => {
    expect(sammaSort(talt('a').sort, talt('b').sort)).toBe(true)
    expect(sammaSort(pasen('a').sort, pasen('b').sort)).toBe(true)
    expect(sammaSort(talt('a').sort, sovsack('b').sort)).toBe(false)
    expect(sammaSort(talt('a').sort, pasen('b').sort)).toBe(false)
  })

  it('lägger till en sak av samma sort', () => {
    const svar = laggTill([talt('a')], talt('b'))
    expect(svar).toEqual({ typ: 'tillagd', val: [talt('a'), talt('b')] })
  })

  it('säger till om en annan sort, utan att något försvinner', () => {
    const svar = laggTill([talt('a')], sovsack('b'))
    expect(svar.typ).toBe('annan_sort')
    if (svar.typ === 'annan_sort') expect(svar.text).toContain('Du jämför tält')
  })

  it('lägger inte till samma sak två gånger', () => {
    expect(laggTill([talt('a')], talt('a'))).toEqual({ typ: 'finns' })
  })

  it('säger att valet är fullt när tre redan är valda', () => {
    expect(laggTill([talt('a'), talt('b')], talt('c')).typ).toBe('tillagd')
    expect(laggTill([talt('a'), talt('b'), talt('c')], talt('d'))).toEqual({ typ: 'fullt' })
  })
})

describe('ett tredje val', () => {
  it('ersätter den man väljer, på samma plats', () => {
    expect(ersatt([talt('a'), talt('b')], 'a', talt('c')).map((s) => s.id)).toEqual(['c', 'b'])
    expect(ersatt([talt('a'), talt('b')], 'b', talt('c')).map((s) => s.id)).toEqual(['a', 'c'])
  })

  it('ändrar ingenting om den nya redan är vald eller är av en annan sort', () => {
    expect(ersatt([talt('a'), talt('b')], 'a', talt('b')).map((s) => s.id)).toEqual(['a', 'b'])
    expect(ersatt([talt('a'), talt('b')], 'a', sovsack('c')).map((s) => s.id)).toEqual(['a', 'b'])
  })

  it('tar bort en sak', () => {
    expect(taBort([talt('a'), talt('b')], 'a').map((s) => s.id)).toEqual(['b'])
  })
})

describe('borjaMed (Jämför i en saks vy)', () => {
  const kok: Jamforsak = { id: 'k', namn: 'Brännare', sort: { typ: 'produkt', kategori: 'kok', underkategori: 'brannare' } }

  it('börjar med saken, och lägger till den när en av samma sort redan är vald', () => {
    expect(borjaMed([], talt('a'))).toEqual([talt('a')])
    expect(borjaMed([talt('a')], talt('b'))).toEqual([talt('a'), talt('b')])
  })
  it('behåller valet när saken redan är med', () => {
    expect(borjaMed([talt('a'), talt('b')], talt('b'))).toEqual([talt('a'), talt('b')])
  })
  it('börjar om med saken när det valda är av en annan sort eller tre redan är valda', () => {
    expect(borjaMed([talt('a')], kok)).toEqual([kok])
    expect(borjaMed([talt('a'), talt('b'), talt('c')], talt('d'))).toEqual([talt('d')])
  })
})

describe('egnaAvSorten', () => {
  const sort = talt('a').sort
  const rad = (id: string, vikt_g: number | null = 1500, andra: Partial<Katalogprodukt> = {}) => ({ vikt_g, produkter: produkt(id, andra) })

  it('visar ens egna av samma sort, utan de valda, varje produkt en gång och i bokstavsordning', () => {
    const rader = [rad('c'), rad('b', 1400), rad('b', 1600), rad('a'), rad('k', 80, { kategori: 'kok', underkategori: 'brannare' }), { vikt_g: 200, produkter: null }]
    expect(egnaAvSorten(rader, sort, ['a'], '').map((e) => [e.produkt.id, e.vikt_g])).toEqual([['b', 1400], ['c', 1500]])
  })
  it('följer sökningen på märke och modell', () => {
    expect(egnaAvSorten([rad('b'), rad('c')], sort, [], 'hilleberg c').map((e) => e.produkt.id)).toEqual(['c'])
  })
})

describe('lasVal', () => {
  it('läser ett sparat val', () => {
    const val: Jamforsak[] = [talt('a'), talt('b')]
    expect(lasVal(JSON.stringify(val))).toEqual(val)
  })

  it('ger ett tomt val för det som inte går att läsa', () => {
    expect(lasVal(null)).toEqual([])
    expect(lasVal('inte json')).toEqual([])
    expect(lasVal('{"id":"a"}')).toEqual([])
    expect(lasVal('[{"id":"a","namn":"A","sort":{"typ":"bil"}}]')).toEqual([])
  })

  it('ger ett tomt val när de två inte hör ihop', () => {
    expect(lasVal(JSON.stringify([talt('a'), sovsack('b')]))).toEqual([])
    expect(lasVal(JSON.stringify([talt('a'), talt('a')]))).toEqual([])
  })

  it('läser högst två', () => {
    expect(lasVal(JSON.stringify([talt('a'), talt('b'), talt('c'), talt('d')]))).toHaveLength(MAX_JAMFOR)
    expect(lasVal(JSON.stringify([talt('a'), talt('b'), talt('a')]))).toEqual([])
    expect(lasVal(JSON.stringify([talt('a'), talt('b'), sovsack('c')]))).toEqual([])
  })
})

describe('bastaKolumner', () => {
  it('väljer lägst eller högst', () => {
    expect(bastaKolumner([900, 1200, 1000], 'lagst')).toEqual([0])
    expect(bastaKolumner([900, 1200, 1000], 'hogst')).toEqual([1])
  })

  it('är tomt när värdena är lika eller ett saknas', () => {
    expect(bastaKolumner([900, 900], 'lagst')).toEqual([])
    expect(bastaKolumner([null, 900, 1200], 'lagst')).toEqual([])
  })

  it('ger alla som delar det bästa värdet', () => {
    expect(bastaKolumner([900, 1200, 900], 'lagst')).toEqual([0, 2])
  })
})

describe('produktrader', () => {
  it('visar vikt först, sedan pris och egenskaperna i underkategorins ordning', () => {
    const rader = produktrader(
      [produkt('a', { packvikt_g: 1700, pris_sek_ca: 7000, egenskaper: { personer: 1, konstruktion: 'tunnel' } }),
      produkt('b', { packvikt_g: 1300, egenskaper: { personer: 2, sasong: 3 } })],
    )
    expect(rader.map((r) => r.etikett)).toEqual(['Vikt', 'Pris', 'Personer', 'Säsonger', 'Konstruktion'])
    expect(rader[0].basta).toEqual({ kolumner: [1], marke: 'Lättast' })
    expect(rader[1].varden).toEqual([`${(7000).toLocaleString('sv-SE')} kr`, INTE_ANGETT])
    expect(rader.find((r) => r.etikett === 'Säsonger')?.varden[0]).toBe(INTE_ANGETT)
  })

  it('visar inte pris när ingen har pris, och markerar lika rader', () => {
    const rader = produktrader([produkt('a', { egenskaper: { personer: 2 } }), produkt('b', { egenskaper: { personer: 2 } })])
    expect(rader.map((r) => r.etikett)).toEqual(['Vikt', 'Personer'])
    expect(rader.every((r) => r.lika)).toBe(true)
    expect(rader[0].basta).toBeNull()
  })
})

describe('tre saker', () => {
  it('ger ett värde per kolumn, och raden är lika bara när alla är det', () => {
    const rader = produktrader([
      produkt('a', { packvikt_g: 1700, egenskaper: { personer: 2 } }),
      produkt('b', { packvikt_g: 1300, egenskaper: { personer: 2 } }),
      produkt('c', { packvikt_g: 1300, egenskaper: { personer: 1 } }),
    ])
    expect(rader[0].basta).toEqual({ kolumner: [1, 2], marke: 'Lättast' })
    expect(rader[1].varden).toHaveLength(3)
    expect(rader[1].lika).toBe(false)
  })

  it('utser ingen lättast när en av vikterna saknas', () => {
    expect(produktrader([produkt('a', { packvikt_g: 1700 }), produkt('b', { packvikt_g: 1300 }), produkt('c', { packvikt_g: null })])[0].basta).toBeNull()
  })
})

describe('forslagAttJamfora', () => {
  const egen = (id: string, vikt_g: number | null) => ({ sak: talt(id), vikt_g })
  const ids = (egna: Parameters<typeof forslagAttJamfora>[2]) => forslagAttJamfora(talt('a'), 1500, egna).map((f) => f.sak.id)

  it('ger de två som ligger närmast i vikt, och de utan vikt sist', () => {
    expect(ids([egen('a', 1500), egen('b', 3000), egen('c', 1600), egen('d', null), egen('e', 1300)])).toEqual(['c', 'e'])
    expect(ids([egen('d', null), egen('b', 3000)])).toEqual(['b', 'd'])
  })
  it('hoppar över saken själv, andra sorter och samma produkt två gånger', () => {
    expect(ids([egen('a', 1400), egen('b', 1600), egen('b', 1700), { sak: sovsack('s'), vikt_g: 1500 }])).toEqual(['b'])
    expect(ids([])).toEqual([])
  })
})

describe('pasrader', () => {
  it('visar raderna i ordning och vem som är lättast och har mest energi', () => {
    const rader = pasrader([pase('a', { vikt_torr_g: 120, kcal: 600 }), pase('b', { vikt_torr_g: 100, kcal: 450, allergener: null, protein_g: null })])
    expect(rader.map((r) => r.etikett)).toEqual(['Vikt', 'Energi', 'Kcal per 100 g', 'Protein', 'Vatten', 'Allergener'])
    expect(rader[0].basta).toEqual({ kolumner: [1], marke: 'Lättast' })
    expect(rader[2].basta).toEqual({ kolumner: [0], marke: 'Mest energi' })
    expect(rader[3].varden[1]).toBe(INTE_ANGETT)
    expect(rader[5].varden).toEqual(['Ingen av de 14 allergenerna', INTE_ANGETT])
    expect(rader[4].lika).toBe(true)
  })

  it('visar Inget vatten för påsar som inte tillagas med vatten', () => {
    expect(pasrader([pase('a', { tillagning_vatten: 'inget', vatten_ml: null }), pase('b')])[4].varden[0]).toBe('Inget')
  })
})

describe('butiksvaror och livsmedel', () => {
  const vara = varaTillSak({ id: 'v1', marke: 'Pågen', namn: 'Gifflar' })
  const livsmedel = livsmedelTillSak({ nummer: 702, namn: 'Havregryn' })

  it('jämförs bara med samma sort', () => {
    expect(vara).toEqual({ id: 'v1', namn: 'Pågen Gifflar', sort: { typ: 'vara' } })
    expect(livsmedel.id).toBe('702')
    expect(sammaSort(vara.sort, varaTillSak({ id: 'v2', marke: 'A', namn: 'B' }).sort)).toBe(true)
    expect(sammaSort(vara.sort, livsmedel.sort)).toBe(false)
    expect(sammaSort(vara.sort, pasen('p').sort)).toBe(false)
    const svar = laggTill([vara], livsmedel)
    expect(svar.typ).toBe('annan_sort')
    if (svar.typ === 'annan_sort') expect(svar.text).toContain('Du jämför butiksvaror')
    expect(lasVal(JSON.stringify([vara, varaTillSak({ id: 'v2', marke: 'A', namn: 'B' })]))).toHaveLength(2)
  })

  it('visar näringen per 100 g, mest energi och mest protein, och hoppar över det ingen har', () => {
    const tom = { kcal: null, protein: null, fett: null, kolhydrater: null, fiber: null, socker: null, salt: null, vatten: null }
    const rader = naringsjamforelse([
      { naring: { ...tom, kcal: 370, protein: 13, fett: 7 }, allergener: ['gluten'], fler_allergener: ['baljvaxter'] },
      { naring: { ...tom, kcal: 420, protein: 9 }, allergener: null, fler_allergener: null },
    ])
    expect(rader.map((r) => r.etikett)).toEqual(['Energi per 100 g', 'Protein per 100 g', 'Fett per 100 g', 'Allergener'])
    expect(rader[0].basta).toEqual({ kolumner: [1], marke: 'Mest energi' })
    expect(rader[1].basta).toEqual({ kolumner: [0], marke: 'Mest protein' })
    expect(rader[2].varden[1]).toBe(INTE_ANGETT)
    expect(rader[3].varden).toEqual(['Gluten och baljväxter', INTE_ANGETT])
  })
})

describe('ens egen vikt i jämförelsen', () => {
  const tungt = produkt('a', { packvikt_g: 3750 })
  const latt = produkt('b', { packvikt_g: 2270 })
  const produkter = new Map([tungt, latt].map((p) => [p.id, p]))

  it('går före katalogens och avgör vilken som är lättast', () => {
    const [vikt] = produktrader([tungt, latt], egnaVikter([{ produkt_id: 'a', vikt_g: 1980 }, { produkt_id: 'b', vikt_g: 2270 }], produkter))
    expect(vikt.varden).toEqual(['1,98 kg, din vikt', '2,27 kg'])
    expect(vikt.basta).toEqual({ kolumner: [0], marke: 'Lättast' })
  })

  it('används inte när den saknas, är katalogens eller skiljer sig mellan flera egna', () => {
    expect(egnaVikter([{ produkt_id: 'a', vikt_g: null }, { produkt_id: 'b', vikt_g: 2270 }], produkter).size).toBe(0)
    expect(egnaVikter([{ produkt_id: 'a', vikt_g: 3750 }, { produkt_id: 'a', vikt_g: 1999 }], produkter).get('a')).toBe(1999)
    expect(egnaVikter([{ produkt_id: 'a', vikt_g: 1999 }, { produkt_id: 'a', vikt_g: 2100 }], produkter).has('a')).toBe(false)
  })

  it('fyller i en vikt som katalogen saknar', () => {
    const utan = produkt('c', { packvikt_g: null })
    expect(egnaVikter([{ produkt_id: 'c', vikt_g: 900 }], new Map([[utan.id, utan]])).get('c')).toBe(900)
  })
})
