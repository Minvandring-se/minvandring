import { createClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

/** En anslutning som aldrig når nätet, så att Supabases egna kanaler går att prova på riktigt. */
class IngetNat {
  readyState = 0
  send() {}
  close() {}
}
const klient = vi.hoisted(() => ({ supabase: null as unknown }))
vi.mock('@/lib/supabase', () => klient)
const riktig = createClient('http://localhost:1', 'x', { realtime: { transport: IngetNat as never }, auth: { persistSession: false, autoRefreshToken: false } })
klient.supabase = riktig
const { lyssnaPaTuren } = await import('./turkanal')

describe('lyssnaPaTuren med Supabases riktiga kanaler', () => {
  // Översikten och rutan med frågorna efter turen läser samma packlista samtidigt. Samma kanalnamn två gånger gav ett fel
  // som fällde hela sidan.
  it('går att använda två gånger för samma tur, och den ena slutar utan att den andra gör det', () => {
    const packlista = [{ tabell: 'packrader', visas: () => true }]
    const slutaForsta = lyssnaPaTuren('packlista', 't', packlista, () => {})
    const slutaAndra = lyssnaPaTuren('packlista', 't', packlista, () => {})
    expect(new Set(riktig.getChannels().map((k) => k.topic)).size).toBe(2)
    const [forsta] = riktig.getChannels()
    slutaAndra()
    expect(riktig.getChannels()).toContain(forsta)
    slutaForsta()
  })
})
