// Kategorin och sorten i Utrustningskatalogen står i adressen (?kategori=talt&sort=talt), så att valet finns kvar när
// sidan laddas om och går att länka till.
import { arKategori, underkategoriFor, type KategoriNyckel } from './forrad'

export interface Katalogval {
  kategori: KategoriNyckel | ''
  underkategori: string
}

/** Valet i adressen. En kategori eller sort som inte finns räknas som inget val. */
export function katalogvalFranAdress(p: URLSearchParams): Katalogval {
  const k = p.get('kategori')
  const kategori = arKategori(k) ? k : ''
  const u = p.get('sort') ?? ''
  return { kategori, underkategori: kategori && underkategoriFor(kategori, u) ? u : '' }
}

/** Skriver valet i adressen. Resten av adressen, till exempel den öppna produkten, följer med. */
export function katalogvalTillAdress(val: Katalogval, forut: URLSearchParams): URLSearchParams {
  const p = new URLSearchParams(forut)
  if (val.kategori) p.set('kategori', val.kategori)
  else p.delete('kategori')
  if (val.kategori && val.underkategori) p.set('sort', val.underkategori)
  else p.delete('sort')
  return p
}
