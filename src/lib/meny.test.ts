import { describe, expect, it } from 'vitest'
import { aktivSida, aktivUndersida, BOTTENMENY, MENY, SIDOR, UNDERSIDOR } from '@/lib/meny'

describe('menyns sidor', () => {
  it('har fem sidor på dator, och de fyra första i mobil där Ny tur ligger i mitten', () => {
    expect(MENY.map((s) => SIDOR[s].namn)).toEqual(['Hem', 'Mina turer', 'Matplanering', 'Mitt förråd', 'Vänner'])
    expect(BOTTENMENY.map((b) => b.sida)).toEqual(MENY.slice(0, 4))
  })

  it('har inget i menyn som inte är byggt, och säger vad de sidorna blir', () => {
    const planerade = Object.values(SIDOR).filter((s) => s.blir)
    expect(planerade.map((s) => s.namn)).toEqual(['Dagbok', 'Statistik'])
    for (const s of planerade) expect(MENY).not.toContain(s.sida)
  })

  it('har sökvägar utan å, ä och ö, och delarna börjar med sidan själv', () => {
    const vagar = Object.values(SIDOR).map((s) => s.till)
    for (const v of vagar) expect(v).toMatch(/^\/[a-z-]+$/)
    expect(new Set(vagar).size).toBe(vagar.length)
    for (const [sida, delar] of Object.entries(UNDERSIDOR)) {
      expect(delar![0].till).toBe(SIDOR[sida as keyof typeof SIDOR].till)
      for (const u of delar!) expect(u.till).toMatch(/^\/[a-z-]+(\/[a-z-]+)?$/)
    }
  })

  it('har allt som stod i menyn förut kvar som flikar, med samma adresser', () => {
    expect(UNDERSIDOR.turer!.map((u) => [u.namn, u.till])).toEqual([
      ['Turer', '/turer'],
      ['Kom ihåg', '/kom-ihag'],
    ])
    expect(UNDERSIDOR.forrad!.map((u) => [u.namn, u.till])).toEqual([
      ['Mina saker', '/forrad'],
      ['Sparade listor', '/packlistor'],
      ['Katalog', '/utrustning'],
    ])
    expect(UNDERSIDOR.matplanering!.map((u) => [u.namn, u.till])).toEqual([
      ['Mina matplaner', '/matplanering'],
      ['Matkatalog', '/matplanering/katalog'],
      ['Recept', '/matplanering/recept'],
      ['Skafferi', '/matplanering/skafferi'],
      ['Tips', '/matplanering/tips'],
    ])
  })
})

describe('aktivSida', () => {
  it('känner igen sidan från adressen, och turens sidor hör till Mina turer', () => {
    expect(aktivSida('/hem')).toBe('hem')
    expect(aktivSida('/turer')).toBe('turer')
    expect(aktivSida('/tur/abc/mat')).toBe('turer')
    expect(aktivSida('/statistik')).toBe('statistik')
    expect(aktivSida('/okand')).toBeNull()
  })

  it('delarna hör till sin sida', () => {
    expect(aktivSida('/kom-ihag')).toBe('turer')
    expect(aktivSida('/packlistor/')).toBe('forrad')
    expect(aktivSida('/utrustning')).toBe('forrad')
    for (const u of UNDERSIDOR.matplanering!) expect(aktivSida(u.till)).toBe('matplanering')
    expect(aktivSida('/matplanering/annat')).toBeNull()
  })

  it('en sida under en del hör till delen, så att den får appens ram', () => {
    expect(aktivSida('/packlistor/abc')).toBe('forrad')
    expect(aktivSida('/packlistor/minvandring/stugtur')).toBe('forrad')
    expect(aktivSida('/matplanering/tips/energi')).toBe('matplanering')
  })
})

describe('aktivUndersida', () => {
  it('säger vilken flik som är aktiv', () => {
    expect(aktivUndersida('/matplanering/skafferi/')).toBe('/matplanering/skafferi')
    expect(aktivUndersida('/matplanering/tips/energi')).toBe('/matplanering/tips')
    expect(aktivUndersida('/utrustning')).toBe('/utrustning')
    expect(aktivUndersida('/forrad')).toBe('/forrad')
    expect(aktivUndersida('/vanner')).toBeNull()
  })
})
