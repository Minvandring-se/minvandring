import L from 'leaflet'
import { LAGST, hamtaIndex, palett, ritaTerrangruta } from '@/moduler/turer/komponenter/terrangrutor'
import { FINAST } from '@/moduler/turer/logik/finterrang'

/**
 * Terrängkartan ur Copernicus höjder, i appens färger. Rutorna är gråskala och färgas här med --color-terrang-*, så att
 * de följer ljust och mörkt läge. Runt lederna finns rutor till zoom 10, och resten av landet visas förstorat därifrån. Närmare än så ritas rutorna ur höjderna.
 */
class Terranglager extends L.GridLayer {
  private rutor: ReadonlySet<string>
  private farger: Uint8Array
  private el: Element
  private avbrott = new WeakMap<HTMLElement, () => void>()

  constructor(rutor: ReadonlySet<string>, el: Element) {
    super({ tileSize: 256, minZoom: 0, maxNativeZoom: FINAST, minNativeZoom: LAGST, maxZoom: 18, keepBuffer: 3, updateWhenZooming: false })
    this.rutor = rutor
    this.el = el
    this.farger = palett(el)
    // Rutor som har glidit ur bild innan de hann räknas hoppas över.
    this.on('tileunload', (e: L.TileEvent) => this.avbrott.get(e.tile)?.())
  }

  farga() {
    this.farger = palett(this.el)
    this.redraw()
  }

  createTile(plats: L.Coords, klar: L.DoneCallback): HTMLElement {
    const { duk, klar: ritad, avbryt } = ritaTerrangruta(this.rutor, this.farger, plats.z, plats.x, plats.y)
    this.avbrott.set(duk, avbryt)
    // Leaflet räknar med att svaret kommer efter att rutan har skapats.
    ritad.then(
      () => klar(undefined, duk),
      (fel: Error) => klar(fel, duk),
    )
    return duk
  }
}

/** Lägger terrängkartan på kartan och färgar om den när läget byts mellan ljust och mörkt. el är det vars färger gäller. Svaret tar bort den. */
export function visaTerrang(karta: L.Map, onFel: () => void, el: Element = document.documentElement): () => void {
  let lager: Terranglager | null = null
  let borta = false
  hamtaIndex().then(
    (rutor) => {
      if (borta) return
      lager = new Terranglager(rutor, el)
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
