import { HOJDZOOM, hojdrutorFor, profilForLinje } from '@/moduler/turer/logik/hojdrutor'
import type { Punkt } from '@/moduler/turer/logik/karta'
import type { Hojdprofil } from '@/moduler/turer/logik/ledhojd'

// En ruta är 256 kB i minnet, så bara de senaste sparas.
const FLEST = 64
const rutor = new Map<string, Promise<Uint8ClampedArray>>()

async function hamta(ruta: string): Promise<Uint8ClampedArray> {
  // Rutorna ligger hos en öppen tjänst och hämtas genom vår egen adress (vercel.json), så att de går att läsa här.
  const svar = await fetch(`/hojdrutor/${HOJDZOOM}/${ruta}.png`)
  if (!svar.ok) throw new Error(`Höjdrutan svarade ${svar.status}`)
  // Färgerna är höjder och får inte räknas om till skärmens färgrymd.
  const bild = await createImageBitmap(await svar.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d', { willReadFrequently: true })
  if (!g) throw new Error('Höjdrutan gick inte att läsa')
  g.drawImage(bild, 0, 0)
  bild.close()
  return g.getImageData(0, 0, 256, 256).data
}

/** Bildpunkterna i en höjdruta, "x/y" vid HOJDZOOM. */
export function hamtaHojdruta(ruta: string): Promise<Uint8ClampedArray> {
  const finns = rutor.get(ruta)
  if (finns) return finns
  const ny = hamta(ruta)
  rutor.set(ruta, ny)
  ny.catch(() => rutor.delete(ruta))
  if (rutor.size > FLEST) rutor.delete(rutor.keys().next().value!)
  return ny
}

/** Höjdkurvan för en egen linje. Bara kartrutans nummer skickas, aldrig linjen. */
export async function hamtaLinjeprofil(linje: readonly Punkt[]): Promise<Hojdprofil | null> {
  const behovs = hojdrutorFor(linje)
  const data = await Promise.all(behovs.map(hamtaHojdruta))
  return profilForLinje(linje, new Map(behovs.map((r, i) => [r, data[i]])))
}
