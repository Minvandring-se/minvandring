import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { felFranSvar, felkod, fetchMedRapport, kodplats, kopplaFelrapport, MAX_FEL, rapporteraKodfel, sidmall, type Felrapport } from './felrapport'

const BAS = 'https://x.supabase.co'
const ID = '3f2b8c1e-0000-4000-8000-1234567890ab'

describe('det som rapporteras', () => {
  it('sidan har aldrig id, koder eller parametrar', () => {
    expect(sidmall(`/tur/${ID}/packning`)).toBe('/tur/:id/packning')
    expect(sidmall('/ga-med/Ab3kQ9xYz0_PqRsTuVwXyZ12')).toBe('/ga-med/:id')
    expect(sidmall('/avregistrera/abcdefabcdefabcdefabcdef')).toBe('/avregistrera/:id')
    expect(sidmall('/')).toBe('/')
    expect(sidmall('/tur/Sarek med Maja')).toBe('/tur/:id')
  })

  it('platsen är filen i appen, och fel utanför den har ingen', () => {
    expect(kodplats('TypeError: Maja\n    at x (https://www.minvandring.se/assets/TurPackning-Bx1.js:3:1200)')).toBe('TurPackning-Bx1.js:3:1200')
    expect(kodplats('at a (https://x/assets/react-Ab.js:8:39)\nat b (https://x/assets/TurRam-Cd.js:1:20)')).toBe('TurRam-Cd.js:1:20')
    expect(kodplats('Error\n at chrome-extension://abc/content.js:1:2')).toBeNull()
    expect(kodplats(undefined)).toBeNull()
  })

  it('felkoden är aldrig felets text', () => {
    expect(felkod(new TypeError('Maja är allergisk'))).toBe('TypeError')
    expect(felkod('Maja')).toBe('Okant')
    expect(felkod(new TypeError('Failed to fetch dynamically imported module: https://x'))).toBe('FilSaknas')
  })

  it('tar med nekade och trasiga anrop, men inte väntade svar, inloggningen eller sig själv', () => {
    expect(felFranSvar(`${BAS}/rest/v1/notisinstallningar?user_id=eq.${ID}`, 'post', 403, { code: '42501', message: 'Maja' })).toEqual({ typ: 'databas', kod: '42501', plats: 'POST notisinstallningar' })
    expect(felFranSvar(`${BAS}/rest/v1/rpc/kopiera_tur`, 'POST', 500, null)).toEqual({ typ: 'databas', kod: 'http500', plats: 'POST rpc/kopiera_tur' })
    expect(felFranSvar(`${BAS}/functions/v1/vader?lat=1`, 'GET', 502, null)).toEqual({ typ: 'server', kod: 'http502', plats: 'GET vader' })
    for (const code of ['23505', '22P02', 'P0001', 'PGRST116']) expect(felFranSvar(`${BAS}/rest/v1/kok`, 'POST', 409, { code })).toBeNull()
    expect(felFranSvar(`${BAS}/rest/v1/kok`, 'GET', 401, null)).toBeNull()
    expect(felFranSvar(`${BAS}/auth/v1/token`, 'POST', 400, null)).toBeNull()
    expect(felFranSvar(`${BAS}/rest/v1/rpc/rapportera_fel`, 'POST', 500, null)).toBeNull()
  })
})

describe('rapporteringen', () => {
  let rapporter: Felrapport[]
  beforeEach(() => {
    rapporter = []
    vi.stubGlobal('window', { location: { pathname: `/tur/${ID}` } })
    vi.stubGlobal('navigator', { onLine: true })
    kopplaFelrapport((r) => rapporter.push(r))
  })
  afterEach(() => {
    kopplaFelrapport(null)
    vi.unstubAllGlobals()
  })

  it('skickar samma fel en gång och högst tio olika', () => {
    const fel = (rad: number) => Object.assign(new TypeError('Maja'), { stack: `at /assets/a.js:${rad}:1` })
    rapporteraKodfel('skript', fel(1))
    rapporteraKodfel('skript', fel(1))
    expect(rapporter).toHaveLength(1)
    expect(rapporter[0]).toMatchObject({ typ: 'skript', kod: 'TypeError', plats: 'a.js:1:1', sida: '/tur/:id' })
    expect(JSON.stringify(rapporter)).not.toMatch(/Maja|3f2b/)
    for (let i = 2; i < 30; i++) rapporteraKodfel('skript', fel(i))
    expect(rapporter).toHaveLength(MAX_FEL)
  })

  it('hoppar över fel från tillägg, men aldrig när sidan föll', () => {
    rapporteraKodfel('skript', new Error('x'))
    expect(rapporter).toEqual([])
    rapporteraKodfel('sida', new Error('x'))
    expect(rapporter).toHaveLength(1)
  })

  it('lämnar svaret orört och rapporterar bara fel', async () => {
    vi.stubGlobal('fetch', async () => new Response('{"code":"42501"}', { status: 403 }))
    const svar = await fetchMedRapport(`${BAS}/rest/v1/kok`, { method: 'PATCH' })
    expect(await svar.json()).toEqual({ code: '42501' })
    await vi.waitFor(() => expect(rapporter).toHaveLength(1))
    expect(rapporter[0].plats).toBe('PATCH kok')
    vi.stubGlobal('fetch', async () => new Response('[]'))
    await fetchMedRapport(`${BAS}/rest/v1/kok`)
    expect(rapporter).toHaveLength(1)
  })
})
