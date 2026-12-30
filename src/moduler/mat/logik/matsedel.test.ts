import { describe, expect, it } from 'vitest'
import type { Kostinfo } from './kost'
import { handlingslista, matviktPerBarare } from './handlingslista'
import { matdagar, type Matdata } from './mat'
import {
  raderForPerson,
  kortaNamn,
  atartext,
  atarvisning,
  tolkaVisa,
  dagsstatus,
  grannmaltid,
  dagtext,
  knappdatum,
  kortDatum,
  kolumnstatus,
  tomTur,
  radkost,
  tolkaDagvy,
  tolkaDagtext,
  kortnamn,
  kostlage,
  rutinnehall,
  rutnyckel,
  saknarMat,
  statusdelar,
  tolkaRutnyckel,
  turkost,
  varningarForRad,
  type Personbehov,
  type Rattuppslag,
  type Underlag,
} from './matsedel'
import type { Maltid, Maltidsrad, Matatare, Matprodukt, Ratt, Turmatrad } from '@/lib/typer'

// Exempelturen: Oscar (glutenfri), Adde, Ebba och Mammuri.
const personer = [
  { id: 'o', namn: 'Oscar' },
  { id: 'a', namn: 'Adde' },
  { id: 'e', namn: 'Ebba' },
  { id: 'm', namn: 'Mammuri' },
]
const ids = personer.map((p) => p.id)
const ratt = (id: string, namn: string, matprodukt_id: string | null = null): Ratt => ({ id, namn, matprodukt_id, ansvarig: null, klart: false })
const pase = (id: string, namn: string, glutenfri: boolean | null): Matprodukt =>
  ({ id, marke: 'Test', namn, portioner: 1, vikt_torr_g: 100, kcal: 500, protein_g: 20, vegetarisk: true, vegansk: true, laktosfri: true, glutenfri, allergener: glutenfri === false ? ['gluten'] : glutenfri === null ? null : [], spar: [] }) as unknown as Matprodukt

const pasar = new Map([
  ['p-curry', pase('p-curry', 'Asian Curry (Standard, 115 g)', false)],
  ['p-risotto', pase('p-risotto', 'Creamy risotto', true)],
])
const allaRatter = [ratt('curry', 'Test Asian Curry', 'p-curry'), ratt('risotto', 'Test Creamy risotto', 'p-risotto'), ratt('soppa', 'Linssoppa'), ratt('ris', 'Ris'), ratt('gryta', 'Linsgryta'), ratt('egen', 'Gröt')]
const uppslag: Rattuppslag = { ratter: new Map(allaRatter.map((r) => [r.id, r])), pasar }
const oscar: Personbehov = { deltagare_id: 'o', namn: 'Oscar', vegetarisk: false, vegansk: false, utan: ['gluten'] }

let n = 0
function rader(dag: number, maltid: Maltid, ...delar: [rattId: string, atare: string[], barsAv?: string][]): { maltider: Maltidsrad[]; atare: Matatare[] } {
  const maltider: Maltidsrad[] = []
  const atare: Matatare[] = []
  for (const [ratt_id, vilka, bars_av] of delar) {
    const id = `rad-${n++}`
    maltider.push({ id, dag, maltid, ratt_id, sortering: 0, bars_av: bars_av ?? null })
    for (const deltagare_id of vilka) atare.push({ maltid_id: id, deltagare_id })
  }
  return { maltider, atare }
}
const korta = kortaNamn(personer)
const rutan = (r: ReturnType<typeof rader>, visa: string | null = null) => rutinnehall(r.maltider, uppslag, r.atare, ids, { korta, visa })
const underlag = (...r: ReturnType<typeof rader>[]): Underlag => ({ maltider: r.flatMap((x) => x.maltider), atare: r.flatMap((x) => x.atare), uppslag, behov: [oscar], personer })

describe('rutinnehall', () => {
  const kort = (r: ReturnType<typeof rutan>) => r.rader.map((x) => ({ text: x.text, atare: x.atare, barare: x.barare, utan: x.utanBarare }))

  it('visar en rad per rätt med bäraren, flest portioner först, utan märke och förpackning', () => {
    const r = rutan(rader(1, 'lunch', ['soppa', ['o'], 'o'], ['curry', ['a', 'e'], 'a']))
    expect(kort(r)).toEqual([
      { text: 'Asian Curry', atare: 'A, E', barare: ['a'], utan: false },
      { text: 'Linssoppa', atare: 'O', barare: ['o'], utan: false },
    ])
    expect(r.fler).toBe(0)
  })

  it('slår inte ihop två rätter till samma personer', () => {
    expect(kort(rutan(rader(3, 'middag', ['ris', []], ['gryta', []])))).toEqual([
      { text: 'Ris', atare: 'Alla', barare: [], utan: true },
      { text: 'Linsgryta', atare: 'Alla', barare: [], utan: true },
    ])
  })

  it('säger "Alla, 3 var" när samma rätt ligger flera gånger till alla', () => {
    expect(rutan(rader(1, 'frukost', ['egen', []], ['egen', []], ['egen', []])).rader[0]).toMatchObject({ text: 'Gröt', atare: 'Alla, 3 var', portioner: 12 })
    expect(rutan(rader(1, 'frukost', ['egen', ['o', 'e']], ['egen', ['o', 'e']])).rader[0]).toMatchObject({ atare: 'O, E, 2 var', portioner: 4 })
    // Olika många per person: bara vilka som äter.
    expect(rutan(rader(1, 'frukost', ['egen', ['o', 'e', 'a']], ['egen', ['o']])).rader[0]).toMatchObject({ atare: '3 av 4', portioner: 4 })
  })

  it('ställer den valda personens rätter först och tonar ner de andra', () => {
    const r = rutan(rader(1, 'lunch', ['curry', ['a', 'e']], ['soppa', ['m']]), 'm')
    expect(r.rader.map((x) => [x.text, x.nedtonad])).toEqual([
      ['Linssoppa', false],
      ['Asian Curry', true],
    ])
    expect(rutan(rader(1, 'lunch', ['curry', ['a', 'e']], ['soppa', ['m']])).rader.every((x) => !x.nedtonad)).toBe(true)
  })

  it('visar fyra rätter, och vid fem tre och hur många till', () => {
    const fyra = rutan(rader(2, 'middag', ['curry', ['o']], ['risotto', ['a']], ['soppa', ['e']], ['gryta', ['m']]))
    expect(fyra.rader).toHaveLength(4)
    expect(fyra.fler).toBe(0)
    const fem = rutan(rader(2, 'middag', ['curry', ['o']], ['risotto', ['a']], ['soppa', ['e']], ['gryta', ['m']], ['ris', []]))
    expect(fem.rader.map((x) => x.text)).toEqual(['Ris', 'Asian Curry', 'Creamy risotto'])
    expect(fem.fler).toBe(2)
    expect(fem.alla).toHaveLength(5)
  })

  it('visar märket när två påsar i måltiden heter likadant', () => {
    const tva = { ...uppslag, pasar: new Map([...pasar, ['p-curry2', { ...pasar.get('p-curry')!, id: 'p-curry2', marke: 'Annat märke' }]]), ratter: new Map([...uppslag.ratter, ['curry2', ratt('curry2', 'Annat märke Asian Curry', 'p-curry2')]]) }
    const r = rader(1, 'lunch', ['curry', ['o']], ['curry2', ['a']], ['soppa', ['e']])
    const ruta = rutinnehall(r.maltider, tva, r.atare, ids, { korta })
    expect(ruta.rader.map((x) => [x.text, x.marke])).toEqual([
      ['Asian Curry', 'Test'],
      ['Asian Curry', 'Annat märke'],
      ['Linssoppa', null],
    ])
  })

  it('kortar bara påsarnas namn, så att Gryta och Gryta (2) går att skilja åt', () => {
    expect(kortnamn(ratt('x', 'Test Asian Curry', 'p-curry'), pasar)).toBe('Asian Curry')
    expect(kortnamn(ratt('x', 'Gryta (2)'), pasar)).toBe('Gryta (2)')
    // Det svenska namnet går före originalnamnet.
    const svensk = new Map([['p-curry', { ...pasar.get('p-curry')!, svenskt_namn: 'Asiatisk curry' }]])
    expect(kortnamn(ratt('x', 'Test Asian Curry', 'p-curry'), svensk)).toBe('Asiatisk curry')
  })
})

describe('täckningen', () => {
  it('säger vem som saknar mat när andra har det', () => {
    const r = rader(2, 'lunch', ['risotto', ['o', 'a', 'e']])
    expect(saknarMat('lunch', r.maltider, r.atare, ids)).toEqual(['m'])
    expect(saknarMat('mellanmal', r.maltider, r.atare, ids)).toEqual([])
    expect(saknarMat('lunch', [], [], ids)).toEqual([])
    const reserv = rader(-1, 'lunch', ['risotto', ['o']])
    expect(saknarMat('lunch', reserv.maltider, reserv.atare, ids)).toEqual([])
  })

  it('visar bara raderna där jag äter', () => {
    const r = rader(1, 'lunch', ['curry', ['a']], ['soppa', ['o']], ['ris', []])
    expect(raderForPerson(r.maltider, r.atare, ids, 'o').map((x) => x.ratt_id)).toEqual(['soppa', 'ris'])
  })
})

describe('kostvarningen', () => {
  it('följer den som äter, inte den som bär', () => {
    const andra = rader(1, 'lunch', ['curry', ['a', 'e'], 'o'])
    expect(varningarForRad(andra.maltider[0], uppslag, [oscar], andra.atare, ids)).toEqual([])
    const egen = rader(1, 'lunch', ['curry', ['o'], 'a'])
    expect(kostlage(varningarForRad(egen.maltider[0], uppslag, [oscar], egen.atare, ids))).toBe('passar-inte')
  })

  it('ger samma varningar när en äter som när alla äter', () => {
    const okand = new Map([...pasar, ['p-okand', pase('p-okand', 'Okänd', null)]])
    const u: Rattuppslag = { ratter: new Map([['okand', ratt('okand', 'Okänd', 'p-okand')]]), pasar: okand }
    const ensam = rader(1, 'lunch', ['okand', ['o']])
    const alla = rader(1, 'lunch', ['okand', []])
    expect(kostlage(varningarForRad(alla.maltider[0], u, [oscar], alla.atare, ids))).toBe('gluten')
    expect(varningarForRad(ensam.maltider[0], u, [oscar], ensam.atare, ids)).toEqual(varningarForRad(alla.maltider[0], u, [oscar], alla.atare, ids))
  })

  it('skiljer på okänt, spår och det som inte passar', () => {
    expect(kostlage([{ text: 'Okänt om den är glutenfri, gäller Oscar', okand: true }])).toBe('gluten')
    expect(kostlage([{ text: 'Kan innehålla spår av gluten, gäller Oscar', okand: true, spar: 'finns' }])).toBe('spar')
    expect(kostlage([{ text: 'Kan innehålla spår av gluten (uppgift saknas), gäller Oscar', okand: true, spar: 'okant' }])).toBe('okant-spar')
    expect(kostlage([{ text: 'Okänt om den är vegansk, gäller Ebba', okand: true }])).toBe('okand')
    expect(kostlage([])).toBeNull()
  })
})

describe('statusen', () => {
  const [dag1, dag2, reserv] = matdagar(2, 1)
  const fullDag = (dag: number) => [rader(dag, 'frukost', ['risotto', []]), rader(dag, 'lunch', ['risotto', []]), rader(dag, 'middag', ['risotto', []])]
  const inget = { attKopa: 0, utanBarare: 0, egnaKostbehovSaknas: false }

  it('är klar när alla har mat, också utan mellanmål', () => {
    expect(dagsstatus(dag1, underlag(...fullDag(1)))).toEqual({ klar: true, text: 'Alla har mat' })
  })

  it('säger det viktigaste som saknas', () => {
    const utanLunch = fullDag(1).filter((r) => r.maltider[0].maltid !== 'lunch')
    expect(dagsstatus(dag1, underlag(...utanLunch)).text).toBe('Lunch tom')
    expect(dagsstatus(dag1, underlag(...utanLunch, rader(1, 'lunch', ['risotto', ['o', 'a', 'e']]))).text).toBe('1 saknar mat')
    expect(dagsstatus(dag1, underlag(...utanLunch, rader(1, 'lunch', ['curry', []]))).text).toBe('Passar inte Oscar')
    // Okänt innehåll står inte vid dagen, bara i statusraden och i den öppnade rätten.
    const okand = { ...pase('p-okand', 'Okänd', null), id: 'p-okand' }
    const u = underlag(...utanLunch, rader(1, 'lunch', ['okand', []]))
    const medOkand = { ...u, uppslag: { ratter: new Map([...uppslag.ratter, ['okand', ratt('okand', 'Okänd', 'p-okand')]]), pasar: new Map([...pasar, ['p-okand', okand]]) } }
    expect(dagsstatus(dag1, medOkand)).toEqual({ klar: true, text: 'Alla har mat' })
    expect(statusdelar([dag1], medOkand, inget, () => null)[0]).toMatchObject({ text: '1 rätt med okänt gluten', mal: { typ: 'maltid', dag: 1, maltid: 'lunch', rattId: 'okand' } })
    expect(dagsstatus(dag1, underlag()).text).toBe('3 måltider tomma')
  })

  it('säger vem en rätt inte passar, och hur många när de är flera', () => {
    const ebba: Personbehov = { ...oscar, deltagare_id: 'e', namn: 'Ebba' }
    const u = underlag(...fullDag(1), rader(1, 'mellanmal', ['curry', []], ['soppa', ['o']]))
    expect(statusdelar([dag1], u, inget, () => null)[0].text).toBe('1 rätt passar inte Oscar')
    expect(statusdelar([dag1], { ...u, behov: [oscar, ebba] }, inget, () => null)[0].text).toBe('1 rätt passar inte 2 personer')
    expect(dagsstatus(dag1, { ...u, behov: [oscar, ebba] }).text).toBe('Passar inte 2 personer')
  })

  it('samlar det som behöver göras, med var det löses', () => {
    const lunch2 = fullDag(2).filter((r) => r.maltider[0].maltid !== 'lunch')
    const u = underlag(...fullDag(1), ...lunch2, rader(2, 'lunch', ['risotto', ['o', 'a', 'e']]))
    expect(statusdelar([dag1, dag2, reserv], u, { attKopa: 5, utanBarare: 3, egnaKostbehovSaknas: true }, (d) => (d.dag === 2 ? 'lördag' : 'fredag'))).toEqual([
      { nyckel: 'saknar', text: 'Mammuri saknar lunch lördag', mal: { typ: 'maltid', dag: 2, maltid: 'lunch' } },
      { nyckel: 'barare', text: '3 rätter utan bärare', mal: { typ: 'packning' } },
      { nyckel: 'inkop', text: '5 varor kvar att köpa', mal: { typ: 'inkop' } },
      { nyckel: 'kostbehov', text: 'Ange dina kostbehov', mal: { typ: 'kostbehov' } },
    ])
  })

  it('räknar inte reservdagen, och visar inte klara dagar', () => {
    expect(statusdelar([dag1, dag2, reserv], underlag(...fullDag(1), ...fullDag(2)), inget, () => null)).toEqual([])
  })

  it('leder till den första måltiden som är tom', () => {
    expect(statusdelar([dag1, dag2], underlag(...fullDag(1)), inget, () => null)[0]).toEqual({ nyckel: 'tomma', text: 'Planera frukost dag 2', mal: { typ: 'maltid', dag: 2, maltid: 'frukost' } })
  })
})

describe('sexton påsar', () => {
  it('väger alla sexton hos bäraren, också den som finns hemma', () => {
    const r = [1, 2, 3, 4].map((dag) => rader(dag, 'frukost', ['curry', [], 'o']))
    const data: Matdata = { ratter: allaRatter, varor: [], ingredienser: [], pasar, maltider: r.flatMap((x) => x.maltider), atare: [] }
    const dagar = matdagar(4, 0)
    expect(handlingslista({ ...data, klart: [] }, dagar, ids)[0].pasar).toBe(16)
    expect(matviktPerBarare(data, dagar, ids).perBarare.get('o')).toBe(1600)
  })
})

it('kortar datumet', () => {
  expect(kortDatum('fredag 4 december')).toBe('fre 4 dec')
  expect(kortDatum('lördag 10 juli')).toBe('lör 10 juli')
  expect(kortDatum('fredag 4 december', false)).toBe('fre 4')
})

describe('dagvyn', () => {
  const [dag1, , reserv] = matdagar(2, 1)
  it('är neutral i en tur utan rätter, och säger hur många måltider det finns att planera', () => {
    const u = underlag()
    expect(tomTur(u)).toBe(true)
    expect(kolumnstatus(dag1, 'lunch', null, u)).toEqual({ ton: 'info', text: 'Tom' })
    expect(statusdelar(matdagar(7, 0), u, { attKopa: 0, utanBarare: 0, egnaKostbehovSaknas: false }, () => null)[0]).toMatchObject({ text: '21 måltider att planera', neutral: true })
  })

  it('säger läget överst i varje måltid, med problemet i första hand', () => {
    const u = underlag(rader(1, 'frukost', ['risotto', []]))
    expect(tomTur(u)).toBe(false)
    expect(kolumnstatus(dag1, 'lunch', null, u)).toEqual({ ton: 'problem', text: 'Tom' })
    expect(kolumnstatus(dag1, 'mellanmal', null, u)).toEqual({ ton: 'info', text: 'Frivilligt' })
    expect(kolumnstatus(reserv, 'lunch', null, u)).toEqual({ ton: 'info', text: 'Frivilligt' })
    // Reservdagen visar aldrig rost, inte heller när rätten inte passar eller någon saknar mat.
    const reservCurry = underlag(rader(-1, 'lunch', ['curry', ['o']]))
    expect(kolumnstatus(reserv, 'lunch', null, reservCurry)).toEqual({ ton: 'info', text: '1 rätt' })
    const delvis = underlag(rader(1, 'lunch', ['risotto', ['o']]))
    expect(kolumnstatus(dag1, 'lunch', null, delvis)).toEqual({ ton: 'problem', text: '3 saknar mat' })
    // Med en vald person gäller etiketten personen.
    expect(kolumnstatus(dag1, 'lunch', 'm', delvis)).toEqual({ ton: 'problem', text: 'Mammuri saknar mat' })
    expect(kolumnstatus(dag1, 'lunch', 'o', delvis)).toEqual({ ton: 'klar', text: 'Har mat' })
    const curry = underlag(rader(1, 'lunch', ['curry', []]))
    expect(kolumnstatus(dag1, 'lunch', null, curry)).toEqual({ ton: 'problem', text: 'Passar inte Oscar' })
    expect(kolumnstatus(dag1, 'lunch', 'a', curry)).toEqual({ ton: 'klar', text: 'Har mat' })
    const bra = underlag(rader(1, 'lunch', ['risotto', []]))
    expect(kolumnstatus(dag1, 'lunch', null, bra)).toEqual({ ton: 'klar', text: 'Alla har mat' })
    // Sex puddingar och en gröt är två rätter, som de visas.
    const mellis = underlag(rader(1, 'mellanmal', ['egen', []], ['egen', []], ['soppa', []]))
    expect(kolumnstatus(dag1, 'mellanmal', null, mellis)).toEqual({ ton: 'info', text: '2 rätter' })
  })

  it('säger vilka som äter: Alla, initialerna för en eller två, annars hur många av alla', () => {
    expect(atartext(ids, ids, korta)).toBe('Alla')
    expect(atartext(['e', 'o'], ids, korta)).toBe('O, E')
    expect(atartext(['m'], ids, korta)).toBe('M')
    expect(atartext(['o', 'a', 'e'], ids, korta)).toBe('3 av 4')
    expect(atartext(ids, ids, korta, 3)).toBe('Alla, 3 var')
    expect(atartext(['a'], ids, korta, 6)).toBe('A, 6 st')
    expect(atartext([], ids, korta)).toBe('Ingen')
    expect(knappdatum('lördag 5 december')).toBe('Lördag 5 dec')
  })

  it('ger en kort kostrad per rätt', () => {
    expect(radkost(rader(1, 'lunch', ['curry', []]).maltider, underlag(rader(1, 'lunch', ['curry', []])))).toEqual({ text: 'Passar inte Oscar', dampad: false })
    const r = rader(1, 'lunch', ['risotto', []])
    expect(radkost(r.maltider, underlag(r))).toBeNull()
  })

  it('visar okända spår dämpat i raden, i statusraden men inte vid dagen', () => {
    const okantSpar = { ...pase('p-risotto', 'Creamy risotto', true), spar: null }
    const r = rader(1, 'lunch', ['risotto', ['o']])
    const u = { ...underlag(r, rader(1, 'frukost', ['risotto', []]), rader(1, 'middag', ['risotto', []])), uppslag: { ...uppslag, pasar: new Map([['p-risotto', okantSpar]]) } }
    expect(radkost(r.maltider, u)).toEqual({ text: 'Spår okända', dampad: true })
    const dagen = matdagar(1, 0)[0]
    expect(statusdelar([dagen], u, { attKopa: 0, utanBarare: 0, egnaKostbehovSaknas: false }, () => null).map((d) => d.text)).toContain('1 rätt med okända spår')
    expect(dagsstatus(dagen, u).text).not.toContain('pår')
  })
})

describe('adressen', () => {
  const dagar = matdagar(2, 1)
  it('går fram och tillbaka, också för en reservdag', () => {
    expect(rutnyckel(-1, 'middag')).toBe('r1-middag')
    expect(tolkaRutnyckel('r1-middag', dagar)).toMatchObject({ dag: { namn: 'Reservdag 1' }, maltid: 'middag' })
    expect(tolkaRutnyckel(rutnyckel(2, 'lunch'), dagar)).toMatchObject({ dag: { dag: 2 }, maltid: 'lunch' })
    for (const fel of [null, '', '9-lunch', '1-brunch', 'lunch']) expect(tolkaRutnyckel(fel, dagar)).toBeNull()
    expect(tolkaDagtext(dagtext(-1), dagar)?.namn).toBe('Reservdag 1')
    expect(tolkaDagtext('9', dagar)).toBeNull()
    expect(tolkaDagvy('2', dagar)).toMatchObject({ dag: { dag: 2 }, maltid: null })
    expect(tolkaDagvy('r1-lunch', dagar)).toMatchObject({ dag: { namn: 'Reservdag 1' }, maltid: 'lunch' })
    expect(tolkaDagvy('9', dagar)).toBeNull()
  })

  it('bläddrar över dagsgränsen och stannar i ändarna', () => {
    expect(grannmaltid(dagar, 1, 'mellanmal', 1)).toMatchObject({ dag: { dag: 2 }, maltid: 'frukost' })
    expect(grannmaltid(dagar, 1, 'frukost', -1)).toBeNull()
    expect(grannmaltid(dagar, -1, 'mellanmal', 1)).toBeNull()
  })
})

describe('personfiltret', () => {
  it('visar vilka som äter som Alla, initialerna för en eller två, eller hur många av alla', () => {
    expect(atarvisning(ids, ids)).toEqual({ typ: 'alla', personer: ids, antal: null, per: null })
    expect(atarvisning(['e', 'o'], ids)).toMatchObject({ typ: 'personer', personer: ['o', 'e'] })
    expect(atarvisning(['o', 'a', 'e'], ids)).toMatchObject({ typ: 'antal', antal: '3 av 4' })
    expect(atarvisning(ids, ids, 3)).toMatchObject({ typ: 'alla', per: '3 var' })
    expect(atarvisning(['a'], ids, 6)).toMatchObject({ typ: 'personer', per: '6 st' })
    expect(atarvisning([], ids, 2)).toMatchObject({ typ: 'ingen', per: null })
  })

  it('ger korta namn som går att skilja åt', () => {
    const namn = kortaNamn([
      { id: '1', namn: 'Adde' },
      { id: '2', namn: 'Andreas' },
      { id: '3', namn: 'Oscar' },
      { id: '4', namn: 'anna' },
      { id: '5', namn: 'Ebba' },
    ])
    expect([...namn.values()]).toEqual(['Add', 'And', 'O', 'Ann', 'E'])
    expect([...kortaNamn([{ id: '1', namn: 'Ebba' }, { id: '2', namn: 'Erik' }]).values()]).toEqual(['Eb', 'Er'])
    // Samma namn två gånger går inte att skilja åt, och får hela namnet.
    expect([...kortaNamn([{ id: '1', namn: 'Lisa' }, { id: '2', namn: 'Lisa' }]).values()]).toEqual(['Lisa', 'Lisa'])
  })

  it('läser personen ur adressen, och gamla ?min=1 som den inloggade', () => {
    expect(tolkaVisa('m', null, personer, 'o')).toBe('m')
    expect(tolkaVisa(null, '1', personer, 'o')).toBe('o')
    expect(tolkaVisa(null, '1', personer, null)).toBeNull()
    expect(tolkaVisa('borta', null, personer, 'o')).toBeNull()
    expect(tolkaVisa(null, null, personer, 'o')).toBeNull()
  })
})

describe('kosten i Snacks och basvaror', () => {
  const ebba: Personbehov = { deltagare_id: 'e', namn: 'Ebba', vegetarisk: false, vegansk: false, utan: ['notter'] }
  const info = (allergener: Kostinfo['allergener'], o: Partial<Kostinfo> = {}): Kostinfo => ({ vegetarisk: true, vegansk: true, glutenfri: true, laktosfri: true, allergener, spar: [], ...o })
  const saker = [ratt('notter', 'Nötter'), ratt('choklad', 'Choklad'), ratt('bar', 'Bar'), ratt('russin', 'Russin')]
  const u: Underlag = {
    maltider: [],
    atare: [],
    // Nötter utan märke är bara delvis kända, chokladen är okänd, baren har spår och russinen är helt kända.
    uppslag: { ratter: new Map(saker.map((r) => [r.id, r])), pasar, kost: new Map([['notter', [info(['notter'], { delvis: true })]], ['choklad', [null]], ['bar', [info([], { spar: ['notter'] })]], ['russin', [info([])]]]) },
    behov: [ebba],
    personer,
  }
  const sak = (ratt_id: string): Turmatrad => ({ id: `t-${ratt_id}`, ratt_id, sortering: 0, delas: true })
  const barA: Matatare[] = [{ maltid_id: 't-notter', deltagare_id: 'a' }]
  const status = (und: Underlag, ...turmat: Turmatrad[]) =>
    statusdelar([], und, { attKopa: 0, utanBarare: 0, egnaKostbehovSaknas: false, turmat }, () => null)

  it('varnar i rost bara för det som säkert inte passar', () => {
    const notter = turkost(sak('notter'), u, null)
    expect(notter.varningar[0]).toEqual({ text: 'Innehåller nötter, passar inte Ebba', okand: false })
    expect(notter.kort?.dampad).toBe(false)
    expect(turkost(sak('choklad'), u, null).kort).toEqual({ text: 'Kost okänd', dampad: true })
    expect(turkost(sak('bar'), u, null).kort).toEqual({ text: 'Kan ha spår', dampad: true })
    expect(turkost(sak('russin'), u, null)).toEqual({ kort: null, varningar: [] })
  })

  it('gäller bara dem som äter saken och den valda i personfiltret', () => {
    expect(turkost(sak('notter'), { ...u, atare: barA }, null).varningar).toEqual([])
    expect(turkost(sak('notter'), u, 'a').varningar).toEqual([])
    expect(turkost(sak('notter'), u, 'e').varningar).not.toEqual([])
  })

  it('står i statusraden bara när något säkert inte passar', () => {
    expect(status(u, sak('notter'), sak('choklad'), sak('bar'))).toEqual([{ nyckel: 'snacks', text: '1 sak i Snacks och basvaror passar inte Ebba', mal: { typ: 'turen' } }])
    expect(status(u, sak('choklad'), sak('bar'))).toEqual([])
    expect(status({ ...u, atare: barA }, sak('notter'))).toEqual([])
  })
})
