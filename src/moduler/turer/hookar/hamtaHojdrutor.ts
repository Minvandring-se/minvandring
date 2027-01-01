import { hamtaFil, packaUpp } from '@/moduler/turer/hookar/bygg3d'
import { HOJDZOOM, hojderUrFarger, hojderUrRuta, hojdrutorFor, profilForLinje, RUTA_PX } from '@/moduler/turer/logik/hojdrutor'
import type { Punkt } from '@/moduler/turer/logik/karta'
import type { Hojdprofil } from '@/moduler/turer/logik/ledhojd'

// En ruta är 256 kB i minnet, så bara de senaste sparas.
const FLEST = 64
const rutor = new Map<string, Promise<Float32Array>>()

let index: Promise<ReadonlySet<string>> | null = null

/** Rutorna som finns i public/hojd, som "x/y" vid HOJDZOOM. */
function hamtaEgna(): Promise<ReadonlySet<string>> {
  index ??= hamtaFil('/hojd/index.json').then(async (r) => new Set(((await r.json()) as { rutor: string[] }).rutor))
  index.catch(() => (index = null))
  return index
}

const hamtaEgen = async (ruta: string) => hojderUrRuta(await packaUpp(await (await hamtaFil(`/hojd/${ruta.replace('/', '_')}.bin`)).arrayBuffer()))

async function hamtaOppen(ruta: string): Promise<Float32Array> {
  // Rutorna ligger hos en öppen tjänst och hämtas genom vår egen adress (vercel.json), så att de går att läsa här.
  const svar = await hamtaFil(`/hojdrutor/${HOJDZOOM}/${ruta}.png`)
  // Färgerna är höjder och får inte räknas om till skärmens färgrymd.
  const bild = await createImageBitmap(await svar.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const c = document.createElement('canvas')
  c.width = c.height = RUTA_PX
  const g = c.getContext('2d', { willReadFrequently: true })
  if (!g) throw new Error('Höjdrutan gick inte att läsa')
  g.drawImage(bild, 0, 0)
  bild.close()
  return hojderUrFarger(g.getImageData(0, 0, RUTA_PX, RUTA_PX).data)
}

function spara(ruta: string, hamta: (ruta: string) => Promise<Float32Array>): Promise<Float32Array> {
  const finns = rutor.get(ruta)
  if (finns) return finns
  const ny = hamta(ruta)
  rutor.set(ruta, ny)
  ny.catch(() => rutor.delete(ruta))
  if (rutor.size > FLEST) rutor.delete(rutor.keys().next().value!)
  return ny
}

/**
 * Höjderna i våra egna rutor bland dem som behövs. Terrängkartan ritas bara av dem, för de öppna rutorna är ihopsatta av
 * källor som inte stämmer med varandra, och då blir det streck och kanter på kartan.
 */
export async function hamtaEgnaHojder(behovs: readonly string[]): Promise<Map<string, Float32Array>> {
  const egna = await hamtaEgna()
  return new Map(await Promise.all(behovs.filter((r) => egna.has(r)).map(async (r) => [r, await spara(r, hamtaEgen)] as const)))
}

/** Höjdkurvan för en egen linje. Bara kartrutans nummer skickas, aldrig linjen. */
export async function hamtaLinjeprofil(linje: readonly Punkt[]): Promise<Hojdprofil | null> {
  const behovs = hojdrutorFor(linje)
  const egna = await hamtaEgna().catch(() => new Set<string>())
  const data = await Promise.all(behovs.map((r) => spara(r, egna.has(r) ? hamtaEgen : hamtaOppen)))
  return profilForLinje(linje, new Map(behovs.map((r, i) => [r, data[i]])))
}
