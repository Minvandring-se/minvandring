import L from 'leaflet'
import { hamtaAnslutning, hamtaRutor } from '@/moduler/turer/hookar/hamtaKartlager'
import { platsmarke, platsruta } from '@/moduler/turer/komponenter/kartlagret'
import { anslutningsplatser, naraTuren, placeraMarken, turensAndar, ZOOM_LANGS_TUREN, type Ruta } from '@/moduler/turer/logik/anslutning'
import { gallra, rutorIOmradet, type Kartplats } from '@/moduler/turer/logik/kartlager'
import type { Punkt } from '@/moduler/turer/logik/karta'

/** Längre ut än så visas inga märken. */
const FRAN_ZOOM = 9

/**
 * Parkeringarna, hållplatserna, stationerna och båtarna nära turen på kartan över etapperna. Ett tryck visar vad det är.
 * Går de inte att hämta visas kartan utan dem. Svaret tar bort dem.
 */
export function visaAnslutningar(karta: L.Map, linjer: readonly (readonly Punkt[])[], siffror: () => readonly { punkt: Punkt; el: HTMLElement }[]): () => void {
  const pane = karta.getPane('anslutning') ?? karta.createPane('anslutning')
  // Över leden men under siffrorna.
  pane.style.zIndex = '590'
  const grupp = L.layerGroup().addTo(karta)
  const hamtade = new Map<string, Kartplats[]>()
  let nr = 0

  /** Var platsnamnen vid siffrorna står just nu. */
  function namnen(): Ruta[] {
    const k = karta.getContainer().getBoundingClientRect()
    return siffror().flatMap(({ el }) => {
      const b = el.querySelector('b:not(.dold)')?.getBoundingClientRect()
      return b ? [{ vanster: b.left - k.left, hoger: b.right - k.left, topp: b.top - k.top, botten: b.bottom - k.top }] : []
    })
  }

  /** Rutan ovanför märket, eller under det högt upp, och aldrig utanför kartan eller bakom knapparna. */
  function oppna(plats: Kartplats, flytt: readonly [number, number]) {
    const ruta = L.popup({ maxWidth: 240, autoPan: false }).setLatLng([plats.punkt[1], plats.punkt[0]]).setContent(platsruta(plats)).openOn(karta)
    const el = ruta.getElement()
    if (!el) return
    const p = karta.latLngToContainerPoint([plats.punkt[1], plats.punkt[0]])
    const [x, y] = [p.x + flytt[0], p.y + flytt[1]]
    const mitt = Math.min(Math.max(x, 12 + el.offsetWidth / 2), karta.getSize().x - 64 - el.offsetWidth / 2)
    // Överst till vänster ligger knappen Hela turen.
    const under = y - el.offsetHeight < 76
    el.classList.toggle('utan-pil', under || Math.abs(mitt - x) > 1)
    ruta.options.offset = [mitt - p.x, flytt[1] + (under ? el.offsetHeight + 24 : -6)]
    ruta.update()
  }

  async function visa() {
    const denna = ++nr
    const zoom = karta.getZoom()
    if (zoom < FRAN_ZOOM) return void grupp.clearLayers()
    const b = karta.getBounds().pad(0.1)
    const finns = await hamtaRutor().catch(() => new Set<string>())
    const rutor = rutorIOmradet({ vast: b.getWest(), syd: b.getSouth(), ost: b.getEast(), nord: b.getNorth() }, finns)
    await Promise.all(
      rutor.map(async (r) => {
        if (hamtade.has(r)) return
        const fil = await hamtaAnslutning(r).catch(() => null)
        if (fil) hamtade.set(r, naraTuren(anslutningsplatser(r, fil), linjer))
      }),
    )
    if (denna !== nr) return
    const alla = rutor.flatMap((r) => hamtade.get(r) ?? [])
    const inom = (zoom < ZOOM_LANGS_TUREN ? naraTuren(alla, turensAndar(linjer)) : alla).filter((p) => b.contains([p.punkt[1], p.punkt[0]]))
    grupp.clearLayers()
    for (const { plats, flytt } of placeraMarken(gallra(inom, zoom), siffror().map((s) => s.punkt), (p) => karta.latLngToContainerPoint([p[1], p[0]]), namnen())) {
      const visaRuta = () => oppna(plats, flytt)
      platsmarke(plats, visaRuta, visaRuta, { pane: 'anslutning', flytt }).addTo(grupp)
    }
  }

  const flyttad = () => void visa()
  karta.on('moveend', flyttad)
  flyttad()
  return () => {
    nr++
    karta.off('moveend', flyttad)
    grupp.remove()
  }
}
