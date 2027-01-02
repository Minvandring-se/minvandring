import L from 'leaflet'
import { ritduk } from '@/moduler/turer/komponenter/ritduk'
import { hamtaAnslutning, hamtaRutor } from '@/moduler/turer/hookar/hamtaKartlager'
import { vagbredd, vaglinjer, visarVag, ZOOM_VAGAR, type Vaglinje } from '@/moduler/turer/logik/anslutning'
import { rutorIOmradet } from '@/moduler/turer/logik/kartlager'

/**
 * Bilvägarna och båtlinjerna, tunna och under allt annat på kartan. De är ett stöd för att hitta, så går de inte att
 * hämta visas kartan utan dem. Svaret tar bort dem.
 */
export function visaVagar(karta: L.Map): () => void {
  const pane = karta.getPane('vagar') ?? karta.createPane('vagar')
  pane.style.zIndex = '300'
  pane.style.pointerEvents = 'none'
  const ruta = karta.getContainer()
  const canvas = ritduk({ pane: 'vagar', padding: 0.3 })
  const grupp = L.layerGroup().addTo(karta)
  const hamtade = new Map<string, Vaglinje[]>()
  let nr = 0
  let ritad = ''

  async function visa(tvinga = false) {
    const denna = ++nr
    const zoom = karta.getZoom()
    const b = karta.getBounds()
    let namn: string[] = []
    if (zoom >= ZOOM_VAGAR) {
      const finns = await hamtaRutor().catch(() => new Set<string>())
      namn = rutorIOmradet({ vast: b.getWest(), syd: b.getSouth(), ost: b.getEast(), nord: b.getNorth() }, finns)
      // De små vägarna ligger för sig, så att de bara hämtas när de ska synas.
      if (visarVag(3, zoom)) namn = namn.flatMap((r) => [r, `${r}-sma`])
      await Promise.all(
        namn.map(async (r) => {
          if (hamtade.has(r)) return
          const fil = await hamtaAnslutning(r).catch(() => null)
          if (fil) hamtade.set(r, vaglinjer(fil))
        }),
      )
    }
    if (denna !== nr) return
    const klasser = ([1, 2, 3, 4] as const).filter((k) => visarVag(k, zoom))
    // Samma rutor och samma bredder: Leaflet flyttar redan linjerna med kartan.
    const nu = [namn.filter((r) => hamtade.has(r)), klasser.map((k) => `${k}:${vagbredd(k, zoom)}`)].join('|')
    if (nu === ritad && !tvinga) return
    ritad = nu
    grupp.clearLayers()
    const stil = getComputedStyle(ruta)
    const [farg, kant] = [stil.getPropertyValue('--color-kartvag').trim(), stil.getPropertyValue('--color-kartvag-kant').trim()]
    const delar = (k: number) => namn.flatMap((r) => hamtade.get(r)?.filter((v) => v.klass === k).flatMap((v) => v.delar.map((d) => d.map(([lng, lat]): L.LatLngTuple => [lat, lng]))) ?? [])
    const linje = (punkter: L.LatLngTuple[][], val: L.PolylineOptions) => L.polyline(punkter, { renderer: canvas, pane: 'vagar', interactive: false, ...val }).addTo(grupp)
    for (const k of klasser.toReversed()) {
      const punkter = delar(k)
      const bredd = vagbredd(k, zoom)
      if (k === 4) linje(punkter, { color: farg, weight: bredd, opacity: 0.8, dashArray: '2 6' })
      else {
        if (k < 3) linje(punkter, { color: kant, weight: bredd + 2, opacity: 0.7 })
        linje(punkter, { color: farg, weight: bredd, opacity: k === 3 ? 0.6 : 0.85 })
      }
    }
  }

  const flyttad = () => void visa()
  const farga = () => void visa(true)
  karta.on('moveend', flyttad)
  const tema = new MutationObserver(farga)
  tema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] })
  const enhet = window.matchMedia('(prefers-color-scheme: dark)')
  enhet.addEventListener('change', farga)
  flyttad()
  return () => {
    nr++
    karta.off('moveend', flyttad)
    tema.disconnect()
    enhet.removeEventListener('change', farga)
    grupp.remove()
    canvas.remove()
  }
}
