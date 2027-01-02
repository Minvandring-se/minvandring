// Den vanliga kartan i helskärm, styrd på samma sätt som kartan i 3D: panelen med dagarna, Sök, stugorna och Följ leden är
// densamma (Visa3D), och här översätts det till Leaflet. Dagarna och leden ritar Etappkartvy.
import L from 'leaflet'
import { ikonDom } from '@/components/ikoner/ikonDom'
import { LAGERIKONER } from '@/moduler/turer/komponenter/lagerikoner'
import { MS_PER_KM, NATT_MS, type Karta3D } from '@/moduler/turer/komponenter/karta3d'
import { natter3D, type Stalle3D, type Topp3D } from '@/moduler/turer/logik/kart3d'
import { avstandKm, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'

/** Det Etappkartvy lämnar ut när den fyller skärmen. */
export interface Kartstyrning {
  karta: L.Map
  prick: (p: Punkt | null) => void
  /** Flyger så att dagen, eller hela turen med null, syns på den fria ytan. */
  visa: (dag: number | null) => void
  /** Dagen vars linje ligger närmast ett tryck, eller null. */
  narmast: (p: L.Point) => number | null
  /** Kartan ligger kvar när dagen byts, för att man själv har zoomat medan man följer leden. */
  ligger: boolean
}
/** Ytan som inget täcker, i px från kartans övre vänstra hörn. */
export interface Friyta {
  vanster: number
  topp: number
  hoger: number
  nere: number
}

const FLYG_S = 0.85
const latlng = ([lng, lat]: Punkt): L.LatLngTuple => [lat, lng]
const klam = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

interface Dag {
  dag: number
  linje: readonly Punkt[]
  /** Kilometer från dagens början till varje punkt. */
  km: number[]
  langd: number
}
function mattDag({ dag, linje }: Dagslinje): Dag {
  const km = [0]
  for (let i = 1; i < linje.length; i++) km.push(km[i - 1] + avstandKm(linje[i - 1], linje[i]))
  return { dag: dag.dag, linje, km, langd: km[km.length - 1] }
}
function punktPa({ linje, km }: Dag, vid: number): Punkt {
  const i = klam(km.findIndex((k) => k >= vid), 1, linje.length - 1)
  const t = klam((vid - km[i - 1]) / (km[i] - km[i - 1] || 1), 0, 1)
  return [linje[i - 1][0] + (linje[i][0] - linje[i - 1][0]) * t, linje[i - 1][1] + (linje[i][1] - linje[i - 1][1]) * t]
}

export function skapaKarta2d(
  styrning: Kartstyrning,
  { linjer, stallen, toppar, vald, friyta, bubbla, onAndel, onFoljer, onDag, onStalle, onForslag, onTom }: {
    linjer: readonly Dagslinje[]
    stallen: readonly Stalle3D[]
    toppar: readonly Topp3D[]
    /** Dagen som visas när kartan öppnas, eller null för hela turen. */
    vald: () => number | null
    friyta: () => Friyta
    bubbla: () => HTMLElement | null
    onAndel: (andel: number | null, pausad: boolean) => void
    onFoljer: (dag: number) => void
    onDag: (dag: number) => void
    onStalle: (stalle: Stalle3D) => void
    onForslag: (nr: number) => void
    onTom: () => void
  },
): Karta3D {
  const { karta: k, prick } = styrning
  /** Man har själv zoomat sedan kartan senast flög till en dag eller ett ställe. */
  let egenZoom = false
  /** Dagen som kartan visar, eller undefined när man själv har flyttat den. */
  let visad: number | null | undefined = undefined
  let panelhojd = -Infinity
  const visaDag = (dag: number | null) => {
    egenZoom = false
    visad = dag
    panelhojd = friyta().nere
    styrning.visa(dag)
  }
  const lugn = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const dagar = linjer.filter((l) => !l.vila && l.linje.length > 1).map(mattDag)
  const natter = natter3D(linjer)
  const grupp = L.layerGroup().addTo(k)
  const forslagen = L.layerGroup().addTo(k)
  let linjen: L.Polyline[][] = []
  let skylt: L.Tooltip | null = null
  let valt: Stalle3D | null = null
  let gang: { dag: Dag; vidare: boolean; start: number; km: number; paus: boolean; natt: boolean } | null = null
  let bild = 0
  let drog = -Infinity

  /** Skylten vid en stuga, en topp eller där man sover. */
  function satSkylt(punkt: Punkt | null, rader: readonly string[] = [], klass = '') {
    skylt?.remove()
    skylt = null
    if (!punkt) return
    const el = document.createElement('div')
    for (const [i, text] of rader.entries()) {
      const rad = document.createElement(i ? 'span' : 'b')
      rad.textContent = text
      el.append(rad)
    }
    skylt = L.tooltip({ permanent: true, direction: 'top', offset: [0, -20], className: `karta2d-skylt ${klass}`, opacity: 1 }).setLatLng(latlng(punkt)).setContent(el).addTo(k)
  }

  /** Flyttar kartan så att punkten hamnar mitt på den fria ytan. */
  function flyg(punkt: Punkt, zoom = k.getZoom(), sekunder = FLYG_S) {
    const { vanster, topp, hoger, nere } = friyta()
    const mitt = L.point((vanster + hoger) / 2, (topp + nere) / 2)
    const mal = k.unproject(k.project(latlng(punkt), zoom).subtract(mitt).add(k.getSize().divideBy(2)), zoom)
    if (lugn) k.setView(mal, zoom, { animate: false })
    else if (zoom === k.getZoom()) k.panTo(mal, { animate: true, duration: sekunder, easeLinearity: 0.5 })
    else k.flyTo(mal, zoom, { duration: sekunder })
  }

  function placeraBubbla() {
    const el = bubbla()
    if (!el || !valt) return
    const { vanster, hoger } = friyta()
    const { y: hojd } = k.getSize()
    const { x, y } = k.latLngToContainerPoint(latlng(valt.punkt))
    const [b, h] = [el.offsetWidth, el.offsetHeight]
    el.style.maxHeight = `${hojd - 40}px`
    el.style.transform = `translate(${Math.round(klam(x + 30, vanster, Math.max(vanster, hoger - b)))}px,${Math.round(klam(y - h * 0.4, 16, Math.max(16, hojd - 24 - h)))}px)`
    el.style.visibility = 'visible'
  }

  function slutaFolja() {
    cancelAnimationFrame(bild)
    styrning.ligger = false
    if (!gang) return
    gang = null
    prick(null)
    satSkylt(null)
    onAndel(null, false)
  }
  function pausa() {
    if (!gang || gang.paus) return
    gang.paus = true
    cancelAnimationFrame(bild)
    onAndel(gang.km / gang.dag.langd, true)
  }
  function fortsatt() {
    if (!gang?.paus) return
    gang.paus = false
    gang.start = performance.now() - gang.km * MS_PER_KM
    forra = performance.now()
    bild = requestAnimationFrame(steg)
  }
  let forra = 0
  function steg() {
    if (!gang || gang.paus) return
    const nu = performance.now()
    // Har man varit i en annan app fortsätter den där den var.
    if (nu - forra > 400) gang.start += nu - forra - 100
    forra = nu
    const { dag } = gang
    const t = klam((nu - gang.start) / (dag.langd * MS_PER_KM), 0, 1)
    gang.km = t * dag.langd
    const har = punktPa(dag, gang.km)
    prick(har)
    onAndel(t, false)
    foljMed(har)
    const natt = natter.get(dag.dag)
    if (t === 1 && natt && !gang.natt) {
      gang.natt = true
      const slut = dag.linje[dag.linje.length - 1]
      satSkylt(slut, [linjer.find((l) => l.dag.dag === dag.dag)?.dag.etapp?.till ?? '', natt].filter(Boolean), 'natt')
    }
    if (nu - gang.start >= dag.langd * MS_PER_KM + (natt ? NATT_MS : 0)) {
      const nasta = gang.vidare ? dagar[dagar.indexOf(dag) + 1] : undefined
      if (nasta) return folj(nasta.dag, true)
      return slutaFolja()
    }
    bild = requestAnimationFrame(steg)
  }
  /** Kartan ligger still så länge pricken syns väl, och glider efter när den närmar sig kanten. */
  let glider = -Infinity
  function foljMed(punkt: Punkt) {
    const nu = performance.now()
    if (nu - glider < 1300 || nu - drog < 2500) return
    const { vanster, topp, hoger, nere } = friyta()
    const { x, y } = k.latLngToContainerPoint(latlng(punkt))
    const [mx, my] = [(hoger - vanster) * 0.18, (nere - topp) * 0.18]
    if (x > vanster + mx && x < hoger - mx && y > topp + my && y < nere - my) return
    glider = nu
    flyg(punkt, k.getZoom(), 1.1)
  }
  function folj(nr: number, vidare: boolean) {
    const dag = dagar.find((d) => d.dag === nr)
    if (!dag) return
    // Har man zoomat själv ligger zoomen kvar, annars visas hela dagen.
    if (!gang) styrning.ligger = egenZoom
    cancelAnimationFrame(bild)
    satSkylt(null)
    taBortForslag()
    valt = null
    const nu = performance.now()
    // Kartan flyger till dagen först.
    gang = { dag, vidare, start: nu + (lugn ? 0 : FLYG_S * 1000), km: 0, paus: false, natt: false }
    glider = nu
    forra = nu
    if (styrning.ligger) flyg(dag.linje[0])
    else visaDag(nr)
    onAndel(0, false)
    onFoljer(nr)
    bild = requestAnimationFrame(steg)
  }

  function taBortForslag() {
    forslagen.clearLayers()
    linjen = []
  }
  function stil(i: number, nr: number | null): L.PathOptions {
    return { opacity: nr === null || nr === i ? 1 : 0.45 }
  }

  for (const s of stallen) {
    // Där dagarna börjar och slutar står redan en siffra.
    if (s.dagar.length > 0) continue
    const innehall = document.createElement('i')
    innehall.append(ikonDom(LAGERIKONER.stugor, 16))
    const m = L.marker(latlng(s.punkt), { icon: L.divIcon({ className: 'karta2d-stuga', html: innehall, iconSize: [44, 44] }), title: s.namn, alt: s.namn, zIndexOffset: -200 })
      .on('click', () => onStalle(s))
      .addTo(grupp)
    const el = m.getElement()!
    el.setAttribute('role', 'button')
    el.setAttribute('aria-label', s.namn)
  }

  const flyttad = () => placeraBubbla()
  /** Blir panelen högre, till exempel när höjdkurvan har hämtats, flyttas dagen så att den inte hamnar bakom. */
  let vantar = 0
  const panelen = () => {
    clearTimeout(vantar)
    vantar = window.setTimeout(() => {
      if (visad !== undefined && !gang && !valt && Math.abs(friyta().nere - panelhojd) > 8) visaDag(visad)
    }, 120)
  }
  const drar = () => {
    visad = undefined
    drog = performance.now()
  }
  const tryck = (e: L.LeafletMouseEvent) => {
    // Ett tryck pausar, och ett till fortsätter. Annars skulle det välja dagen, och kartan zoomade ut till hela den.
    if (gang) return gang.paus ? fortsatt() : pausa()
    const dag = styrning.narmast(e.containerPoint)
    if (dag === null) onTom()
    else onDag(dag)
  }
  /** Man har zoomat själv medan man följer leden. Då ligger kartan kvar i den zoomen. */
  const zoomade = () => {
    drog = performance.now()
    egenZoom = true
    visad = undefined
    if (gang) styrning.ligger = true
  }
  /** Leaflet hoppar över ett tryck på plus medan kartan zoomar, så trycken samlas och görs efteråt. */
  let zoomKvar = 0
  let zoomar = false
  const zoomaVidare = () => {
    zoomar = false
    if (!zoomKvar) return
    const mal = klam(k.getZoom() + zoomKvar, k.getMinZoom(), k.getMaxZoom())
    zoomKvar = 0
    if (Math.abs(mal - k.getZoom()) < 0.01) return
    zoomar = !lugn
    k.setZoom(mal, { animate: !lugn })
  }
  const nyp = (e: TouchEvent) => {
    if (e.touches.length > 1) zoomade()
  }
  // På håll ligger stugorna tätt och skymmer leden.
  const glesa = () => k.getContainer().classList.toggle('langt-bort', k.getZoom() < 8.5)
  k.on('move', flyttad)
  k.on('dragstart drag', drar)
  k.on('click', tryck)
  k.on('dblclick', zoomade)
  k.on('zoomend', glesa)
  k.on('zoomend', zoomaVidare)
  const el = k.getContainer()
  el.addEventListener('wheel', zoomade, { passive: true })
  el.addEventListener('touchmove', nyp, { passive: true })
  glesa()
  visad = vald()
  panelen()

  return {
    panelen,
    visa(dag) {
      slutaFolja()
      prick(null)
      taBortForslag()
      satSkylt(null)
      valt = null
      visaDag(dag)
    },
    visaStalle(s) {
      slutaFolja()
      taBortForslag()
      valt = s
      egenZoom = false
      visad = undefined
      satSkylt(s.punkt, [s.namn])
      flyg(s.punkt, Math.max(k.getZoom(), 11))
      placeraBubbla()
    },
    visaTopp(punkt) {
      slutaFolja()
      taBortForslag()
      valt = null
      const topp = toppar.find((t) => t.punkt[0] === punkt[0] && t.punkt[1] === punkt[1])
      satSkylt(punkt, [topp?.namn ?? '', topp?.hojd ? `${topp.hojd.toLocaleString('sv-SE')} m` : ''].filter(Boolean), 'topp')
      egenZoom = false
      visad = undefined
      flyg(punkt, Math.max(k.getZoom(), 12))
    },
    slappStalle() {
      slutaFolja()
      taBortForslag()
      satSkylt(null)
      valt = null
    },
    forslag(vagar) {
      slutaFolja()
      taBortForslag()
      if (!valt || vagar.length === 0) return
      linjen = vagar.map((delar, nr) => {
        const lager = delar.flatMap((del) => [
          L.polyline(del.map(latlng), { className: 'karta2d-kant', weight: 11, interactive: false }),
          L.polyline(del.map(latlng), { className: `karta2d-vag nr${nr}`, weight: 6, bubblingMouseEvents: false }).on('click', () => onForslag(nr)),
        ])
        for (const l of lager) l.addTo(forslagen)
        const langst = delar.reduce((a, b) => (b.length > a.length ? b : a))
        // Numren sprids ut, så att de inte täcker varandra där vägarna är gemensamma.
        const plats = langst[Math.floor(langst.length * (0.35 + 0.15 * nr))]
        const siffra = document.createElement('i')
        siffra.textContent = String(nr + 1)
        L.marker(latlng(plats), { icon: L.divIcon({ className: `karta2d-nummer nr${nr}`, html: siffra, iconSize: [44, 44] }), title: `Förslag ${nr + 1}`, zIndexOffset: 1000 })
          .on('click', () => onForslag(nr))
          .addTo(forslagen)
        return lager
      })
      const { vanster, topp, hoger, nere } = friyta()
      const { x: b, y: h } = k.getSize()
      const el = bubbla()
      const ram = L.latLngBounds([latlng(valt.punkt), ...vagar.flat(2).map(latlng)])
      const hogerkant = b - hoger + (el ? el.offsetWidth + 40 : 40)
      k.flyToBounds(ram, { paddingTopLeft: [vanster + 40, topp + 50], paddingBottomRight: [hogerkant, h - nere + 30], maxZoom: 13, duration: FLYG_S, animate: !lugn })
    },
    valjForslag(nr) {
      linjen.forEach((lager, i) => lager.forEach((l) => l.setStyle(stil(i, nr))))
      if (nr !== null) linjen[nr]?.forEach((l) => l.bringToFront())
    },
    folj,
    pausa,
    fortsatt,
    stanna: slutaFolja,
    peka(nr, andel, flytta) {
      const dag = dagar.find((d) => d.dag === nr)
      if (gang) {
        if (andel === null || gang.dag !== dag) return
        gang.km = andel * dag.langd
        gang.start = performance.now() - gang.km * MS_PER_KM
        if (andel < 1 && gang.natt) {
          gang.natt = false
          satSkylt(null)
        }
        const har = punktPa(dag, gang.km)
        prick(har)
        onAndel(andel, gang.paus)
        foljMed(har)
        return
      }
      const har = dag && andel !== null ? punktPa(dag, andel * dag.langd) : null
      prick(har)
      if (har && flytta) flyg(har, Math.max(k.getZoom(), 12.5))
    },
    zooma(faktor) {
      zoomade()
      zoomKvar -= Math.log2(faktor) * 1.3
      if (!zoomar) zoomaVidare()
    },
    norr() {},
    vrid() {},
    satellit() {},
    farga() {},
    matt: placeraBubbla,
    stang() {
      clearTimeout(vantar)
      cancelAnimationFrame(bild)
      gang = null
      el.removeEventListener('wheel', zoomade)
      el.removeEventListener('touchmove', nyp)
      k.off('move', flyttad)
      k.off('dragstart drag', drar)
      k.off('click', tryck)
      k.off('dblclick', zoomade)
      k.off('zoomend', glesa)
      k.off('zoomend', zoomaVidare)
      // Kartan kan redan vara borttagen när sidan stängs.
      if (k.getPane('mapPane')) for (const l of [grupp, forslagen, ...(skylt ? [skylt] : [])]) l.remove()
    },
  }
}
