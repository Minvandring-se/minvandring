import { expect, it, vi } from 'vitest'
import { loggaUt } from './loggaUt'

const { signOut } = vi.hoisted(() => ({ signOut: vi.fn(async () => ({ error: null })) }))
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { signOut } } }))

it('loggar bara ut den här enheten, så att telefonens sparade packlista finns kvar när man loggar ut på datorn', async () => {
  await loggaUt()
  expect(signOut.mock.calls).toEqual([[{ scope: 'local' }]])
})
