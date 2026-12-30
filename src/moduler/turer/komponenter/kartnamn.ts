import L from 'leaflet'
import { hamtaKartnamn, hamtaOrter, hamtaPlatser } from '@/moduler/turer/hookar/hamtaKartlager'
import { rutnyckel } from '@/moduler/turer/logik/kartlager'
import type { Punkt } from '@/moduler/turer/logik/karta'
import { gallraNamn, tolkaPlats, type Kartnamn, type Namnmarke, type Platsnamn } from '@/moduler/turer/logik/platsnamn'

/** Namnen visas först när man har zoomat in på en dag, så att hela turen är lika lugn som förut. */
const FRAN_ZOOM = 11.1
/** På ritkartan hämtas rutorna med alla namn härifrån. Utzoomat visas bara de större orterna. */
const RUTOR_ZOOM = 9.5
const FLEST_PA_RITKARTAN = 26

const xy = ({ x, y }: L.Point) => ({ x, y })

export interface Namnval {
  /** Orterna visas också, och namn på fler zoomnivåer. Det behöver man för att hitta när man ritar. */
  orter?: boolean
  /** Om stugornas namn ska stå under deras märken. */
  stugor?: () => boolean
}

/**
 * Sjöarnas och topparnas namn på terrängkartan, små och under leden och siffrorna. Svaret tar bort dem. Går de inte att
 * hämta visas kartan utan namn.
 */
export function visaKartnamn(karta: L.Map, undvik: () => { punkter: readonly Punkt[]; marken: readonly Punkt[] }, { orter = false, stugor = () => false }: Namnval = {}): () => void {
  const lager = karta.getPane('kartnamn') ?? karta.createPane('kartnamn')
  // På ritkartan står namnen över stugornas märken, som annars täcker dem.
  lager.style.zIndex = orter ? '610' : '420'
  lager.style.pointerEvents = 'none'
  lager.setAttribute('aria-hidden', 'true')
  const grupp = L.layerGroup().addTo(karta)
  const hamtade = new Map<string, Kartnamn>()
  let nr = 0
  let stora: Kartnamn = { sjoar: [], toppar: [] }
  let stugorna: Platsnamn[] = []

  function rutorna(): string[] {
    const o = karta.getBounds()
    const ut = new Set<string>()
    for (let lng = o.getWest(); lng < o.getEast() + 0.05; lng += 0.05) for (let lat = o.getSouth(); lat < o.getNorth() + 0.05; lat += 0.05) ut.add(rutnyckel([lng, lat]))
    return [...ut]
  }

  function marke(n: Namnmarke) {
    const el = document.createElement('span')
    el.textContent = n.text
    L.marker([n.punkt[1], n.punkt[0]], { pane: 'kartnamn', interactive: false, keyboard: false, icon: L.divIcon({ className: `kartnamn ${n.sort}${n.lyft ? ' lyft' : ''}`, html: el, iconSize: [0, 0] }) }).addTo(grupp)
  }

  async function visa() {
    const denna = ++nr
    const zoom = karta.getZoom()
    if (!orter && zoom < FRAN_ZOOM) return void grupp.clearLayers()
    const rutor = !orter || zoom >= RUTOR_ZOOM ? rutorna() : []
    if (orter && !stora.orter) stora = { ...stora, orter: await hamtaOrter().catch(() => undefined) }
    if (stugor() && stugorna.length === 0) stugorna = (await hamtaPlatser().catch(() => [])).map(tolkaPlats).filter((p) => p.typ === 'stuga')
    await Promise.all(
      rutor.map(async (r) => {
        if (!hamtade.has(r)) hamtade.set(r, await hamtaKartnamn(r).catch(() => ({ sjoar: [], toppar: [] })))
      }),
    )
    if (denna !== nr) return
    grupp.clearLayers()
    const { x: bredd, y: hojd } = karta.getSize()
    const filer = rutor.flatMap((r) => hamtade.get(r) ?? [])
    // De större orterna finns redan i sin egen fil.
    const alla = orter ? [stora, ...filer.map((f) => ({ ...f, orter: f.orter?.filter((o) => o[3] === 1) }))] : filer.map(({ sjoar, toppar }) => ({ sjoar, toppar }))
    const px = (p: Punkt) => karta.latLngToContainerPoint([p[1], p[0]])
    const { punkter, marken } = undvik()
    // Runt varje siffra står platsens namn på ena sidan.
    const upptaget = [...punkter.map((p) => ({ ...xy(px(p)), halv: 8 })), ...marken.map((p) => ({ ...xy(px(p)), halv: 120 }))]
    for (const n of gallraNamn(alla, px, { bredd, hojd }, zoom, upptaget, { flest: orter ? FLEST_PA_RITKARTAN : undefined, stugor: stugor() ? stugorna : [] })) marke(n)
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
