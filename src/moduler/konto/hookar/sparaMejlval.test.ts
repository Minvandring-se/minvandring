import { beforeEach, expect, it, vi } from 'vitest'
import { sparaMejlval } from './sparaMejlval'

const db = vi.hoisted(() => ({ rader: [] as { user_id: string }[], fel: null as object | null, update: vi.fn(), insert: vi.fn() }))
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      update: (varden: object) => {
        db.update(varden)
        return { eq: () => ({ select: async () => ({ data: db.fel ? null : db.rader, error: db.fel }) }) }
      },
      insert: async (varden: object) => {
        db.insert(varden)
        return { error: null }
      },
    }),
  },
}))

beforeEach(() => {
  db.rader = []
  db.fel = null
  vi.clearAllMocks()
})

it('ändrar raden utan att skriva user_id när den finns', async () => {
  db.rader = [{ user_id: 'a' }]
  expect(await sparaMejlval('a', 'mejl_vanforfragan', false)).toBe(true)
  expect(db.update).toHaveBeenCalledWith({ mejl_vanforfragan: false })
  expect(db.insert).not.toHaveBeenCalled()
})

it('skapar raden när den saknas', async () => {
  expect(await sparaMejlval('a', 'mejl_vanforfragan', false)).toBe(true)
  expect(db.insert).toHaveBeenCalledWith({ user_id: 'a', mejl_vanforfragan: false })
})

it('säger ifrån när databasen svarar med ett fel', async () => {
  db.fel = {}
  expect(await sparaMejlval('a', 'mejl_vanforfragan', false)).toBe(false)
  expect(db.insert).not.toHaveBeenCalled()
})
