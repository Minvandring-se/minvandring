import { describe, expect, it } from 'vitest'
import { efterSortbyte, egenskapsfalt, egenskapstexter, medGissadSort, tolkaEgenskaper } from './egenProdukt'
import { KATEGORIER, faltFran, sakdetaljer } from './forrad'
import { tolkaEgenskap } from './produktegenskaper'
import type { Forradssak } from '@/lib/typer'

const UNDER = KATEGORIER.flatMap((k) => k.under.map((u) => u.nyckel))
const alla = (under: string) => {
  const { viktiga, ovriga } = egenskapsfalt(under)
  return [...viktiga, ...ovriga]
}

describe('egenskapsfalt', () => {
  it('visar kapaciteten för en powerbank bland de viktigaste', () => {
    expect(egenskapsfalt('powerbank').viktiga.map((e) => e.nyckel)).toContain('kapacitet_mah')
  })

  it('frågar aldrig om det som bara gäller katalogen', () => {
    for (const under of UNDER) {
      const nycklar = alla(under).map((e) => e.nyckel)
      expect(nycklar, under).not.toContain('viktstorlek')
      expect(nycklar, under).not.toContain('temperaturstandard')
    }
  })

  it('visar bara val som passar sorten, och ingen fråga med ett enda svar', () => {
    const typ = alla('keps').find((e) => e.nyckel === 'typ')
    expect(typ?.sort === 'val' && typ.val).toEqual(['keps', 'hatt'])
    expect(alla('trosor').some((e) => e.nyckel === 'plagg')).toBe(false)
  })

  it('ett komplett kök får välja typ fast volymen inte är ifylld', () => {
    expect(alla('komplett_kok').some((e) => e.nyckel === 'typ')).toBe(true)
  })

  it('döljer aldrig fält utan att något visas direkt', () => {
    for (const under of UNDER) {
      const { viktiga, ovriga } = egenskapsfalt(under)
      if (ovriga.length > 0) expect(viktiga.length, under).toBeGreaterThan(0)
    }
  })

  it('varje val i listorna går att spara', () => {
    for (const under of UNDER)
      for (const e of alla(under)) if (e.sort === 'val') for (const v of e.val) expect(tolkaEgenskap(e, v), `${under} ${e.nyckel}`).toEqual({ varde: v })
  })

  it('en sort utan egenskaper och ingen sort alls ger inga fält', () => {
    expect(alla('bocker')).toEqual([])
    expect(alla('')).toEqual([])
  })
})

describe('tolkaEgenskaper', () => {
  it('tolkar tal med mellanrum och decimalkomma och hoppar över tomma fält', () => {
    expect(tolkaEgenskaper('powerbank', { kapacitet_mah: '10 000' })).toEqual({ ok: true, varden: { kapacitet_mah: 10000 } })
    expect(tolkaEgenskaper('vattendunk', { volym_l: '2,5' })).toEqual({ ok: true, varden: { volym_l: 2.5 } })
    expect(tolkaEgenskaper('powerbank', { kapacitet_mah: '  ' })).toEqual({ ok: true, varden: null })
  })

  it('säger vilket fält som är fel och vad som går att skriva', () => {
    expect(tolkaEgenskaper('solpanel', { max_effekt_w: 'mycket' })).toEqual({ ok: false, fel: { max_effekt_w: 'Skriv ett tal mellan 1 och 300 W.' } })
    expect(tolkaEgenskaper('hangmatta', { max_last_kg: '900' })).toHaveProperty('fel.max_last_kg')
  })

  it('sparar bara det som hör till sorten', () => {
    expect(tolkaEgenskaper('klocka', { kapacitet_mah: '10000', gps: 'ja' })).toEqual({ ok: true, varden: { gps: true } })
  })

  it('det sparade går att öppna och spara igen', () => {
    const varden = { batteritid_h: 40, sos: true, laddport: 'usb-c' }
    expect(tolkaEgenskaper('kommunikation', egenskapstexter(varden))).toEqual({ ok: true, varden })
    expect(egenskapstexter({ volym_l: 2.5, vattentat: false })).toEqual({ volym_l: '2,5', vattentat: 'nej' })
    expect(egenskapstexter(null)).toEqual({})
  })
})

describe('efterSortbyte', () => {
  it('tömmer val som inte finns i den nya sorten och behåller resten', () => {
    expect(efterSortbyte('keps', { typ: 'mossa', volym_l: '3' })).toEqual({ typ: '', volym_l: '3' })
    expect(efterSortbyte('keps', { typ: 'hatt' })).toEqual({ typ: 'hatt' })
  })
})

describe('medGissadSort', () => {
  it('föreslår sorten från namnet och behåller den medan man skriver vidare', () => {
    const med = medGissadSort(faltFran(undefined, { namn: 'Gas 230' }))
    expect(med).toMatchObject({ kategori: 'kok', underkategori: 'bransle', typ: 'forbrukas' })
    expect(medGissadSort({ ...med, namn: 'Lyckosten' })).toMatchObject({ kategori: 'kok', underkategori: 'bransle' })
  })

  it('lämnar sorten tom när namnet inte säger något', () => {
    expect(medGissadSort(faltFran(undefined, { namn: 'Lyckosten' }))).toMatchObject({ kategori: '', underkategori: '' })
  })

  it('kategorin som var vald i sökningen går före namnet', () => {
    expect(medGissadSort(faltFran(undefined, { namn: 'Mugg', kategori: 'kok' }), 'kok')).toMatchObject({ kategori: 'kok', underkategori: 'kasa' })
    expect(medGissadSort(faltFran(undefined, { namn: 'Mugg', kategori: 'ovrigt' }), 'ovrigt')).toMatchObject({ kategori: 'ovrigt', underkategori: '' })
  })
})

describe('sakdetaljer för en egen produkt', () => {
  const sak = { id: 'a', produkt_id: null, namn: 'Anker', kategori: 'prylar', underkategori: 'powerbank', antal: 1, vikt_g: 180, typ: 'ryggsack', notering: null, skapad: '' } as unknown as Forradssak

  it('visar egenskaperna som för en produkt ur katalogen', () => {
    const { viktiga } = sakdetaljer({ ...sak, egenskaper: { kapacitet_mah: 10000 } })
    expect(viktiga).toHaveLength(1)
    expect(viktiga[0].varde).toMatch(/^10.?000 mAh$/)
  })

  it('utan egenskaper är listorna tomma', () => {
    expect(sakdetaljer(sak)).toMatchObject({ viktiga: [], ovriga: [] })
  })
})
