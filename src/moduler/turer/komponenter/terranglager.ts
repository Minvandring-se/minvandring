import L from 'leaflet'
import { terrangpalett, terrangruta, type Rgb } from '@/moduler/turer/logik/etappvy'

const LAGST = 4
const HOGST = 10

let index: Promise<ReadonlySet<string>> | null = null

/** Rutorna som finns i public/terrang, som "z/x/y". Hämtas en gång per sidladdning, och igen om det blev fel. */
function hamtaIndex(): Promise<ReadonlySet<string>> {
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
function farg(namn: string): Rgb {
  const c = document.createElement('canvas')
  c.width = c.height = 1
  const g = c.getContext('2d', { willReadFrequently: true })
  if (!g) return [0, 0, 0]
  g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(namn).trim()
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return [r, gr, b]
}

function palett(): Uint8Array {
  return terrangpalett({
    vatten: farg('--color-terrang-vatten'),
    skugga: farg('--color-terrang-skugga'),
    mark: farg('--color-terrang-mark'),
    ljus: farg('--color-terrang-ljus'),
  })
}

/**
 * Terrängkartan ur Copernicus höjder, i appens färger. Rutorna är gråskala och färgas här med --color-terrang-*, så att
 * de följer ljust och mörkt läge. Runt lederna finns rutor till zoom 10, och resten av landet visas förstorat därifrån.
 */
class Terranglager extends L.GridLayer {
  private rutor: ReadonlySet<string>
  private farger = palett()

  constructor(rutor: ReadonlySet<string>) {
    super({ tileSize: 256, minZoom: 0, maxNativeZoom: HOGST, minNativeZoom: LAGST, maxZoom: 18, keepBuffer: 3 })
    this.rutor = rutor
  }

  farga() {
    this.farger = palett()
    this.redraw()
  }

  createTile(plats: L.Coords, klar: L.DoneCallback): HTMLElement {
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const g = c.getContext('2d', { willReadFrequently: true })
    if (!g) return c
    const { farger } = this
    g.fillStyle = `rgb(${farger[0]} ${farger[1]} ${farger[2]})`
    g.fillRect(0, 0, 512, 512)
    const ruta = terrangruta(this.rutor, plats.z, plats.x, plats.y, LAGST)
    if (!ruta) {
      setTimeout(() => klar(undefined, c), 0)
      return c
    }
    const bild = new Image()
    bild.onload = () => {
      const del = 512 / ruta.delar
      g.drawImage(bild, ruta.dx * del, ruta.dy * del, del, del, 0, 0, 512, 512)
      const punkter = g.getImageData(0, 0, 512, 512)
      const d = punkter.data
      for (let i = 0; i < d.length; i += 4) {
        const v = d[i] * 3
        d[i] = farger[v]
        d[i + 1] = farger[v + 1]
        d[i + 2] = farger[v + 2]
      }
      g.putImageData(punkter, 0, 0)
      klar(undefined, c)
    }
    bild.onerror = () => klar(new Error('Rutan gick inte att hämta'), c)
    bild.src = `/terrang/${ruta.nyckel}.webp`
    return c
  }
}

/** Lägger terrängkartan på kartan och färgar om den när läget byts mellan ljust och mörkt. Svaret tar bort den. */
export function visaTerrang(karta: L.Map, onFel: () => void): () => void {
  let lager: Terranglager | null = null
  let borta = false
  hamtaIndex().then(
    (rutor) => {
      if (borta) return
      lager = new Terranglager(rutor)
      lager.addTo(karta)
    },
    () => {
      if (!borta) onFel()
    },
  )
  const farga = () => lager?.farga()
  const tema = new MutationObserver(farga)
  tema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] })
  const enhet = window.matchMedia('(prefers-color-scheme: dark)')
  enhet.addEventListener('change', farga)
  return () => {
    borta = true
    tema.disconnect()
    enhet.removeEventListener('change', farga)
    lager?.remove()
  }
}
