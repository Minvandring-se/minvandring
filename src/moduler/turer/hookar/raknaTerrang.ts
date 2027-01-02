import { hamtaFil, packaUpp } from '@/moduler/turer/hookar/bygg3d'
import { hamtaEgnaHojder } from '@/moduler/turer/hookar/hamtaHojdrutor'
import { FIN_FRAN, finrutor, finTerrang } from '@/moduler/turer/logik/finterrang'
import { arVattenruta, backbredd, laggIBanan, vattenlage, type Vattenruta } from '@/moduler/turer/logik/vattenruta'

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

// Rutorna bredvid varandra på kartan ligger oftast i samma vattenruta.
const FLEST = 12
const vattenrutor = new Map<string, Promise<Vattenruta>>()

function hamtaVatten(nyckel: string): Promise<Vattenruta> {
  const finns = vattenrutor.get(nyckel)
  if (finns) return finns
  const ny = hamtaFil(`/vatten/${nyckel.replace('/', '_')}.bin`).then(async (r) => {
    const ruta: unknown = JSON.parse(new TextDecoder().decode(await packaUpp(await r.arrayBuffer())))
    if (!arVattenruta(ruta)) throw new Error('Vattenrutan har fel form')
    return ruta
  })
  vattenrutor.set(nyckel, ny)
  ny.catch(() => vattenrutor.delete(nyckel))
  if (vattenrutor.size > FLEST) vattenrutor.delete(vattenrutor.keys().next().value!)
  return ny
}

/** Hur mycket av varje bildpunkt som är vatten, 0 till 255 i alfakanalen. */
function ritaVatten({ ytor, linjer }: Vattenruta, z: number, { skala, dx, dy }: ReturnType<typeof vattenlage>): Uint8ClampedArray {
  const g = penna()
  g.setTransform(skala, 0, 0, skala, dx, dy)
  g.beginPath()
  for (const ring of ytor) laggIBanan(g, ring, 0, true)
  g.fill('evenodd')
  g.lineCap = g.lineJoin = 'round'
  for (const storlek of [1, 2, 3]) {
    const bredd = backbredd(storlek, z)
    if (bredd === 0) continue
    g.beginPath()
    for (const linje of linjer) if (linje[0] === storlek) laggIBanan(g, linje, 1, false)
    g.lineWidth = bredd / skala
    g.stroke()
  }
  return g.getImageData(0, 0, RUTA_PX, RUTA_PX).data
}

/** Rutan i terrängkartan i appens färger: ur public/terrang, och nära också ur höjderna. */
export async function raknaTerrang({ z, x, y, ruta: { nyckel, delar, dx, dy }, farger }: Terranguppdrag): Promise<ImageData> {
  const lage = vattenlage(z, x, y, RUTA_PX)
  const [kalla, hojder, vatten] = await Promise.all([
    hamtaFil(`/terrang/${nyckel}.webp`).then(async (r) => createImageBitmap(await r.blob())),
    z < FIN_FRAN ? null : hamtaEgnaHojder(finrutor(z, x, y)).catch(() => null),
    z < FIN_FRAN ? null : hamtaVatten(lage.nyckel).catch(() => null),
  ])
  const g = penna()
  const del = RUTA_PX / delar
  g.drawImage(kalla, dx * del, dy * del, del, del, 0, 0, RUTA_PX, RUTA_PX)
  kalla.close()
  const bild = g.getImageData(0, 0, RUTA_PX, RUTA_PX)
  const fin = hojder && finTerrang(z, x, y, RUTA_PX, hojder)
  // Utan vattenrutan står sjöarna bara i den förstorade rutan, där vatten är 0 och land minst 100.
  const blott = fin && vatten && ritaVatten(vatten, z, lage)
  const d = bild.data
  for (let i = 0; i < d.length; i += 4) {
    const v = (fin ? Math.round(fin[i / 4] * (blott ? 1 : Math.min(1, Math.max(0, (d[i] - 40) / 30)))) : d[i]) * 3
    const a = blott ? blott[i + 3] / 255 : 0
    for (let k = 0; k < 3; k++) d[i + k] = farger[v + k] + (farger[k] - farger[v + k]) * a
  }
  return bild
}
