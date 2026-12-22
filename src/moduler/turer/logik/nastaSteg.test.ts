import { describe, expect, it } from 'vitest'
import { matdagar } from '@/moduler/mat'
import { flikarAttGora, nastaSteg, type Stegdata } from './nastaSteg'

const ny: Stegdata = {
  turId: 't',
  avslutad: false,
  harDatum: true,
  kanAndra: true,
  personerMedKonto: 1,
  personerUtanKonto: 0,
  etapper: { antal: 0, obokadeNatter: 0 },
  packrader: 0,
  utanBarare: [],
  mat: null,
  minaUppgifter: 0,
}
const text = (d: Stegdata) => nastaSteg(d).map((s) => s.text)

describe('nastaSteg', () => {
  it('ger en ny tur att bjuda in och planera första etappen', () => {
    expect(text(ny)).toEqual(['Ska fler med? Bjud in gruppen', 'Planera första etappen'])
    expect(nastaSteg(ny)[0].till).toBe('/tur/t#bjud-in')
  })

  it('visar inte bjud in när det finns någon utan konto, fler med konto, etapper eller packrader', () => {
    for (const d of [{ personerUtanKonto: 1 }, { personerMedKonto: 2 }, { etapper: { antal: 2, obokadeNatter: 0 } }, { packrader: 3 }])
      expect(text({ ...ny, ...d }), JSON.stringify(d)).not.toContain('Ska fler med? Bjud in gruppen')
  })

  it('hoppar över det som inte har hämtats', () => {
    expect(text({ ...ny, etapper: null, packrader: null })).toEqual([])
  })

  it('tar datum först, och sedan obokade nätter, gemensamt, mat och uppgifter, högst fyra', () => {
    const dagar = matdagar(2, 0)
    const d: Stegdata = {
      ...ny,
      harDatum: false,
      personerMedKonto: 3,
      etapper: { antal: 2, obokadeNatter: 2 },
      packrader: 4,
      utanBarare: ['Kök', 'Gas, 2 × 450 g'],
      mat: { totalt: 6, planerade: 1, saknas: 5, forsta: { dag: dagar[0], maltid: 'lunch' } },
      minaUppgifter: 1,
    }
    expect(nastaSteg(d).map((s) => [s.text, s.under ?? null, s.till])).toEqual([
      ['Välj datum för turen', null, '/tur/t?datum=1'],
      ['2 nätter är inte bokade', null, '/tur/t/etapper'],
      ['2 gemensamma saker har ingen som bär', 'Kök och Gas, 2 × 450 g', '/tur/t/packning?lage=planera'],
      ['Planera lunch dag 1', '5 måltider saknas', '/tur/t/mat?dag=1&maltid=lunch'],
    ])
    expect(text({ ...d, harDatum: true })).toContain('Du har 1 sak att göra')
  })

  it('visar Välj datum bara för den som får ändra turen', () => {
    expect(text({ ...ny, harDatum: false, kanAndra: false })).not.toContain('Välj datum för turen')
  })

  it('visar inga steg för en tur som har varit', () => {
    expect(nastaSteg({ ...ny, avslutad: true })).toEqual([])
  })

  it('ger flikarna med något att göra, också steg som inte får plats i Nästa steg', () => {
    const d: Stegdata = {
      ...ny,
      harDatum: false,
      personerMedKonto: 3,
      etapper: { antal: 2, obokadeNatter: 1 },
      packrader: 4,
      utanBarare: ['Kök'],
      mat: { totalt: 6, planerade: 1, saknas: 5, forsta: { dag: matdagar(2, 0)[0], maltid: 'lunch' } },
      minaUppgifter: 0,
    }
    expect(nastaSteg(d)).toHaveLength(4)
    expect([...flikarAttGora(d)].sort()).toEqual(['etapper', 'mat', 'oversikt', 'packning'])
    expect([...flikarAttGora({ ...ny, harDatum: true, etapper: { antal: 1, obokadeNatter: 0 }, packrader: 1 })]).toEqual([])
    expect([...flikarAttGora({ ...ny, etapper: { antal: 1, obokadeNatter: 0 }, packrader: 1, minaUppgifter: 2 })]).toEqual(['oversikt'])
    expect([...flikarAttGora({ ...d, avslutad: true })]).toEqual([])
  })
})
