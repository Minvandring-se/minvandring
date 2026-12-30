import L from 'leaflet'
import { hamtaKartnamn } from '@/moduler/turer/hookar/hamtaKartlager'
import { rutnyckel } from '@/moduler/turer/logik/kartlager'
import type { Punkt } from '@/moduler/turer/logik/karta'
import { gallraNamn, type Kartnamn, type Namnmarke } from '@/moduler/turer/logik/platsnamn'

/** Namnen visas först när man har zoomat in på en dag, så att hela turen är lika lugn som förut. */
const FRAN_ZOOM = 11.1

const xy = ({ x, y }: L.Point) => ({ x, y })

/**
 * Sjöarnas och topparnas namn på terrängkartan, små och under leden och siffrorna. Svaret tar bort dem. Går de inte att
 * hämta visas kartan utan namn.
 */
export function visaKartnamn(karta: L.Map, undvik: () => { punkter: readonly Punkt[]; marken: readonly Punkt[] }): () => void {
  const lager = karta.getPane('kartnamn') ?? karta.createPane('kartnamn')
  lager.style.zIndex = '420'
  lager.style.pointerEvents = 'none'
  lager.setAttribute('aria-hidden', 'true')
  const grupp = L.layerGroup().addTo(karta)
  const hamtade = new Map<string, Kartnamn>()
  let nr = 0

  function rutorna(): string[] {
    const o = karta.getBounds()
    const ut = new Set<string>()
    for (let lng = o.getWest(); lng < o.getEast() + 0.05; lng += 0.05) for (let lat = o.getSouth(); lat < o.getNorth() + 0.05; lat += 0.05) ut.add(rutnyckel([lng, lat]))
    return [...ut]
  }

  function marke(n: Namnmarke) {
    const el = document.createElement('span')
    el.textContent = n.text
    L.marker([n.punkt[1], n.punkt[0]], { pane: 'kartnamn', interactive: false, keyboard: false, icon: L.divIcon({ className: `kartnamn ${n.sort}`, html: el, iconSize: [0, 0] }) }).addTo(grupp)
  }

  async function visa() {
    const denna = ++nr
    if (karta.getZoom() < FRAN_ZOOM) return void grupp.clearLayers()
    const rutor = rutorna()
    await Promise.all(
      rutor.map(async (r) => {
        if (!hamtade.has(r)) hamtade.set(r, await hamtaKartnamn(r).catch(() => ({ sjoar: [], toppar: [] })))
      }),
    )
    if (denna !== nr) return
    grupp.clearLayers()
    const { x: bredd, y: hojd } = karta.getSize()
    const alla = rutor.flatMap((r) => hamtade.get(r) ?? [])
    const px = (p: Punkt) => karta.latLngToContainerPoint([p[1], p[0]])
    const { punkter, marken } = undvik()
    // Runt varje siffra står platsens namn på ena sidan.
    const upptaget = [...punkter.map((p) => ({ ...xy(px(p)), halv: 8 })), ...marken.map((p) => ({ ...xy(px(p)), halv: 120 }))]
    for (const n of gallraNamn(alla, px, { bredd, hojd }, karta.getZoom(), upptaget)) marke(n)
  }

  const om = () => void visa()
  karta.on('moveend', om)
  om()
  return () => {
    nr++
    karta.off('moveend', om)
    grupp.remove()
  }
}
