import { beforeEach, expect, it, vi } from 'vitest'
import type { Forradssak } from '@/lib/typer'
import { nyaRader } from '@/moduler/packning/logik/behov'
import type { Sparplan } from '@/moduler/packning/logik/tillPacklistan'
import { sparaNyaSaker } from './usePacklista'
import { sparaPlan } from './useTillPacklistan'

const db = vi.hoisted(() => ({ sparat: [] as [string, Record<string, unknown>[]][] }))
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (tabell: string) => ({
      upsert: (rader: Record<string, unknown>[]) => {
        db.sparat.push([tabell, rader])
        return Object.assign(Promise.resolve({ error: null }), { select: async () => ({ data: rader.map((r) => ({ id: r.id })), error: null }) })
      },
    }),
  },
}))

const sak = (id: string) => ({ id, produkt_id: `p-${id}`, namn: id, kategori: 'kok', underkategori: 'brannare', antal: 1, vikt_g: 100, typ: 'ryggsack', notering: null, produkter: { id: 'p' } }) as unknown as Forradssak
const plan = (): Sparplan => ({ andringar: [], modeller: [], nya: nyaRader([sak('egen'), sak('katalog')], 't1', { som: 'jag', id: 'd1' }, 'd1') })
const kopplade = () => db.sparat.filter(([t]) => t === 'packrad_sak').flatMap(([, r]) => r.map((k) => k.sak_id))

beforeEach(() => {
  db.sparat = []
})

it('en sak ur katalogen som inte sparas i förrådet blir en rad utan koppling', async () => {
  expect(await sparaPlan(plan(), 't1', new Set(['katalog']))).toBe('ok')
  expect(db.sparat.find(([t]) => t === 'packrader')?.[1].map((r) => r.namn)).toEqual(['egen', 'katalog'])
  expect(kopplade()).toEqual(['egen'])
})

it('sparas den i förrådet minns raden den', async () => {
  expect(await sparaPlan(plan(), 't1', new Set())).toBe('ok')
  expect(kopplade()).toEqual(['egen', 'katalog'])
})

it('nya saker i förrådet får sitt id och bara förrådets kolumner', async () => {
  expect(await sparaNyaSaker([sak('katalog')])).toBe(true)
  expect(db.sparat).toEqual([['forradssaker', [{ id: 'katalog', produkt_id: 'p-katalog', namn: 'katalog', kategori: 'kok', underkategori: 'brannare', antal: 1, vikt_g: 100, typ: 'ryggsack', notering: null, storlek: null }]]])
})
