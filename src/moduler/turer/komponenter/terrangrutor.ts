import { raknaIBakgrunden } from '@/moduler/turer/hookar/terrangko'
import { RUTA_PX } from '@/moduler/turer/hookar/raknaTerrang'
import { terrangpalett, terrangruta, type Rgb } from '@/moduler/turer/logik/etappvy'

export const LAGST = 4
export const HOGST = 10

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

/**
 * En färgad ruta, 512 px. Finns rutan inte förstoras en förälder, och utan den är den vatten. klar säger när den är ritad.
 * Från FIN_FRAN ritas den skarpare ur höjdrutorna. Går de inte att hämta visas den förstorade. Räknas i bakgrunden, så
 * att kartan inte hackar. avbryt säger att rutan inte behövs längre.
 */
export function ritaTerrangruta(rutor: ReadonlySet<string>, farger: Uint8Array, z: number, x: number, y: number): { duk: HTMLCanvasElement; klar: Promise<void>; avbryt: () => void } {
  const duk = document.createElement('canvas')
  duk.width = duk.height = RUTA_PX
  const g = duk.getContext('2d')
  const ruta = terrangruta(rutor, z, x, y, LAGST)
  if (!g || !ruta) {
    if (g) {
      g.fillStyle = `rgb(${farger[0]} ${farger[1]} ${farger[2]})`
      g.fillRect(0, 0, RUTA_PX, RUTA_PX)
    }
    return { duk, klar: Promise.resolve(), avbryt: () => {} }
  }
  const { bild, avbryt } = raknaIBakgrunden({ z, x, y, ruta, farger })
  return { duk, klar: bild.then((b) => {
      if (b) g.putImageData(b, 0, 0)
    }), avbryt }
}
