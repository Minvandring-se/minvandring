import { describe, expect, it } from 'vitest'
import { dagrader, flestDagar, gangdagar, kortaTuren, laggInDag, nattrader, sammaVagTillbaka, stannaKvar, utanDag, type Turandring } from '@/moduler/turer/logik/dagval'
import { arVila, etappdagar, etappsumma, etapprubrik, type Etappdag, type Etappvarden } from '@/moduler/turer/logik/etapper'
import { medVilodagar, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'
import type { Etapp } from '@/lib/typer'

const etapp = (dag: number, v: Partial<Etapp> = {}): Etapp => ({
  id: String(dag), tur_id: 't', dag, fran: null, till: null, km: null, natt: null, boende: null, bokad: false, notering: null, linje: null, led: null, ...v,
})
const LINJE: Punkt[] = [[15, 60], [15.1, 60.1]]
/** Ut till en privat stuga på två dagar, utanför alla leder. */
const ut = etappdagar(2, [
  etapp(1, { fran: 'Bilen', till: 'Sjön', km: 12, boende: 'talt', linje: LINJE }),
  etapp(2, { fran: 'Sjön', till: 'Stugan', km: 9, boende: 'ingen' }),
])
const efter = (dagar: readonly Etappdag[], a: Turandring): Etappdag[] => {
  const rader = new Map(dagar.flatMap((d) => (d.etapp ? [[d.dag, d.etapp] as const] : [])))
  for (const r of a.rader) rader.set(r.dag, etapp(r.dag, r))
  for (const d of a.taBort ?? []) rader.delete(d)
  return etappdagar(a.dagar ?? dagar.filter((d) => !d.efterTuren).length, [...rader.values()])
}
const vagen = (dagar: readonly Etappdag[]) => dagar.map((d) => etapprubrik(d.etapp))
const varden = (e: Etapp | null, v: Partial<Etappvarden>): Etappvarden => {
  const { fran, till, natt, boende, bokad, notering } = e ?? etapp(0)
  return { fran, till, natt, boende, bokad, notering, km: e?.km ? Number(e.km) : null, ...v }
}

describe('stanna på samma ställe', () => {
  it('går ut till stugan, stannar fem dagar och går samma väg hem', () => {
    const kvar = stannaKvar(ut, 2, 5)!
    expect(kvar.dagar).toBe(7)
    const dar = efter(ut, kvar)
    expect(vagen(dar)).toEqual(['Bilen till Sjön', 'Sjön till Stugan', ...Array(5).fill('Stannar i Stugan')])
    // Natten efter dag 2 sover man i stugan, och sista dagen åker man hem.
    expect(dar.map((d) => d.etapp?.boende)).toEqual(['talt', null, null, null, null, null, 'ingen'])
    const hem = efter(dar, sammaVagTillbaka(dar)!)
    expect(vagen(hem).slice(6)).toEqual(['Stannar i Stugan', 'Stugan till Sjön', 'Sjön till Bilen'])
    expect(hem).toHaveLength(9)
    expect(hem[6].etapp).toMatchObject({ natt: 'Stugan', boende: null })
    expect(hem[7].etapp).toMatchObject({ km: 9, boende: 'talt' })
    expect(hem[8].etapp).toMatchObject({ km: 12, boende: 'ingen', linje: LINJE.toReversed() })
    expect(etappsumma(hem)).toMatchObject({ km: 42, utanKm: 0, obokade: [] })
    // Hemma igen finns ingen väg tillbaka att lägga till.
    expect(sammaVagTillbaka(hem)).toBeNull()
  })

  it('flyttar fram dagarna efter, och bokningarna får göras om', () => {
    const dagar = etappdagar(4, [etapp(1, { fran: 'A', till: 'B', km: 10, natt: 'B stuga', boende: 'stuga', bokad: true }), etapp(2, { fran: 'B', till: 'C', km: 11, natt: 'C stuga', boende: 'stuga', bokad: true })])
    const kvar = stannaKvar(dagar, 1, 1)!
    // Turen har dagar över, så den blir inte längre.
    expect(kvar).toMatchObject({ dagar: 4, bokningar: [2] })
    const nu = efter(dagar, kvar)
    expect(vagen(nu)).toEqual(['A till B', 'Stannar i B', 'B till C', null])
    expect(nu.map((d) => d.etapp?.bokad)).toEqual([true, false, false, undefined])
    const igen = efter(nu, utanDag(nu, 2)!)
    expect(vagen(igen)).toEqual(['A till B', 'B till C', null, null])
    expect(utanDag(dagar, 1)).toBeNull()
  })

  it('tar bort den sista dagen man stannar, och då åker man hem dagen före', () => {
    const dar = efter(ut, stannaKvar(ut, 2, 2)!)
    const a = utanDag(dar, 4)!
    expect(a).toMatchObject({ dagar: 3, taBort: [4] })
    expect(efter(dar, a).at(-1)!.etapp).toMatchObject({ till: 'Stugan', boende: 'ingen' })
  })

  it('stannar aldrig längre än 30 dagar räcker till, eller på en dag utan plats', () => {
    expect(flestDagar(ut)).toBe(28)
    expect(stannaKvar(ut, 2, 29)).toBeNull()
    expect(stannaKvar(etappdagar(2, []), 1, 1)).toBeNull()
  })

  it('visar dagen på kartan där man är', () => {
    const dar = efter(ut, stannaKvar(ut, 2, 1)!)
    const linjer: Dagslinje[] = [{ dag: dar[1], linje: LINJE }]
    expect(medVilodagar(linjer, dar).map((l) => [l.dag.dag, !!l.vila, l.linje.at(-1)])).toEqual([
      [2, false, LINJE[1]],
      [3, true, LINJE[1]],
    ])
  })
})

describe('ändra en dag', () => {
  const dagar = etappdagar(3, [
    etapp(1, { fran: 'A', till: 'B', km: 10, natt: 'B stuga', boende: 'stuga', led: 'Leden' }),
    etapp(2, { fran: 'B', till: 'C', km: 11, led: 'Leden' }),
    etapp(3, { fran: 'C', till: 'D', km: 12, led: 'Leden' }),
  ])

  it('låter nästa dag börja där den ändrade slutar, men inte dagarna efter', () => {
    const rader = dagrader(dagar, 1, varden(dagar[0].etapp, { till: 'X', km: 8 }), null)
    expect(rader.map((r) => [r.dag, r.fran, r.till, r.km])).toEqual([
      [1, 'A', 'X', 8],
      // Utan en väg på kartan vet vi inte hur långt det blir.
      [2, 'X', 'C', null],
    ])
  })

  it('rör bara dagen när platsen är densamma', () => {
    expect(dagrader(dagar, 1, varden(dagar[0].etapp, { km: 9, notering: 'Hej' }), null)).toHaveLength(1)
  })

  it('flyttar med dagarna man stannar kvar', () => {
    const dar = efter(dagar, stannaKvar(dagar, 1, 2)!)
    const rader = dagrader(dar, 1, varden(dar[0].etapp, { till: 'X', natt: 'X stuga' }), null)
    expect(rader.map((r) => [r.dag, r.fran, r.till, r.natt])).toEqual([
      [1, 'A', 'X', 'X stuga'],
      [2, 'X', 'X', 'X stuga'],
      [3, 'X', 'X', 'X stuga'],
      [4, 'X', 'C', null],
    ])
    expect(rader.slice(1, 3).every((r) => arVila(etapp(r.dag, r)))).toBe(true)
  })

  it('behåller linjen och sträckan på en dag som är ritad', () => {
    const ritade = etappdagar(2, [etapp(1, { fran: 'A', till: 'B', km: 5 }), etapp(2, { fran: 'B', till: 'C', km: 7, linje: LINJE })])
    expect(dagrader(ritade, 1, varden(ritade[0].etapp, { till: 'X' }), null)[1]).toMatchObject({ fran: 'X', km: 7, linje: LINJE })
  })
})

describe('välja hur man sover', () => {
  const natt = { natt: 'Sylarna', boende: 'stuga' as const }
  const dagar = etappdagar(5, [
    etapp(1, { fran: 'Storulvån', till: 'Sylarna', km: 16, ...natt }),
    etapp(2, { fran: 'Sylarna', till: 'Sylarna', ...natt }),
    etapp(3, { fran: 'Sylarna', till: 'Sylarna', ...natt }),
    etapp(4, { fran: 'Sylarna', till: 'Blåhammaren', km: 19, natt: 'Blåhammaren', boende: 'stuga' }),
    etapp(5, { fran: 'Blåhammaren', till: 'Storulvån', km: 12, boende: 'ingen' }),
  ])

  it('bockar i hela vistelsen på en gång, men inte nästa stuga', () => {
    const rader = nattrader(dagar, 1, { boende: 'stuga', bokad: true })
    expect(rader.map((r) => [r.dag, r.bokad, r.natt])).toEqual([[1, true, 'Sylarna'], [2, true, 'Sylarna'], [3, true, 'Sylarna']])
    expect(nattrader(dagar, 4, { boende: 'stuga', bokad: true })).toHaveLength(1)
  })

  it('ett tält är aldrig bokat, och ett tomt namn sparas som inget', () => {
    expect(nattrader(dagar, 4, { boende: 'talt', bokad: true })[0]).toMatchObject({ boende: 'talt', bokad: false, natt: 'Blåhammaren', km: 19 })
    expect(nattrader(dagar, 4, { boende: 'annat', bokad: true, natt: ' ' })[0]).toMatchObject({ boende: 'annat', bokad: true, natt: null })
  })

  it('en dag som inte är planerad ger inget att spara', () => {
    expect(nattrader(etappdagar(1, []), 1, { boende: 'talt', bokad: false })).toEqual([])
  })
})

describe('lägga in en dag var som helst', () => {
  const dagar = etappdagar(3, [
    etapp(1, { fran: 'A', till: 'B', km: 10, natt: 'B stuga', boende: 'stuga', bokad: true }),
    etapp(2, { fran: 'B', till: 'C', km: 11, natt: 'C stuga', boende: 'stuga', bokad: true }),
    etapp(3, { fran: 'C', till: 'D', km: 12, boende: 'ingen' }),
  ])

  it('lägger en tom dag mitt i, och dagarna efter flyttas', () => {
    const a = laggInDag(dagar, 2, { sort: 'vidare' }, null)!
    expect(a).toMatchObject({ dagar: 4, bokningar: [2], taBort: [2] })
    const nu = efter(dagar, a)
    expect(vagen(nu)).toEqual(['A till B', null, 'B till C', 'C till D'])
    expect(nu.map((d) => d.etapp?.bokad)).toEqual([true, undefined, false, false])
    // Och den går att ta bort igen.
    const igen = efter(nu, utanDag(nu, 2)!)
    expect(vagen(igen)).toEqual(['A till B', 'B till C', 'C till D'])
  })

  it('lägger en dag sist eller först', () => {
    expect(laggInDag(dagar, 4, { sort: 'vidare' }, null)).toEqual({ rader: [], bokningar: [], dagar: 4, taBort: [] })
    const nu = efter(dagar, laggInDag(dagar, 1, { sort: 'vila' }, null)!)
    expect(vagen(nu)).toEqual(['Stannar i A', 'A till B', 'B till C', 'C till D'])
    expect(nu[0].etapp).toMatchObject({ natt: 'A', boende: null })
    // En tur utan etapper utgår från startpunkten, och en okänd plats går inte att vila på.
    expect(laggInDag(etappdagar(1, []), 1, { sort: 'vila' }, ' Abisko ')!.rader[0].till).toBe('Abisko')
    expect(laggInDag(etappdagar(2, []), 2, { sort: 'vila' }, 'Abisko')).toBeNull()
  })

  it('gör en dagstur från samma plats och sover på samma ställe', () => {
    expect(laggInDag(dagar, 3, { sort: 'dagstur' }, null)).toBeNull()
    const nu = efter(dagar, laggInDag(dagar, 3, { sort: 'dagstur', km: 8, mal: ' Toppen ' }, null)!)
    expect(vagen(nu)).toEqual(['A till B', 'B till C', 'Dagstur från C', 'C till D'])
    expect(nu[1].etapp?.bokad).toBe(true)
    expect(nu[2].etapp).toMatchObject({ km: 8, natt: 'C stuga', boende: 'stuga', bokad: false, notering: 'Dagstur till Toppen' })
    expect(etappsumma(nu)).toMatchObject({ km: 41, utanKm: 0 })
    // Slutar dagen före någon annanstans följer dagsturen med.
    const rader = dagrader(nu, 2, varden(nu[1].etapp, { till: 'E', natt: 'E stuga' }), null)
    expect(rader.map((r) => [r.dag, r.fran, r.till, r.km])).toEqual([[2, 'B', 'E', 11], [3, 'E', 'E', 8], [4, 'E', 'D', null]])
    // På kartan står dagen där man sover, och på vägen hem går man den inte om.
    expect(medVilodagar([{ dag: nu[1], linje: LINJE }], nu).map((l) => [l.dag.dag, !!l.vila])).toEqual([[2, false], [3, true]])
    expect(vagen(efter(nu, sammaVagTillbaka(nu)!)).slice(4)).toEqual(['D till C', 'C till B', 'B till A'])
    expect(vagen(efter(nu, utanDag(nu, 3)!)).slice(0, 3)).toEqual(['A till B', 'B till C', 'C till D'])
  })

  it('vilar efter den sista dagen och åker hem därifrån, och stannar vid 30 dagar', () => {
    const nu = efter(dagar, laggInDag(dagar, 4, { sort: 'vila' }, null)!)
    expect(nu.map((d) => d.etapp?.boende)).toEqual(['stuga', 'stuga', null, 'ingen'])
    expect(laggInDag(etappdagar(30, []), 3, { sort: 'vidare' }, null)).toBeNull()
  })

  it('tar bort en tom dag men inte en dag man går vidare', () => {
    expect(utanDag(dagar, 2)).toBeNull()
    expect(utanDag(etappdagar(4, dagar.map((d) => d.etapp!)), 4)).toEqual({ rader: [], bokningar: [], taBort: [], dagar: 3 })
    expect(utanDag(etappdagar(1, []), 1)).toBeNull()
  })
})

describe('korta turen', () => {
  const natt = (ort: string, bokad = false): Partial<Etapp> => ({ natt: ort, boende: 'stuga', bokad })
  const lang = etappdagar(6, [
    etapp(1, { fran: 'A', till: 'B', km: 10, ...natt('B', true) }),
    etapp(2, { fran: 'B', till: 'C', km: 11, ...natt('C', true) }),
    etapp(3, { fran: 'C', till: 'C', ...natt('C') }),
    etapp(4, { fran: 'C', till: 'D', km: 12, ...natt('D', true) }),
    etapp(5, { fran: 'D', till: 'E', km: 13, boende: 'ingen' }),
  ])

  it('tar bort slutet, och behåller bokningarna som inte flyttas', () => {
    const a = kortaTuren(lang, 1, 2)!
    expect(a).toMatchObject({ dagar: 2, taBort: [3, 4, 5], flyttas: [], avbokas: [2, 4] })
    const dagar = efter(lang, a)
    expect(vagen(dagar)).toEqual(['A till B', 'B till C'])
    expect(dagar[0].etapp).toMatchObject({ bokad: true })
    expect(dagar[1].etapp).toMatchObject({ natt: null, boende: 'ingen', bokad: false })
  })

  it('tar bort början, och dagarna kvar blir dag 1 och framåt', () => {
    const a = kortaTuren(lang, 2, 5)!
    expect(a).toMatchObject({ dagar: 4, taBort: [5], flyttas: [2, 4], avbokas: [1] })
    const dagar = efter(lang, a)
    expect(vagen(dagar)).toEqual(['B till C', 'Stannar i C', 'C till D', 'D till E'])
    expect(dagar.some((d) => d.etapp?.bokad)).toBe(false)
  })

  it('går bara att börja och sluta med en dag man går, och ändrar inget när allt är kvar', () => {
    expect(gangdagar(lang).map((d) => d.dag)).toEqual([1, 2, 4, 5])
    expect(kortaTuren(lang, 1, 5)).toBeNull()
    expect(kortaTuren(lang, 3, 2)).toBeNull()
    expect(kortaTuren(lang, 1, 6)).toBeNull()
  })
})
