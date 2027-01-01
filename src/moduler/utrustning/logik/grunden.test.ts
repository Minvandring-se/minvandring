import { describe, expect, it } from 'vitest'
import { underkategoriFor } from './forrad'
import { grundAdress, grundlage } from './grunden'

describe('grunden i förrådet', () => {
  it('använder sorter som finns i förrådets kategorier', () => {
    for (const g of grundlage([])) for (const s of g.sorter) expect(underkategoriFor(g.kategori, s), `${g.kategori} ${s}`).not.toBeNull()
  })

  it('ser vad som finns, också när det är en annan sort av samma sak', () => {
    const finns = (saker: string[]) => grundlage(saker.map((underkategori) => ({ underkategori }))).filter((g) => g.finns).map((g) => g.nyckel)
    expect(finns([])).toEqual([])
    expect(finns(['quilt', 'brannare', 'kudde'])).toEqual(['sovsack', 'kok'])
    expect(grundlage([{ underkategori: null }]).some((g) => g.finns)).toBe(false)
  })

  it('leder till katalogen med saken vald och sökningen ifylld', () => {
    const [ryggsack, , , kok] = grundlage([])
    expect(grundAdress(ryggsack)).toBe('/utrustning?kategori=packning&sort=ryggsack')
    expect(grundAdress(ryggsack, ' Osprey ')).toBe('/utrustning?kategori=packning&sort=ryggsack&sok=Osprey')
    expect(grundAdress(kok, 'primus')).toBe('/utrustning?kategori=kok&sok=primus')
  })
})
