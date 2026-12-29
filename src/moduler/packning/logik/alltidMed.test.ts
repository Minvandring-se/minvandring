import { describe, expect, it } from 'vitest'
import { medPrivatVikt, privataVikter, sakText, tolkaAlltidMedNamn, type AlltidMedSak } from './alltidMed'

const sak = (vikt_g: number | null): AlltidMedSak => ({ id: String(vikt_g), namn: 'Sak', typ: 'ovrigt', vikt_g })

describe('privataVikter', () => {
  it('ger andra bara summan och räknar ens egna saker som vanliga rader', () => {
    const v = privataVikter(new Map([['anna', 120], ['jag', 999]]), 'jag', [sak(40), sak(80), sak(null)])
    expect(v.get('anna')).toEqual({ gram: 120, saknas: 0 })
    expect(v.get('jag')).toEqual({ gram: 120, saknas: 1 })
  })

  it('använder summan för en själv medan ens saker hämtas, och ingen rad utan saker', () => {
    expect(privataVikter(new Map([['jag', 50]]), 'jag', null).get('jag')).toEqual({ gram: 50, saknas: 0 })
    expect(privataVikter(new Map([['jag', 50]]), 'jag', []).has('jag')).toBe(false)
  })
})

describe('medPrivatVikt', () => {
  const vikt = { bas: 1000, forbrukas: 200, kropp: 300, saknas: 1, mat: 500, matAndel: 0, matSaknas: 0, start: 1700 }
  it('lägger summan i basvikten och startvikten och de saknade vikterna till de andra', () => {
    expect(medPrivatVikt(vikt, { gram: 120, saknas: 2 })).toEqual({ ...vikt, bas: 1120, start: 1820, saknas: 3 })
    expect(medPrivatVikt(vikt, undefined)).toBe(vikt)
  })
})

describe('tolkaAlltidMedNamn', () => {
  it('tar bort mellanslag och stoppar tomt och för långt', () => {
    expect(tolkaAlltidMedNamn('  Glasögon ')).toEqual({ ok: true, namn: 'Glasögon' })
    expect(tolkaAlltidMedNamn('  ').ok).toBe(false)
    expect(tolkaAlltidMedNamn('x'.repeat(61)).ok).toBe(false)
  })
})

describe('sakText', () => {
  it('skriver typen och vikten med komma', () => {
    expect(sakText({ typ: 'medicin', vikt_g: null }, (g) => `${g} g`)).toBe('Medicin, ingen vikt')
    expect(sakText({ typ: 'ovrigt', vikt_g: 80 }, (g) => `${g} g`)).toBe('Övrigt, 80 g')
  })
})
