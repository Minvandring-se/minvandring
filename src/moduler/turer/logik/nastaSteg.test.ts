import { describe, expect, it } from 'vitest'
import { matdagar } from '@/moduler/mat'
import { arPackvecka, flikarAttGora, nastaSteg, type Stegdata } from './nastaSteg'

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
  dagarKvar: null,
  packning: null,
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

  describe('packningen före avresan', () => {
    const packdags: Stegdata = { ...ny, packrader: 45, dagarKvar: 1, packning: { packat: 0, totalt: 45 } }

    it('står först sista veckan, med vad som är klart och när ni åker', () => {
      expect(nastaSteg(packdags)[0]).toEqual({ nyckel: 'packa', text: 'Packa ryggsäcken', under: '0 av 45 saker klara, avresa i morgon', till: '/tur/t/packning?lage=packa' })
      expect(text(packdags)[1]).toBe('Planera första etappen')
      expect(nastaSteg({ ...packdags, dagarKvar: 7 })[0].under).toBe('0 av 45 saker klara, avresa om 7 dagar')
      expect(nastaSteg({ ...packdags, dagarKvar: 0, packning: { packat: 0, totalt: 1 } })[0].under).toBe('0 av 1 sak klar, avresa i dag')
      expect([...flikarAttGora(packdags)]).toContain('packning')
    })

    it('visas inte tidigare, efter avresedagen, när allt är packat eller när listan är tom', () => {
      for (const d of [{ dagarKvar: 8 }, { dagarKvar: -1 }, { dagarKvar: null }, { packning: { packat: 45, totalt: 45 } }, { packrader: 0, packning: { packat: 0, totalt: 2 } }, { packning: { packat: 0, totalt: 0 } }, { packning: null }, { avslutad: true }])
        expect(text({ ...packdags, ...d }), JSON.stringify(d)).not.toContain('Packa ryggsäcken')
    })

    it('räknar veckan från sju dagar före till och med avresedagen', () => {
      expect(['2027-06-27', '2027-06-28', '2027-07-05', '2027-07-06'].map((idag) => arPackvecka('2027-07-05', idag))).toEqual([false, true, true, false])
      expect(arPackvecka(null, '2027-07-05')).toBe(false)
    })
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
