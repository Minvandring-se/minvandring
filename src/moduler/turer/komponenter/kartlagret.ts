import L from 'leaflet'
import { ritduk } from '@/moduler/turer/komponenter/ritduk'
import { ikonDom } from '@/components/ikoner/ikonDom'
import { hamtaAnslutning, hamtaRuta, hamtaRutor } from '@/moduler/turer/hookar/hamtaKartlager'
import { visaVagar } from '@/moduler/turer/komponenter/vaglager'
import { anslutningsplatser } from '@/moduler/turer/logik/anslutning'
import type { Punkt } from '@/moduler/turer/logik/karta'
import {
  delarAvLed,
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
  type Ledlinje,
  type Ledpost,
} from '@/moduler/turer/logik/kartlager'
import { platsikon } from '@/moduler/turer/komponenter/lagerikoner'

/** Kartan flyttas så att rutan syns, och aldrig hamnar under zoomknapparna. */
const RUTA: L.PopupOptions = { maxWidth: 240, autoPanPaddingTopLeft: [8, 8], autoPanPaddingBottomRight: [64, 8] }

const latlng = ([lng, lat]: Punkt): L.LatLngTuple => [lat, lng]

function text(tagg: 'p' | 'span', klass: string, innehall: string): HTMLElement {
  const el = document.createElement(tagg)
  el.className = klass
  el.textContent = innehall
  return el
}

/** Rutan om en plats. Texterna kommer från OpenStreetMap och sätts alltid som text, aldrig som HTML. */
export function platsruta(p: Kartplats): HTMLElement {
  const ruta = document.createElement('div')
  ruta.append(text('p', 'kartruta-namn', p.namn ?? PLATSSORTER[p.sort].namn))
  for (const rad of platsrader(p)) ruta.append(text('p', 'kartruta-rad', rad))
  if (p.sort === 'vatten') ruta.append(text('p', 'kartruta-rad', 'Kontrollera att vattnet går att dricka.'))
  if (p.sort === 'parkering') ruta.append(text('p', 'kartruta-rad', 'Kolla avgiften och att vägen är öppen innan ni åker.'))
  if (['tag', 'buss', 'bat'].includes(p.sort)) ruta.append(text('p', 'kartruta-rad', 'Kolla tidtabellen. En del går bara på sommaren.'))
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

/** Rutan om en led: den viktigaste leden med sin etapp, och sedan de andra lederna som går samma väg. */
function ledruta(leder: Ledlinje['leder']): HTMLElement {
  const ruta = document.createElement('div')
  const [forst, ...fler] = leder
  ruta.append(text('p', 'kartruta-namn', forst?.led ?? 'Vandringsled'))
  if (!forst) ruta.append(text('p', 'kartruta-rad', 'Namnet saknas i OpenStreetMap.'))
  if (forst?.etapp) ruta.append(text('p', 'kartruta-rad', forst.etapp))
  if (fler.length > 0) ruta.append(text('p', 'kartruta-rad', `Samma väg som ${fler.map((l) => l.led).join(', ')}`))
  return ruta
}

/** Märket för en plats. flytt är hur långt från stället det ritas, i px. */
export function platsmarke(p: Kartplats, onTryck: (e: L.LeafletMouseEvent) => void, onOppna: () => void, { pane = 'markerPane', flytt = [0, 0] }: { pane?: string; flytt?: readonly [number, number] } = {}): L.Marker {
  const lager = PLATSSORTER[p.sort].lager
  const cirkel = document.createElement('span')
  cirkel.className = 'kartmarke-yta'
  cirkel.append(ikonDom(platsikon(p.sort), 18))
  const namn = PLATSSORTER[p.sort].namn
  return L.marker(latlng(p.punkt), {
    // Tryckytan är 44 px, och cirkeln i mitten är mindre så att kartan syns.
    icon: L.divIcon({ className: `kartmarke kartmarke-${lager}`, html: cirkel, iconSize: [44, 44], iconAnchor: [22 - flytt[0], 22 - flytt[1]] }),
    pane,
    // Stugorna ligger överst när de hamnar på samma ställe.
    zIndexOffset: lager === 'parkering' || lager === 'hallplats' ? -500 : 0,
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
  /** Markerar en led över de andra, i alla zoomlägen. null tar bort markeringen. */
  markera: (led: Pick<Ledpost, 'namn' | 'rutor'> | null) => void
  stang: () => void
}

/**
 * Lederna, stugorna och platserna ur OpenStreetMap under turens egna linjer. Rutorna som syns hämtas när man har
 * zoomat in. Utzoomat ritas bara den markerade leden. Lederna ritas på en canvas, eftersom de är många.
 */
export function skapaKartlager(karta: L.Map, onFel: (fel: boolean) => void, onLed: (namn: string) => void): Kartlager {
  // Under turens linjer, som ligger i overlayPane (400), men över kartbilden (200).
  const ledpane = karta.createPane('leder')
  ledpane.style.zIndex = '350'
  // Tryck går igenom den markerade leden till lederna under, så att man kan trycka på dem som förut.
  const valdPane = karta.createPane('vald-led')
  valdPane.style.zIndex = '360'
  valdPane.style.pointerEvents = 'none'
  const valdCanvas = ritduk({ pane: 'vald-led', padding: 0.3 })
  const canvas = ritduk({ pane: 'leder', tolerance: 8, padding: 0.3 })
  const ledgrupp = L.layerGroup().addTo(karta)
  const platsgrupp = L.layerGroup().addTo(karta)
  const stil = getComputedStyle(karta.getContainer())
  const farg = stil.getPropertyValue('--color-kartled').trim()
  const valdFarg = stil.getPropertyValue('--color-kartled-vald').trim()
  const kant = stil.getPropertyValue('--color-kartlinje-kant').trim()

  const ledlager = new Map<string, L.LayerGroup>()
  const platser = new Map<string, Kartplats[]>()
  const marken = new Map<string, L.Marker>()
  let val: ReadonlySet<Lagertyp> = new Set()
  let ritar = false
  let stangd = false
  let omgang = 0
  let markerad: string | null = null
  let markering: L.LayerGroup | null = null
  let taBortVagar: (() => void) | null = null

  async function lasIn(namn: string): Promise<void> {
    if (ledlager.has(namn)) return
    // Utan parkeringarna och hållplatserna fungerar resten ändå.
    const [fil, anslutning] = await Promise.all([hamtaRuta(namn), hamtaAnslutning(namn).catch(() => null)])
    if (stangd || ledlager.has(namn)) return
    const linjer = ledlinjer(fil)
    const lager = L.layerGroup([
      L.polyline(
        linjer.flatMap((l) => l.delar.map((d) => d.map(latlng))),
        { renderer: canvas, pane: 'leder', color: kant, weight: 4, opacity: 0.6, interactive: false },
      ),
    ])
    for (const l of linjer) {
      const linje = L.polyline(
        l.delar.map((d) => d.map(latlng)),
        { renderer: canvas, pane: 'leder', color: farg, weight: 2, opacity: 0.8 },
      )
      linje.on('click', (e: L.LeafletMouseEvent) => {
        if (ritar) return
        // Annars når trycket kartan, som stänger rutan direkt igen.
        L.DomEvent.stop(e.originalEvent)
        L.popup(RUTA).setLatLng(e.latlng).setContent(ledruta(l.leder)).openOn(karta)
        if (l.leder[0]) onLed(l.leder[0].led)
      })
      lager.addLayer(linje)
    }
    ledlager.set(namn, lager)
    platser.set(namn, [...kartplatser(namn, fil), ...(anslutning ? anslutningsplatser(namn, anslutning) : [])])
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
      const m = platsmarke(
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
    let namn: string[] = []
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

  async function markera(led: Pick<Ledpost, 'namn' | 'rutor'> | null) {
    markerad = led?.namn ?? null
    markering?.remove()
    markering = null
    // De andra lederna tonas ner medan en är markerad.
    ledpane.style.opacity = led ? '0.45' : ''
    if (!led) return
    const filer = await Promise.allSettled(led.rutor.map(hamtaRuta))
    if (stangd || markerad !== led.namn) return
    onFel(filer.some((f) => f.status === 'rejected'))
    const delar = filer.flatMap((f) => (f.status === 'fulfilled' ? delarAvLed(f.value, led.namn) : [])).map((d) => d.map(latlng))
    const linje = (color: string, weight: number) => L.polyline(delar, { renderer: valdCanvas, pane: 'vald-led', color, weight, interactive: false })
    markering = L.layerGroup([linje(kant, 9), linje(valdFarg, 5)]).addTo(karta)
  }

  karta.on('moveend', uppdatera)
  karta.on('popupopen', (e: L.PopupEvent) => e.popup.getElement()?.querySelector('.leaflet-popup-close-button')?.setAttribute('aria-label', 'Stäng'))
  return {
    val: (nytt) => {
      val = nytt
      if (val.has('vagar')) taBortVagar ??= visaVagar(karta)
      else {
        taBortVagar?.()
        taBortVagar = null
      }
      void uppdatera()
    },
    ritar: (nytt) => {
      ritar = nytt
    },
    markera: (led) => void markera(led),
    stang: () => {
      stangd = true
      taBortVagar?.()
      karta.off('moveend', uppdatera)
    },
  }
}
