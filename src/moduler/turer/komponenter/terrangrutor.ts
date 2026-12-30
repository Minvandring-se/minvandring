import { hamtaHojdruta } from '@/moduler/turer/hookar/hamtaHojdrutor'
import { FIN_FRAN, finrutor, finTerrang } from '@/moduler/turer/logik/finterrang'
import { terrangpalett, terrangruta, type Rgb } from '@/moduler/turer/logik/etappvy'

export const LAGST = 4
export const HOGST = 10
/** En ruta i public/terrang, i bildpunkter. */
export const RUTA_PX = 512

let index: Promise<ReadonlySet<string>> | null = null

/** Rutorna som finns i public/terrang, som "z/x/y". Hämtas en gång per sidladdning, och igen om det blev fel. */
export function hamtaIndex(): Promise<ReadonlySet<string>> {
  index ??= fetch('/terrang/index.json')
    .then((r) => {
      if (!r.ok) throw new Error(`Terrängkartan svarade ${r.status}`)
      return r.json() as Promise<{ rutor?: Record<string, string[]> }>
    })
    .then(({ rutor }) => {
      if (!rutor) throw new Error('Terrängkartans index har fel form')
      return new Set(Object.entries(rutor).flatMap(([z, lista]) => lista.map((r) => `${z}/${r}`)))
    })
  index.catch(() => (index = null))
  return index
}

/** Värdet av en färgvariabel som rött, grönt och blått. */
function farg(stil: CSSStyleDeclaration, namn: string): Rgb {
  const c = document.createElement('canvas')
  c.width = c.height = 1
  const g = c.getContext('2d', { willReadFrequently: true })
  if (!g) return [0, 0, 0]
  g.fillStyle = stil.getPropertyValue(namn).trim()
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return [r, gr, b]
}

/** Terrängkartans färger som de är i ett element, till exempel html för appens läge. */
export function palett(el: Element): Uint8Array {
  const stil = getComputedStyle(el)
  return terrangpalett({
    vatten: farg(stil, '--color-terrang-vatten'),
    skugga: farg(stil, '--color-terrang-skugga'),
    mark: farg(stil, '--color-terrang-mark'),
    ljus: farg(stil, '--color-terrang-ljus'),
  })
}

/** Rutan i gråskala ur public/terrang, eller en förstorad förälder. */
function hamtaGra(nyckel: string, g: CanvasRenderingContext2D, delar: number, dx: number, dy: number): Promise<ImageData> {
  return new Promise((klar, fel) => {
    const bild = new Image()
    bild.onload = () => {
      const del = RUTA_PX / delar
      g.drawImage(bild, dx * del, dy * del, del, del, 0, 0, RUTA_PX, RUTA_PX)
      klar(g.getImageData(0, 0, RUTA_PX, RUTA_PX))
    }
    bild.onerror = () => fel(new Error('Rutan gick inte att hämta'))
    bild.src = `/terrang/${nyckel}.webp`
  })
}

/**
 * En färgad ruta, 512 px. Finns rutan inte förstoras en förälder, och utan den är den vatten. klar säger när den är ritad.
 * Från FIN_FRAN ritas den sedan om skarpare ur höjdrutorna. Går de inte att hämta står den förstorade kvar.
 */
export function ritaTerrangruta(rutor: ReadonlySet<string>, farger: Uint8Array, z: number, x: number, y: number): { duk: HTMLCanvasElement; klar: Promise<void> } {
  const duk = document.createElement('canvas')
  duk.width = duk.height = RUTA_PX
  const g = duk.getContext('2d', { willReadFrequently: true })
  if (!g) return { duk, klar: Promise.resolve() }
  g.fillStyle = `rgb(${farger[0]} ${farger[1]} ${farger[2]})`
  g.fillRect(0, 0, RUTA_PX, RUTA_PX)
  const ruta = terrangruta(rutor, z, x, y, LAGST)
  if (!ruta) return { duk, klar: Promise.resolve() }

  const farga = (bild: ImageData, ton: (i: number) => number) => {
    const d = bild.data
    for (let i = 0; i < d.length; i += 4) {
      const v = ton(i / 4) * 3
      d[i] = farger[v]
      d[i + 1] = farger[v + 1]
      d[i + 2] = farger[v + 2]
    }
    g.putImageData(bild, 0, 0)
  }
  const klar = hamtaGra(ruta.nyckel, g, ruta.delar, ruta.dx, ruta.dy).then((bild) => {
    const gra = Uint8ClampedArray.from({ length: RUTA_PX * RUTA_PX }, (_, i) => bild.data[i * 4])
    farga(bild, (i) => gra[i])
    if (z < FIN_FRAN) return
    const behovs = finrutor(z, x, y)
    void Promise.all(behovs.map(hamtaHojdruta)).then(
      (data) => {
        // Har man redan zoomat vidare behövs rutan inte.
        if (!duk.isConnected) return
        const fin = finTerrang(z, x, y, RUTA_PX, new Map(behovs.map((r, i) => [r, data[i]])))
        // Sjöarna står bara i den förstorade rutan, där vatten är 0 och land minst 100.
        if (fin) farga(bild, (i) => Math.round(fin[i] * Math.min(1, Math.max(0, (gra[i] - 40) / 30))))
      },
      () => {},
    )
  })
  return { duk, klar }
}
