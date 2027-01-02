import { beforeEach, describe, expect, it, vi } from 'vitest'
import { glomAlltSett, glomEfterAnrop, glomVidAndring, hamtaOchMinns, senastSett } from './senastSett'

const adress = (del: string) => `https://x.supabase.co/rest/v1/${del}?id=eq.1`
const minns = (nyckel: string, data: unknown = nyckel) => hamtaOchMinns(nyckel, async () => data)

describe('senastSett', () => {
  beforeEach(() => glomAlltSett())

  it('minns det som hämtades, men inte ett misslyckat försök eller något gammalt', async () => {
    await minns('etapper:t', [1])
    await minns('etapper:t', null)
    expect(senastSett('etapper:t')).toEqual([1])
    expect(senastSett('etapper:annan')).toBeUndefined()
    expect(senastSett('etapper:t', Date.now() + 11 * 60_000)).toBeUndefined()
  })

  it('glömmer bara det som ändringen gäller', async () => {
    await Promise.all(['packlista:t', 'matplan:t', 'etapper:t'].map((n) => minns(n)))
    glomEfterAnrop(adress('packstatus'), 'POST')
    glomEfterAnrop(adress('rpc/ta_ratt'), 'POST')
    expect(['packlista:t', 'matplan:t', 'etapper:t'].map((n) => senastSett(n))).toEqual([undefined, undefined, 'etapper:t'])
  })

  it('glömmer allt vid en ändring som kan röra flera saker, men inget när man läser', async () => {
    await minns('etapper:t')
    glomEfterAnrop(adress('deltagare'), 'GET')
    glomEfterAnrop(adress('rpc/kostbehov_i_tur'), 'POST')
    expect(senastSett('etapper:t')).toBe('etapper:t')
    glomEfterAnrop(adress('deltagare'), 'DELETE')
    expect(senastSett('etapper:t')).toBeUndefined()
  })

  it('minns inte en hämtning som började före en ändring, eller som är äldre än den som visas', async () => {
    let svara: (data: string) => void = () => {}
    const sen = () => hamtaOchMinns('etapper:t', () => new Promise<string>((r) => (svara = r)))
    const forsta = sen()
    glomEfterAnrop(adress('etapper'), 'PATCH')
    svara('gammal')
    await forsta
    expect(senastSett('etapper:t')).toBeUndefined()
    const andra = sen()
    await minns('etapper:t', 'ny')
    svara('gammal')
    await andra
    expect(senastSett('etapper:t')).toBe('ny')
  })

  it('glömmer också när ändringen är klar, även om den misslyckas', async () => {
    const skicka = glomVidAndring(
      vi.fn(async () => {
        await minns('uppgifter:t')
        throw new Error('nät')
      }),
    )
    await expect(skicka(adress('uppgifter'), { method: 'PATCH' })).rejects.toThrow('nät')
    expect(senastSett('uppgifter:t')).toBeUndefined()
  })
})
