import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { lasSession, sessionsnyckel } from './session'

describe('inloggningen utan nät', () => {
  it('har samma nyckel som Supabase använder själv, så att ingen loggas ut', () => {
    for (const adress of ['https://abcdef.supabase.co', 'http://127.0.0.1:54321']) {
      const klient = createClient(adress, 'nyckel', { auth: { persistSession: false } }) as unknown as { auth: { storageKey: string } }
      expect(sessionsnyckel(adress)).toBe(klient.auth.storageKey)
    }
  })

  it('läser inloggningen också när den har gått ut', () => {
    const s = { access_token: 'a', refresh_token: 'r', expires_at: 1, user: { id: 'jag' } }
    expect(lasSession(() => ({ getItem: () => JSON.stringify(s) }), 'k')).toEqual(s)
  })

  it('är null när man är utloggad, när innehållet är trasigt och när lagringen är avstängd', () => {
    expect(lasSession(() => ({ getItem: () => null }), 'k')).toBeNull()
    expect(lasSession(() => ({ getItem: () => '{' }), 'k')).toBeNull()
    expect(lasSession(() => ({ getItem: () => '{"user":{}}' }), 'k')).toBeNull()
    expect(
      lasSession(() => {
        throw new Error('avstängd')
      }, 'k'),
    ).toBeNull()
    expect(lasSession(() => ({ getItem: () => '{}' }), null)).toBeNull()
  })
})
