import { describe, expect, it } from 'vitest'
import { dagrader, flestDagar, nattrader, sammaVagTillbaka, stannaKvar, utanVilodag, type Turandring } from '@/moduler/turer/logik/dagval'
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
    const igen = efter(nu, utanVilodag(nu, 2)!)
    expect(vagen(igen)).toEqual(['A till B', 'B till C', null, null])
    expect(utanVilodag(dagar, 1)).toBeNull()
  })

  it('tar bort den sista dagen man stannar, och då åker man hem dagen före', () => {
    const dar = efter(ut, stannaKvar(ut, 2, 2)!)
    const a = utanVilodag(dar, 4)!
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
