import { expect, it } from 'vitest'
import type { Produkt } from '@/lib/typer'
import { godkanda, importera } from './katalogimport'
import { narmaste, skillnad } from './narmast'

const filer = import.meta.glob<string>('../../../../supabase/katalog/*.csv', { query: '?raw', import: 'default', eager: true })
const katalog = Object.values(filer).flatMap((f) => godkanda(importera(f))) as unknown as Produkt[]
const namn = (text: string) => [...new Set(narmaste(katalog, text).map((p) => `${p.marke} ${p.modell}`))]
const marken = (text: string) => [...new Set(narmaste(katalog, text).map((p) => p.marke))]
const sorter = (text: string) => [...new Set(narmaste(katalog, text).map((p) => p.underkategori))].sort()

it('räknar skillnaden i tecken, och omkastade tecken som en', () => {
  expect(skillnad('opsrey', 'osprey', 2)).toBe(1)
  expect(skillnad('ospray', 'osprey', 2)).toBe(1)
  expect(skillnad('kniv', 'osprey', 2)).toBe(3)
})

it.each([
  ['ospray', 'Osprey'],
  ['opsrey', 'Osprey'],
  ['gregori', 'Gregory'],
  ['ospray ryggsäck', 'Osprey'],
  ['fjallraven kaika', 'Fjällräven'],
])('%s rättas till %s', (text, marke) => {
  expect(marken(text)).toEqual([marke])
})

it.each(['ryggsek', 'rygsäck', 'ryggsäk', 'rygsek'])('%s är ryggsäckar', (text) => {
  expect(sorter(text)).toEqual(['dagsryggsack', 'ryggsack'])
})

it('visar de närmaste storlekarna när volymen inte finns', () => {
  const ariel = namn('osprey ariel 60')
  expect(ariel.length).toBeGreaterThan(0)
  expect(ariel.every((n) => /Ariel.*(5|6|7)\d/.test(n)), ariel.join()).toBe(true)
  expect(namn('fjällräven kajka 70')[0]).toMatch(/Kajka (65|75)/)
})

it('hoppar över det som inte finns men behåller märket och sorten', () => {
  expect(marken('blå osprey ryggsäck')).toEqual(['Osprey'])
  expect(sorter('blå osprey ryggsäck')).toEqual(['dagsryggsack', 'ryggsack'])
})

it('hittar inte på något', () => {
  for (const text of ['kniv', 'skål', 'osprey kniv sovsäck', 'qwxzqwxz', '77777']) expect(namn(text), text).toEqual([])
})

it('säger inget annat när katalogen saknar sorten', () => {
  for (const text of ['torrsäck', 'första hjälpen', 'handduk', 'hängmatta', 'stövlar', 'snöskor']) expect(namn(text), text).toEqual([])
})

it('ger inget när sökningen har träffar utanför urvalet, så att Sök i alla kategorier visas', () => {
  expect(narmaste(katalog, 'osprey', (p) => p.kategori === 'sova')).toEqual([])
})
