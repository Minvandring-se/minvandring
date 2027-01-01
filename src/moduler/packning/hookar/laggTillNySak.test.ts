import { beforeEach, expect, it, vi } from 'vitest'
import type { SakVarden } from '@/moduler/utrustning'
import { mallradFranVarden } from '@/moduler/packning/logik/packmallar'
import { laggTillNySak } from './usePackmallar'

const db = vi.hoisted(() => ({ radfel: null as object | null, forradsfel: null as object | null, rad: vi.fn(), sak: vi.fn(), koppla: vi.fn() }))
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (tabell: string) =>
      tabell === 'forradssaker'
        ? {
            insert: (sak: object) => {
              db.sak(sak)
              return { select: () => ({ single: async () => ({ data: db.forradsfel ? null : { id: 'sak1' }, error: db.forradsfel }) }) }
            },
          }
        : {
            insert: async (rader: { id: string }[]) => {
              db.rad(rader[0])
              return { error: db.radfel }
            },
            update: (andring: object) => ({
              eq: async (_: string, id: string) => {
                db.koppla(id, andring)
                return { error: null, count: 1 }
              },
            }),
          },
  },
}))

const varden = { namn: 'Kåsa', kategori: 'kok', underkategori: null, antal: 1, vikt_g: 40, typ: 'ryggsack' } as SakVarden
const rad = mallradFranVarden('m1', varden, [], 'jag')

beforeEach(() => {
  db.radfel = null
  db.forradsfel = null
  vi.clearAllMocks()
})

it('sparar saken i Mitt förråd och kopplar raden till den när rutan är ikryssad', async () => {
  expect(await laggTillNySak(rad, varden, true)).toBe('ok')
  expect(db.sak).toHaveBeenCalledWith({ ...varden, produkt_id: null })
  expect(db.koppla).toHaveBeenCalledWith(db.rad.mock.calls[0][0].id, { sak_id: 'sak1' })
})

it('rör inte förrådet när rutan inte är ikryssad', async () => {
  expect(await laggTillNySak(rad, varden, false)).toBe('ok')
  expect(db.rad).toHaveBeenCalledOnce()
  expect(db.sak).not.toHaveBeenCalled()
})

it('sparar inget i förrådet när raden inte gick att spara', async () => {
  db.radfel = {}
  expect(await laggTillNySak(rad, varden, true)).toBe('fel')
  expect(db.sak).not.toHaveBeenCalled()
})

it('säger ifrån när bara förrådet inte gick att spara', async () => {
  db.forradsfel = {}
  expect(await laggTillNySak(rad, varden, true)).toBe('utan-forrad')
  expect(db.koppla).not.toHaveBeenCalled()
})
