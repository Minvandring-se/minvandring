import { describe, expect, it } from 'vitest'
import { katalogvalFranAdress, katalogvalTillAdress } from './katalogval'

describe('katalogval i adressen', () => {
  it('läser kategorin och sorten och stoppar det som inte finns', () => {
    expect(katalogvalFranAdress(new URLSearchParams('kategori=talt&sort=talt'))).toEqual({ kategori: 'talt', underkategori: 'talt' })
    expect(katalogvalFranAdress(new URLSearchParams('kategori=talt&sort=regnklader'))).toEqual({ kategori: 'talt', underkategori: '' })
    expect(katalogvalFranAdress(new URLSearchParams('kategori=finnsinte&sort=talt'))).toEqual({ kategori: '', underkategori: '' })
  })
  it('skriver valet och behåller resten av adressen', () => {
    expect(katalogvalTillAdress({ kategori: 'talt', underkategori: 'talt' }, new URLSearchParams('produkt=x')).toString()).toBe('produkt=x&kategori=talt&sort=talt')
    expect(katalogvalTillAdress({ kategori: '', underkategori: 'talt' }, new URLSearchParams('kategori=talt&sort=talt')).toString()).toBe('')
  })
})
