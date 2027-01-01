import { hamtaFil } from '@/moduler/turer/hookar/bygg3d'
import { hamtaEgnaHojder } from '@/moduler/turer/hookar/hamtaHojdrutor'
import { FIN_FRAN, finrutor, finTerrang } from '@/moduler/turer/logik/finterrang'

/** En ruta i public/terrang, i bildpunkter. */
export const RUTA_PX = 512

/** En ruta att räkna ut. Går att skicka till en worker. */
export interface Terranguppdrag {
  z: number
  x: number
  y: number
  /** Rutan i public/terrang, eller delen av en förälder. */
  ruta: { nyckel: string; delar: number; dx: number; dy: number }
  /** Rött, grönt och blått för varje gråton. */
  farger: Uint8Array
}

function penna(): OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D {
  const duk = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: RUTA_PX, height: RUTA_PX }) : new OffscreenCanvas(RUTA_PX, RUTA_PX)
  const g = duk.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null
  if (!g) throw new Error('Kartrutan gick inte att rita')
  return g
}

/** Rutan i terrängkartan i appens färger: ur public/terrang, och nära också ur höjderna. */
export async function raknaTerrang({ z, x, y, ruta: { nyckel, delar, dx, dy }, farger }: Terranguppdrag): Promise<ImageData> {
  const [kalla, hojder] = await Promise.all([
    hamtaFil(`/terrang/${nyckel}.webp`).then(async (r) => createImageBitmap(await r.blob())),
    z < FIN_FRAN ? null : hamtaEgnaHojder(finrutor(z, x, y)).catch(() => null),
  ])
  const g = penna()
  const del = RUTA_PX / delar
  g.drawImage(kalla, dx * del, dy * del, del, del, 0, 0, RUTA_PX, RUTA_PX)
  kalla.close()
  const bild = g.getImageData(0, 0, RUTA_PX, RUTA_PX)
  const fin = hojder && finTerrang(z, x, y, RUTA_PX, hojder)
  const d = bild.data
  for (let i = 0; i < d.length; i += 4) {
    // Sjöarna står bara i den förstorade rutan, där vatten är 0 och land minst 100.
    const v = (fin ? Math.round(fin[i / 4] * Math.min(1, Math.max(0, (d[i] - 40) / 30))) : d[i]) * 3
    d[i] = farger[v]
    d[i + 1] = farger[v + 1]
    d[i + 2] = farger[v + 2]
  }
  return bild
}
