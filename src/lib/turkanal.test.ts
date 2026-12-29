import { describe, expect, it, vi } from 'vitest'

type Svar = (h: { old: Record<string, unknown> }) => void
const falsk = vi.hoisted(() => ({ lyssnare: [] as { val: { event: string; table: string; filter?: string }; svar: unknown }[], status: null as unknown, borttagen: 0 }))
vi.mock('@/lib/supabase', () => {
  const kanal = {
    on: (_: string, val: { event: string; table: string; filter?: string }, svar: unknown) => {
      falsk.lyssnare.push({ val, svar })
      return kanal
    },
    subscribe: (s: unknown) => {
      falsk.status = s
      return kanal
    },
  }
  return { supabase: { channel: () => kanal, removeChannel: () => falsk.borttagen++ } }
})
const { lyssnaPaTuren } = await import('./turkanal')

describe('lyssnaPaTuren', () => {
  it('säger till om ändringar i turen, borttagna rader som visas och när kanalen kopplas upp igen', () => {
    const vid = vi.fn()
    const sluta = lyssnaPaTuren('etapper', 't', [{ tabell: 'etapper', visas: (g) => g.id === 'min' }], vid)
    const skicka = (event: string, old = {}) => (falsk.lyssnare.find((l) => l.val.event === event)!.svar as Svar)({ old })
    expect(falsk.lyssnare.map((l) => [l.val.event, l.val.filter])).toEqual([
      ['INSERT', 'tur_id=eq.t'],
      ['UPDATE', 'tur_id=eq.t'],
      ['DELETE', undefined],
    ])
    skicka('INSERT')
    skicka('UPDATE')
    expect(vid).toHaveBeenCalledTimes(2)
    // En rad i någon annans tur hämtar inget.
    skicka('DELETE', { id: 'annans' })
    expect(vid).toHaveBeenCalledTimes(2)
    skicka('DELETE', { id: 'min' })
    expect(vid).toHaveBeenCalledTimes(3)

    const status = falsk.status as (s: string) => void
    status('SUBSCRIBED')
    expect(vid).toHaveBeenCalledTimes(3)
    status('CHANNEL_ERROR')
    status('SUBSCRIBED')
    expect(vid).toHaveBeenCalledTimes(4)
    sluta()
    expect(falsk.borttagen).toBe(1)
  })
})
