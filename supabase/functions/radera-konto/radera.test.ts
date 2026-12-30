import { describe, expect, it } from 'vitest'
import { raderaKonto } from './radera'

const ID = '00000000-0000-0000-0000-0000000000a1'

/** Svarar på anropen efter adress och minns dem i ordning. */
function miljo(svar: { user?: Response; bild?: number; konto?: number } = {}) {
  const anrop: { vad: string; inloggning: string; kropp: unknown }[] = []
  const hamta = (async (adress: string, val: RequestInit = {}) => {
    anrop.push({
      vad: `${val.method ?? 'GET'} ${adress.replace('https://x.se', '')}`,
      inloggning: (val.headers as Record<string, string>).Authorization,
      kropp: val.body ? JSON.parse(String(val.body)) : null,
    })
    if (adress.endsWith('/auth/v1/user')) return svar.user ?? Response.json({ id: ID })
    return new Response('{}', { status: (adress.includes('/storage/') ? svar.bild : svar.konto) ?? 200 })
  }) as typeof fetch
  return { anrop, miljo: { url: 'https://x.se', nyckel: 'hemlig', hamta } }
}

describe('radera kontot', () => {
  it('raderar bilden och sedan kontot för den som är inloggad', async () => {
    const m = miljo()
    expect(await raderaKonto('Bearer min', m.miljo)).toEqual({ status: 200 })
    expect(m.anrop).toEqual([
      { vad: 'GET /auth/v1/user', inloggning: 'Bearer min', kropp: null },
      { vad: 'DELETE /storage/v1/object/profilbilder', inloggning: 'Bearer hemlig', kropp: { prefixes: [`${ID}/bild`] } },
      { vad: `DELETE /auth/v1/admin/users/${ID}`, inloggning: 'Bearer hemlig', kropp: { should_soft_delete: false } },
    ])
  })

  it('raderar inget utan en giltig inloggning', async () => {
    const utan = miljo()
    expect((await raderaKonto(null, utan.miljo)).status).toBe(401)
    expect(utan.anrop).toHaveLength(0)
    for (const user of [new Response('{}', { status: 403 }), Response.json({}), Response.json({ id: '../andra' })]) {
      const m = miljo({ user })
      expect((await raderaKonto('Bearer anon', m.miljo)).status).toBe(401)
      expect(m.anrop).toHaveLength(1)
    }
  })

  it('behåller kontot när bilden inte gick att ta bort, och säger till när kontot inte gick att radera', async () => {
    const m = miljo({ bild: 500 })
    expect((await raderaKonto('Bearer min', m.miljo)).status).toBe(502)
    expect(m.anrop).toHaveLength(2)
    expect((await raderaKonto('Bearer min', miljo({ konto: 500 }).miljo)).status).toBe(502)
    expect((await raderaKonto('Bearer min', miljo({ user: new Response('', { status: 503 }) }).miljo)).status).toBe(502)
  })
})
