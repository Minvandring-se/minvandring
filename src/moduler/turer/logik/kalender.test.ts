import { describe, expect, it } from 'vitest'
import { dagtext, flyttaDagManad, flyttaManad, kortDag, manadsdagar, manadstext, valjDag } from './kalender'

describe('valjDag', () => {
  const tomt = { avresa: '', hemkomst: '' }

  it('väljer avresan och sedan hemkomsten i samma kalender', () => {
    const ett = valjDag(tomt, 'avresa', '2027-07-10')
    expect(ett).toEqual({ val: { avresa: '2027-07-10', hemkomst: '' }, nasta: 'hemkomst' })
    expect(valjDag(ett.val, 'hemkomst', '2027-07-14')).toEqual({ val: { avresa: '2027-07-10', hemkomst: '2027-07-14' }, nasta: 'klar' })
  })

  it('låter hemkomsten vara samma dag', () => {
    expect(valjDag({ avresa: '2027-07-10', hemkomst: '' }, 'hemkomst', '2027-07-10').nasta).toBe('klar')
  })

  it('en dag före avresan blir ny avresa, så att hemkomsten aldrig hamnar före', () => {
    expect(valjDag({ avresa: '2027-07-10', hemkomst: '' }, 'hemkomst', '2027-07-08')).toEqual({ val: { avresa: '2027-07-08', hemkomst: '' }, nasta: 'hemkomst' })
  })

  it('behåller hemkomsten när avresan flyttas, om den inte hamnar före', () => {
    const val = { avresa: '2027-07-10', hemkomst: '2027-07-14' }
    expect(valjDag(val, 'avresa', '2027-07-12').val.hemkomst).toBe('2027-07-14')
    expect(valjDag(val, 'avresa', '2027-07-20').val.hemkomst).toBe('')
  })

  it('börjar med avresan om man trycker på hemkomst först', () => {
    expect(valjDag(tomt, 'hemkomst', '2027-07-10').nasta).toBe('hemkomst')
  })
})

describe('månaderna', () => {
  it('börjar på måndag och har rätt antal dagar', () => {
    const juli = manadsdagar('2027-07')
    expect(juli.slice(0, 4)).toEqual([null, null, null, '2027-07-01'])
    expect(juli.at(-1)).toBe('2027-07-31')
    expect(manadsdagar('2027-02')[0]).toBe('2027-02-01')
    expect(manadsdagar('2028-02').at(-1)).toBe('2028-02-29')
  })

  it('flyttar över årsskiftet och till månadens sista dag', () => {
    expect(flyttaManad('2026-12', 1)).toBe('2027-01')
    expect(flyttaManad('2027-01', -1)).toBe('2026-12')
    expect(flyttaDagManad('2027-01-31', 1)).toBe('2027-02-28')
  })

  it('skriver månaden och dagen på svenska', () => {
    expect(manadstext('2027-07')).toBe('Juli 2027')
    expect(dagtext('2027-07-10')).toBe('lördag 10 juli 2027')
    expect(kortDag('2027-09-11')).toBe('lör 11 sep 2027')
  })
})
