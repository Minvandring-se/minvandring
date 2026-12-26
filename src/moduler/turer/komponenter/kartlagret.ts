import L from 'leaflet'
import { ikonDom } from '@/components/ikoner/ikonDom'
import { hamtaLagerfil, hamtaRutor } from '@/moduler/turer/hookar/hamtaKartlager'
import type { Punkt } from '@/moduler/turer/logik/karta'
import {
  gallra,
  kartplatser,
  lagerVidZoom,
  ledlinjer,
  PLATSSORTER,
  platsrader,
  rutorIOmradet,
  sakerHemsida,
  synligaPlatser,
  ZOOM_RUTOR,
  type Kartomrade,
  type Kartplats,
  type Lagertyp,
} from '@/moduler/turer/logik/kartlager'
import { LAGERIKONER } from '@/moduler/turer/komponenter/lagerikoner'

/** Kartan flyttas så att rutan syns, och aldrig hamnar under zoomknapparna. */
const RUTA: L.PopupOptions = { maxWidth: 240, autoPanPaddingTopLeft: [8, 104], autoPanPaddingBottomRight: [8, 8] }

const latlng = ([lng, lat]: Punkt): L.LatLngTuple => [lat, lng]

function text(tagg: 'p' | 'span', klass: string, innehall: string): HTMLElement {
  const el = document.createElement(tagg)
  el.className = klass
  el.textContent = innehall
  return el
}

/** Rutan om en plats. Texterna kommer från OpenStreetMap och sätts alltid som text, aldrig som HTML. */
function platsruta(p: Kartplats): HTMLElement {
  const ruta = document.createElement('div')
  ruta.append(text('p', 'kartruta-namn', p.namn ?? PLATSSORTER[p.sort].namn))
  for (const rad of platsrader(p)) ruta.append(text('p', 'kartruta-rad', rad))
  if (p.sort === 'vatten') ruta.append(text('p', 'kartruta-rad', 'Kontrollera att vattnet går att dricka.'))
  const hemsida = sakerHemsida(p.fakta.hemsida)
  if (hemsida) {
    const a = document.createElement('a')
    a.href = hemsida
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.className = 'kartruta-lank'
    a.textContent = 'Till hemsidan'
    a.append(text('span', 'sr-only', ' (öppnas i ny flik)'))
    ruta.append(a)
  }
  return ruta
}

function ledruta(namn: readonly string[]): HTMLElement {
  const ruta = document.createElement('div')
  ruta.append(text('p', 'kartruta-namn', namn[0] ?? 'Vandringsled'))
  const fler = namn.length > 0 ? namn.slice(1) : ['Namnet saknas i OpenStreetMap.']
  for (const n of fler) ruta.append(text('p', 'kartruta-rad', n))
  return ruta
}

function marke(p: Kartplats, onTryck: (e: L.LeafletMouseEvent) => void, onOppna: () => void): L.Marker {
  const lager = PLATSSORTER[p.sort].lager
  const cirkel = document.createElement('span')
  cirkel.className = 'kartmarke-yta'
  cirkel.append(ikonDom(LAGERIKONER[lager], 18))
  const namn = PLATSSORTER[p.sort].namn
  return L.marker(latlng(p.punkt), {
    // Tryckytan är 44 px, och cirkeln i mitten är mindre så att kartan syns.
    icon: L.divIcon({ className: `kartmarke kartmarke-${lager}`, html: cirkel, iconSize: [44, 44] }),
    title: p.namn ? `${p.namn}, ${namn.toLowerCase()}` : namn,
    alt: p.namn ? `${p.namn}, ${namn.toLowerCase()}` : namn,
  })
    .on('click', onTryck)
    .on('keypress', (e: L.LeafletKeyboardEvent) => {
      if (e.originalEvent.key === 'Enter') onOppna()
    })
}

export interface Kartlager {
  /** Vilka lager som visas. */
  val: (val: ReadonlySet<Lagertyp>) => void
  /** Medan man ritar öppnas ingen ruta, så att varje tryck blir en punkt, också på en led eller en stuga. */
  ritar: (ritar: boolean) => void
  stang: () => void
}

/**
 * Lederna, stugorna och platserna ur OpenStreetMap under turens egna linjer. Utzoomat visas översikten med de större
 * lederna, och närmare hämtas rutorna som syns. Lederna ritas på en canvas, eftersom de är många.
 */
export function skapaKartlager(karta: L.Map, onFel: (fel: boolean) => void): Kartlager {
  // Under turens linjer, som ligger i overlayPane (400), men över kartbilden (200).
  karta.createPane('leder').style.zIndex = '350'
  const canvas = L.canvas({ pane: 'leder', tolerance: 8, padding: 0.3 })
  const ledgrupp = L.layerGroup().addTo(karta)
  const platsgrupp = L.layerGroup().addTo(karta)
  const stil = getComputedStyle(karta.getContainer())
  const farg = stil.getPropertyValue('--color-kartled').trim()
  const kant = stil.getPropertyValue('--color-kartlinje-kant').trim()

  const ledlager = new Map<string, L.LayerGroup>()
  const platser = new Map<string, Kartplats[]>()
  const marken = new Map<string, L.Marker>()
  let val: ReadonlySet<Lagertyp> = new Set()
  let ritar = false
  let stangd = false
  let omgang = 0

  async function lasIn(namn: string): Promise<void> {
    if (ledlager.has(namn)) return
    const fil = await hamtaLagerfil(namn)
    if (stangd || ledlager.has(namn)) return
    const linjer = ledlinjer(fil)
    const lager = L.layerGroup([
      L.polyline(
        linjer.flatMap((l) => l.delar.map((d) => d.map(latlng))),
        { renderer: canvas, pane: 'leder', color: kant, weight: 5, opacity: 0.75, interactive: false },
      ),
    ])
    for (const l of linjer) {
      const linje = L.polyline(
        l.delar.map((d) => d.map(latlng)),
        { renderer: canvas, pane: 'leder', color: farg, weight: 2.5 },
      )
      linje.on('click', (e: L.LeafletMouseEvent) => {
        if (ritar) return
        // Annars når trycket kartan, som stänger rutan direkt igen.
        L.DomEvent.stop(e.originalEvent)
        L.popup(RUTA).setLatLng(e.latlng).setContent(ledruta(l.namn)).openOn(karta)
      })
      lager.addLayer(linje)
    }
    ledlager.set(namn, lager)
    platser.set(namn, kartplatser(namn, fil))
  }

  function ritaOm(namn: readonly string[], omrade: Kartomrade, zoom: number) {
    const visade = new Set(val.has('leder') ? namn : [])
    for (const [n, l] of ledlager) {
      if (visade.has(n)) ledgrupp.addLayer(l)
      else ledgrupp.removeLayer(l)
    }
    const synliga = synligaPlatser(
      gallra(namn.flatMap((n) => platser.get(n) ?? []), zoom),
      omrade,
      lagerVidZoom(val, zoom),
    )
    const kvar = new Set(synliga.map((p) => p.id))
    for (const [id, m] of marken) {
      if (kvar.has(id)) continue
      platsgrupp.removeLayer(m)
      marken.delete(id)
    }
    for (const p of synliga) {
      if (marken.has(p.id)) continue
      const oppna = () => L.popup({ ...RUTA, offset: [0, -5] }).setLatLng(latlng(p.punkt)).setContent(platsruta(p)).openOn(karta)
      const m = marke(
        p,
        (e) => {
          // Punkten hamnar där man trycker, inte på platsen i OpenStreetMap (se licensen i docs/kartlager.md).
          if (ritar) karta.fire('click', { latlng: karta.mouseEventToLatLng(e.originalEvent) })
          else oppna()
        },
        oppna,
      )
      marken.set(p.id, m)
      platsgrupp.addLayer(m)
    }
  }

  async function uppdatera() {
    const min = ++omgang
    const zoom = karta.getZoom()
    const b = karta.getBounds()
    const omrade: Kartomrade = { vast: b.getWest(), syd: b.getSouth(), ost: b.getEast(), nord: b.getNorth() }
    if (val.size === 0) return ritaOm([], omrade, zoom)
    let namn: string[] = ['oversikt']
    let fel = false
    try {
      if (zoom >= ZOOM_RUTOR) namn = rutorIOmradet(omrade, await hamtaRutor())
      const svar = await Promise.allSettled(namn.map(lasIn))
      fel = svar.some((s) => s.status === 'rejected')
    } catch {
      fel = true
    }
    // Har kartan flyttats igen medan filerna hämtades ritar den senaste omgången.
    if (stangd || min !== omgang) return
    onFel(fel)
    ritaOm(namn, omrade, zoom)
  }

  karta.on('moveend', uppdatera)
  karta.on('popupopen', (e: L.PopupEvent) => e.popup.getElement()?.querySelector('.leaflet-popup-close-button')?.setAttribute('aria-label', 'Stäng'))
  return {
    val: (nytt) => {
      val = nytt
      void uppdatera()
    },
    ritar: (nytt) => {
      ritar = nytt
    },
    stang: () => {
      stangd = true
      karta.off('moveend', uppdatera)
    },
  }
}
