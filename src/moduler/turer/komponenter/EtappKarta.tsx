import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Sektion } from '@/components/ui/sektion'
import { Select } from '@/components/ui/select'
import { etapprubrik, kmFran, kmText, nattText, type Etappdag } from '@/moduler/turer/logik/etapper'
import {
  avrundaPunkt,
  forvaldKalla,
  kartkallor,
  kmForLinje,
  linjeKm,
  MAX_PUNKTER,
  MIN_PUNKTER,
  omrade,
  tolkaLinje,
  type Kartkalla,
  type Punkt,
} from '@/moduler/turer/logik/karta'
import { cn } from '@/lib/utils'

// Utan linjer visas fjällen från Jämtland till Lappland.
const START: L.LatLngTuple = [65.5, 15.5]
const START_ZOOM = 5

function latlng(p: Punkt): L.LatLngTuple {
  return [p[1], p[0]]
}

/**
 * Etapperna på kartan: varje dags linje och övernattningen som en punkt. Ägare och redigerare ritar en dag i taget
 * genom att trycka ut punkter längs leden. Laddas bara när etappsidan visas (Leaflet är stort).
 */
export function EtappKarta({
  dagar,
  kanAndra,
  onSparaLinje,
}: {
  dagar: readonly Etappdag[]
  kanAndra: boolean
  /** Sparar dagens linje (null tar bort den). km sätts bara när dagen saknar sträcka. */
  onSparaLinje: (dag: number, linje: Punkt[] | null, km?: number) => Promise<boolean>
}) {
  const kallor = useMemo(() => kartkallor(import.meta.env.VITE_THUNDERFOREST_KEY), [])
  const linjer = useMemo(
    () => dagar.map((d) => ({ dag: d, linje: tolkaLinje(d.etapp?.linje) })).filter((x): x is { dag: Etappdag; linje: Punkt[] } => x.linje !== null),
    [dagar],
  )
  const [kalla, setKalla] = useState<Kartkalla>(() => forvaldKalla(kallor, linjer.map((l) => l.linje)))
  const [ritar, setRitar] = useState<number | null>(null)
  const [utkast, setUtkast] = useState<Punkt[]>([])
  const [valdDag, setValdDag] = useState<number>(dagar[0]?.dag ?? 1)
  const [sparar, setSparar] = useState(false)
  const [sparfel, setSparfel] = useState(false)
  const [kartfel, setKartfel] = useState(false)

  const behallare = useRef<HTMLDivElement>(null)
  const karta = useRef<L.Map | null>(null)
  const lager = useRef<L.LayerGroup | null>(null)
  const bakgrund = useRef<L.TileLayer | null>(null)
  const anpassad = useRef(false)
  const ritarRef = useRef<number | null>(null)
  useEffect(() => {
    ritarRef.current = ritar
  }, [ritar])

  // Kartan skapas en gång.
  useEffect(() => {
    if (!behallare.current) return
    const k = L.map(behallare.current, { center: START, zoom: START_ZOOM, zoomSnap: 0.5 })
    k.attributionControl.setPrefix('<a href="https://leafletjs.com/">Leaflet</a>')
    lager.current = L.layerGroup().addTo(k)
    k.on('click', (e: L.LeafletMouseEvent) => {
      if (ritarRef.current === null) return
      setUtkast((u) => (u.length >= MAX_PUNKTER ? u : [...u, avrundaPunkt(e.latlng.lng, e.latlng.lat)]))
    })
    karta.current = k
    return () => {
      k.remove()
      karta.current = null
    }
  }, [])

  // Bakgrundskartan. Går flera bilder i rad inte att hämta visas ett meddelande i stället för en tom ruta.
  useEffect(() => {
    const k = karta.current
    if (!k) return
    setKartfel(false)
    let fel = 0
    let laddade = 0
    const t = L.tileLayer(kalla.url, { attribution: kalla.attribution, maxZoom: kalla.maxZoom, referrerPolicy: 'origin' })
    t.on('tileerror', () => {
      fel += 1
      if (fel >= 4 && laddade === 0) setKartfel(true)
    })
    t.on('tileload', () => {
      laddade += 1
    })
    t.addTo(k)
    bakgrund.current?.remove()
    bakgrund.current = t
    return () => {
      t.remove()
    }
  }, [kalla])

  // Linjerna och övernattningarna, och utkastet när man ritar.
  useEffect(() => {
    const k = karta.current
    const g = lager.current
    if (!k || !g) return
    g.clearLayers()
    for (const { dag, linje } of linjer) {
      if (dag.dag === ritar) continue
      L.polyline(linje.map(latlng), { className: 'etapplinje', weight: 4, interactive: false }).addTo(g)
      const natt = nattText(dag.etapp) ?? dag.etapp?.till ?? null
      L.circleMarker(latlng(linje[linje.length - 1]), { className: 'etapppunkt', radius: 7, weight: 2 })
        .bindTooltip(`Dag ${dag.dag}${natt ? `: ${natt}` : ''}`)
        .addTo(g)
    }
    if (ritar !== null && utkast.length > 0) {
      if (utkast.length > 1) L.polyline(utkast.map(latlng), { className: 'etapplinje-ritas', weight: 4, interactive: false }).addTo(g)
      L.circleMarker(latlng(utkast[utkast.length - 1]), { className: 'etapppunkt-ritas', radius: 7, weight: 2, interactive: false }).addTo(g)
    }
    // Första gången visas alla linjer. Sedan flyttas kartan inte av sig själv.
    if (!anpassad.current) {
      const o = omrade(linjer.map((l) => l.linje))
      if (o) {
        k.invalidateSize()
        k.fitBounds(o, { padding: [24, 24], maxZoom: 13 })
        anpassad.current = true
      }
    }
  }, [linjer, ritar, utkast])

  useEffect(() => {
    behallare.current?.classList.toggle('karta-ritar', ritar !== null)
  }, [ritar])

  function borjaRita(dag: number) {
    setUtkast(linjer.find((l) => l.dag.dag === dag)?.linje ?? [])
    setRitar(dag)
    setSparfel(false)
  }

  async function spara(linje: Punkt[] | null) {
    if (ritar === null) return
    const dag = dagar.find((d) => d.dag === ritar)
    setSparar(true)
    setSparfel(false)
    const km = linje && kmFran(dag?.etapp?.km) === null ? (kmForLinje(linje) ?? undefined) : undefined
    const ok = await onSparaLinje(ritar, linje, km)
    setSparar(false)
    if (!ok) {
      setSparfel(true)
      return
    }
    setRitar(null)
    setUtkast([])
  }

  const valId = useId()
  const ritdag = dagar.find((d) => d.dag === ritar)
  const hadeLinje = ritar !== null && linjer.some((l) => l.dag.dag === ritar)

  return (
    <Sektion
      rubrik="Karta"
      atgard={
        kallor.length > 1 ? (
          <div className="flex gap-1" role="group" aria-label="Karta över">
            {kallor.map((k) => (
              <Button key={k.nyckel} variant={k.nyckel === kalla.nyckel ? 'outline' : 'ghost'} aria-pressed={k.nyckel === kalla.nyckel} onClick={() => setKalla(k)}>
                {k.namn}
              </Button>
            ))}
          </div>
        ) : undefined
      }
    >
      <div className="space-y-3">
        <div ref={behallare} role="region" aria-label="Karta över etapperna" className="isolate h-80 overflow-hidden rounded-ruta border border-border sm:h-[26rem]" />
        {kartfel && (
          <p className="text-sm font-semibold text-accent-strong" role="status">
            Kartbilden går inte att hämta just nu. Linjerna finns kvar, och kartan syns igen när den går att hämta.
          </p>
        )}
        {kallor.length === 1 && <p className="text-sm text-muted-foreground">Kartbilden visar bara Norge i detalj. Linjerna går att rita överallt.</p>}
        {linjer.length === 0 && ritar === null && (
          <p className="text-sm text-muted-foreground">
            {kanAndra ? 'Ingen dag är ritad än. Välj en dag och tryck ut leden på kartan.' : 'Ingen dag är ritad på kartan än.'}
          </p>
        )}
        {kanAndra && ritar === null && (
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1 space-y-1">
              <label htmlFor={valId} className="text-sm font-medium">
                Rita en dag
              </label>
              <Select id={valId} value={valdDag} onChange={(e) => setValdDag(Number(e.target.value))}>
                {dagar.map((d) => (
                  <option key={d.dag} value={d.dag}>
                    {`Dag ${d.dag}${etapprubrik(d.etapp) ? `: ${etapprubrik(d.etapp)}` : ''}${linjer.some((l) => l.dag.dag === d.dag) ? ' (ritad)' : ''}`}
                  </option>
                ))}
              </Select>
            </div>
            <Button variant="outline" onClick={() => borjaRita(valdDag)}>
              {linjer.some((l) => l.dag.dag === valdDag) ? 'Ändra linjen' : 'Rita'}
            </Button>
          </div>
        )}
        {kanAndra && ritar !== null && (
          <div className="space-y-3 rounded-ruta border border-border p-3">
            <div>
              <p className="font-semibold">
                Dag {ritar}
                {ritdag && etapprubrik(ritdag.etapp) ? `: ${etapprubrik(ritdag.etapp)}` : ''}
              </p>
              <p className="text-sm text-muted-foreground">Tryck på kartan längs leden, i ordning. Sista punkten är där ni sover.</p>
            </div>
            <p className={cn('text-sm', utkast.length < MIN_PUNKTER && 'text-muted-foreground')} aria-live="polite">
              {utkast.length === 0
                ? 'Inga punkter än.'
                : `${utkast.length} ${utkast.length === 1 ? 'punkt' : 'punkter'}${utkast.length >= MIN_PUNKTER ? `, ${kmText(Math.round(linjeKm(utkast) * 10) / 10)} längs linjen` : ''}`}
              {utkast.length >= MAX_PUNKTER && ` Högst ${MAX_PUNKTER} punkter.`}
            </p>
            {sparfel && <p className="text-sm font-semibold text-accent-strong">Det gick inte att spara. Kontrollera uppkopplingen och försök igen.</p>}
            <div className="flex flex-wrap gap-2">
              <Button disabled={sparar || utkast.length < MIN_PUNKTER} onClick={() => spara(utkast)}>
                Spara linjen
              </Button>
              <Button variant="outline" disabled={sparar || utkast.length === 0} onClick={() => setUtkast((u) => u.slice(0, -1))}>
                Ångra punkt
              </Button>
              {hadeLinje && (
                <Button variant="outline" disabled={sparar} onClick={() => spara(null)}>
                  Ta bort linjen
                </Button>
              )}
              <Button
                variant="ghost"
                disabled={sparar}
                onClick={() => {
                  setRitar(null)
                  setUtkast([])
                  setSparfel(false)
                }}
              >
                Avbryt
              </Button>
            </div>
          </div>
        )}
      </div>
    </Sektion>
  )
}
