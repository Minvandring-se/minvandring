import { beforeEach, expect, it, vi } from 'vitest'
import { raderaKontot } from './raderaKonto'

const { invoke, glomAllt } = vi.hoisted(() => ({
  invoke: vi.fn(async (): Promise<{ data: object | null; error: object | null }> => ({ data: { raderat: true }, error: null })),
  glomAllt: vi.fn(),
}))
vi.mock('@/lib/supabase', () => ({ supabase: { functions: { invoke } } }))
vi.mock('@/lib/utanNat', () => ({ glomAllt, telefonen: () => null }))

beforeEach(() => vi.clearAllMocks())

it('raderar det sparade på enheten när kontot är raderat', async () => {
  expect(await raderaKontot()).toBe(true)
  expect(glomAllt).toHaveBeenCalledOnce()
})

it('behåller det sparade när kontot inte gick att radera', async () => {
  invoke.mockResolvedValueOnce({ data: null, error: {} })
  expect(await raderaKontot()).toBe(false)
  invoke.mockResolvedValueOnce({ data: {}, error: null })
  expect(await raderaKontot()).toBe(false)
  expect(glomAllt).not.toHaveBeenCalled()
})
