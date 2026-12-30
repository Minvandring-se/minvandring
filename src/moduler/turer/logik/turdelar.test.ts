import { describe, expect, it } from 'vitest'
import { aktivTurdel, delFranSokvag, turdel, turdelAdress, TURDELAR, BYGGDA_TURDELAR, KOMMANDE, malForGammalAdress } from './turdelar'

describe('turens delar', () => {
  it('har flikarna i skissens ordning', () => {
    expect(TURDELAR.map((d) => d.namn)).toEqual(['Översikt', 'Etapper', 'Packning', 'Mat', 'Gruppen', 'Kostnader', 'Säkerhet', 'Anteckningar'])
  })

  it('har egna adresser utan å, ä och ö', () => {
    expect(turdelAdress('abc', 'oversikt')).toBe('/tur/abc')
    expect(turdelAdress('abc', 'packning')).toBe('/tur/abc/packning')
    expect(turdelAdress('abc', 'sakerhet')).toBe('/tur/abc/sakerhet')
    for (const { sokvag } of TURDELAR) expect(sokvag).toMatch(/^[a-z-]*$/)
  })

  it('känner igen delen från adressen', () => {
    for (const { del } of TURDELAR) expect(aktivTurdel(turdelAdress('abc', del))).toBe(del)
    expect(aktivTurdel('/tur/abc/mat/')).toBe('mat')
    expect(aktivTurdel('/tur/abc/okand')).toBe('oversikt')
    // Ett tur-id som råkar heta som en del är fortfarande en översikt.
    expect(aktivTurdel('/tur/mat')).toBe('oversikt')
  })

  it('markerar samma flik som sidan visar för gamla adresser', () => {
    expect(aktivTurdel('/tur/abc/packa')).toBe('packning')
    expect(aktivTurdel('/tur/abc/rutt')).toBe('etapper')
    for (const sokvag of ['packa', 'rutt', 'karta', 'okand']) expect(aktivTurdel(`/tur/abc/${sokvag}`)).toBe(delFranSokvag(sokvag))
  })

  it('visar översikten, etapperna, packningen, maten och anteckningarna som byggda, och varje planerad del säger vad den blir', () => {
    expect(TURDELAR.filter((d) => d.byggd).map((d) => d.del)).toEqual(['oversikt', 'etapper', 'packning', 'mat', 'anteckningar'])
    for (const d of TURDELAR.filter((d) => !d.byggd)) expect(d.blir.length).toBeGreaterThan(20)
  })

  it('hittar delen från sökvägen, och leder gamla adresser till de nya flikarna', () => {
    expect(delFranSokvag('karta')).toBe('oversikt')
    expect(delFranSokvag('packa')).toBe('packning')
    expect(delFranSokvag('rutt')).toBe('etapper')
    expect(delFranSokvag('okand')).toBe('oversikt')
    expect(delFranSokvag(undefined)).toBe('oversikt')
    expect(turdel('mat').namn).toBe('Mat')
  })
})

describe('flikarna och det som kommer', () => {
  it('visar bara byggda delar som flikar och resten under Det här kommer', () => {
    expect(BYGGDA_TURDELAR.map((d) => d.namn)).toEqual(['Översikt', 'Etapper', 'Packning', 'Mat', 'Anteckningar'])
    const kommande = KOMMANDE.map((k) => k.namn)
    expect(kommande).not.toContain('Höjdprofil')
    expect(kommande).not.toContain('Gruppen')
    expect(kommande).not.toContain('Omröstning')
    // Kartan med GPX, färdplanen och Kopiera turen finns redan och ska inte lovas igen.
    expect(KOMMANDE.map((k) => `${k.namn} ${k.text}`).join(' ')).not.toMatch(/GPX|En färdplan|kopiera/i)
    expect(kommande.some((n) => BYGGDA_TURDELAR.some((d) => d.namn === n))).toBe(false)
  })
})

describe('malForGammalAdress', () => {
  it('leder borttagna flikar och okända delar till översikten och gamla adresser till sin flik', () => {
    for (const s of ['karta', 'gruppen', 'kostnader', 'sakerhet', 'finns-inte', undefined]) expect(malForGammalAdress('t', s), String(s)).toBe('/tur/t')
    expect(malForGammalAdress('t', 'packa')).toBe('/tur/t/packning')
    expect(malForGammalAdress('t', 'rutt')).toBe('/tur/t/etapper')
  })
})
