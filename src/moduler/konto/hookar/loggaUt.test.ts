import { beforeEach, expect, it, vi } from 'vitest'
import { loggaUt, loggaUtOverallt } from './loggaUt'

const { signOut, glomAllt } = vi.hoisted(() => ({
  signOut: vi.fn(async (_val: { scope: string }): Promise<{ error: object | null }> => ({ error: null })),
  glomAllt: vi.fn(),
}))
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { signOut } } }))
vi.mock('@/lib/utanNat', () => ({ glomAllt, telefonen: () => null }))

beforeEach(() => vi.clearAllMocks())

it('loggar bara ut den här enheten, så att telefonens sparade packlista finns kvar när man loggar ut på datorn', async () => {
  await loggaUt()
  expect(signOut.mock.calls).toEqual([[{ scope: 'local' }]])
  expect(glomAllt).toHaveBeenCalledOnce()
})

it('loggar ut alla enheter och raderar det sparade', async () => {
  expect(await loggaUtOverallt()).toBe(true)
  expect(signOut.mock.calls).toEqual([[{ scope: 'global' }]])
  expect(glomAllt).toHaveBeenCalledOnce()
})

it('säger ifrån och behåller det sparade när alla enheter inte gick att logga ut', async () => {
  signOut.mockResolvedValueOnce({ error: {} })
  expect(await loggaUtOverallt()).toBe(false)
  expect(glomAllt).not.toHaveBeenCalled()
})
