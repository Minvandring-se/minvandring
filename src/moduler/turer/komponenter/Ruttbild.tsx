import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { hamtaIndex, HOGST, LAGST, palett, ritaTerrangruta } from '@/moduler/turer/komponenter/terrangrutor'
import { arVila } from '@/moduler/turer/logik/etapper'
import { dagmarken, kurva, kurvskala, mercator, namnsidor, perioder, utsnitt } from '@/moduler/turer/logik/etappvy'
import type { Dagslinje, Punkt } from '@/moduler/turer/logik/karta'
import { helaProfilen, hojdText, type Hojdprofil } from '@/moduler/turer/logik/ledhojd'

/** Bildens mått, i px som texten på den mäts i. Den ritas tre gånger så tät, så att den blir skarp på papper. */
const BREDD = 700
const HOJD = 460
const TATHET = 3
const KANT = { kantX: 110, kantY: 40 }

/**
 * Turen på papper: kartan med leden och dagarnas siffror, och hela turens höjdkurva. Kartan är en bild och inte en
 * karta att röra, så att den blir lika bred som papperet. Alltid i ljusa färger. onKlar säger när bilden är ritad.
 */
export function Ruttbild({ linjer, profiler, onKlar }: { linjer: readonly Dagslinje[]; profiler: ReadonlyMap<number, Hojdprofil>; onKlar: () => void }) {
  const duk = useRef<HTMLCanvasElement>(null)
  const [utanKarta, setUtanKarta] = useState(false)
  const klar = useEffectEvent(onKlar)
  useEffect(() => {
    const c = duk.current
    if (!c) return
    let aktuell = true
    rita(c, linjer, () => aktuell).then((medKarta) => {
      if (!aktuell) return
      setUtanKarta(!medKarta)
      klar()
    })
    return () => {
      aktuell = false
    }
  }, [linjer])

  const gar = linjer.filter((l) => !l.vila && !arVila(l.dag.etapp))
  const delar = gar.flatMap((l) => profiler.get(l.dag.dag) ?? [])
  // Saknar någon dag höjder skulle kurvan se ut som hela turen utan att vara det.
  const hela = delar.length === gar.length ? helaProfilen(delar) : null
  const sista = gar.at(-1)?.dag.etapp?.till
  const efterLed = linjer.some((l) => l.efterLed)

  return (
    <div className="ljusa-farger space-y-4">
      <figure className="space-y-1 break-inside-avoid">
        <canvas
          ref={duk}
          width={BREDD * TATHET}
          height={HOJD * TATHET}
          role="img"
          aria-label={`Karta över turen, ${gar.length} ${gar.length === 1 ? 'dag' : 'dagar'}${sista ? ` till ${sista}` : ''}`}
          className="block h-auto w-full rounded-ruta border border-border"
        />
        <figcaption className="text-xs text-muted-foreground">
          {utanKarta && 'Kartbilden gick inte att hämta. '}
          {efterLed ? 'Leden och sjöarna' : 'Sjöarna'} © OpenStreetMap, höjder Copernicus. Siffran visar var dagen slutar. Ersätter inte en fjällkarta.
        </figcaption>
      </figure>
      {hela && <Hojdbild profil={hela} dagar={gar.map((l, i) => ({ dag: l.dag.dag, langd: delar[i].langd }))} />}
    </div>
  )
}

/** Hela turens höjdkurva för papper. Texten ligger utanför bilden, så att den är lika stor hur bred kurvan än är. */
function Hojdbild({ profil, dagar }: { profil: Hojdprofil; dagar: readonly { dag: number; langd: number }[] }) {
  const linje = kurva(profil.hojder, { bredd: 1000, topp: 4, botten: 100 }, kurvskala(profil))
  const start = dagar.map((_, n) => dagar.slice(0, n).reduce((s, d) => s + d.langd, 0) / profil.langd)
  return (
    <figure className="break-inside-avoid">
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden className="block h-24 w-full border-b border-border">
        <path d={`${linje}L1000 100L0 100Z`} className="fill-primary-soft" />
        {start.slice(1).map((x) => (
          <path key={x} d={`M${x * 1000} 0V100`} strokeWidth="1" vectorEffect="non-scaling-stroke" className="stroke-border" />
        ))}
        <path d={linje} fill="none" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="stroke-primary" />
      </svg>
      <div aria-hidden className="relative h-5 text-xs">
        {dagar.map((d, i) => (
          <span key={d.dag} className="absolute -translate-x-1/2" style={{ left: `${(start[i] + d.langd / profil.langd / 2) * 100}%` }}>
            {d.dag}
          </span>
        ))}
      </div>
      <figcaption className="text-sm text-muted-foreground">
        Hela turen: ungefär {hojdText(profil.upp)} upp och {hojdText(profil.ner)} ner. Lägst {hojdText(profil.lagst)} och högst {hojdText(profil.hogst)} över havet.
      </figcaption>
    </figure>
  )
}

/** Ritar kartan. Svarar false när terrängen inte gick att hämta, och då syns leden på en tom botten. */
async function rita(c: HTMLCanvasElement, linjer: readonly Dagslinje[], aktuell: () => boolean): Promise<boolean> {
  const g = c.getContext('2d')
  const u = utsnitt(linjer.map((l) => l.linje), { bredd: BREDD, hojd: HOJD, ...KANT }, 12)
  if (!g || !u) return true
  const stil = getComputedStyle(c)
  const farg = (namn: string) => stil.getPropertyValue(namn).trim()
  const px = (p: Punkt) => {
    const m = mercator(p)
    return { x: (m.x - u.x) * u.skala, y: (m.y - u.y) * u.skala }
  }

  // Terrängen. En ruta är 256 px i sin egen zoom, och en högre zoom än bilden behöver ger skärpan på papper.
  const farger = palett(c)
  const z = Math.min(HOGST, Math.max(LAGST, Math.ceil(Math.log2(u.skala / 256)) + 1))
  const antal = 2 ** z
  const rutor: { duk: HTMLCanvasElement; x: number; y: number }[] = []
  let medKarta = true
  try {
    const index = await hamtaIndex()
    const klara: Promise<void>[] = []
    for (let x = Math.floor(u.x * antal); x / antal < u.x + BREDD / u.skala; x++)
      for (let y = Math.floor(u.y * antal); y / antal < u.y + HOJD / u.skala; y++) {
        const { duk, klar } = ritaTerrangruta(index, farger, z, x, y)
        rutor.push({ duk, x, y })
        klara.push(klar)
      }
    await Promise.all(klara)
  } catch {
    medKarta = false
    rutor.length = 0
  }
  const typsnitt = stil.fontFamily
  await document.fonts.load(`600 14px ${typsnitt}`).catch(() => [])
  if (!aktuell()) return medKarta

  g.setTransform(TATHET, 0, 0, TATHET, 0, 0)
  g.fillStyle = farg('--color-terrang-mark')
  g.fillRect(0, 0, BREDD, HOJD)
  g.imageSmoothingQuality = 'high'
  const sida = u.skala / antal
  // Rutorna läggs på hela bildpunkter, annars syns en ljus linje mellan dem.
  const hel = (v: number) => Math.round(v * TATHET) / TATHET
  for (const r of rutor) {
    const [x, y] = [hel((r.x / antal - u.x) * u.skala), hel((r.y / antal - u.y) * u.skala)]
    g.drawImage(r.duk, x, y, hel((r.x / antal - u.x) * u.skala + sida) - x, hel((r.y / antal - u.y) * u.skala + sida) - y)
  }

  const [led, kant] = [farg('--color-etapp-led'), farg('--color-etapp-kant')]
  g.lineJoin = g.lineCap = 'round'
  const vagar = linjer.filter((l) => !l.vila).map((l) => l.linje.map(px))
  for (const [bredd, stroke] of [
    [7, kant],
    [3.5, led],
  ] as const) {
    g.lineWidth = bredd
    g.strokeStyle = stroke
    for (const vag of vagar) {
      g.beginPath()
      vag.forEach(({ x, y }, i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
      g.stroke()
    }
  }

  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const namn = (dag: number) => linjer.find((l) => l.dag.dag === dag)?.dag.etapp?.till ?? null
  const marken = dagmarken(linjer, linjer[0].dag.etapp?.fran ?? null, namn).map((m) => ({ ...m, ...px(m.punkt) }))
  g.font = `600 14px ${typsnitt}`
  const sidor = namnsidor(marken.map((m) => ({ x: m.x, y: m.y, bredd: m.text ? g.measureText(m.text).width : 0 })), vagar.flat(), BREDD)
  // Starten ritas underst, så att siffran syns när turen slutar där den började. Annars ligger den första dagen överst.
  const [forst, ...resten] = marken.entries()
  for (const [i, m] of [forst, ...resten.reverse()]) {
    const text = m.dag === 0 ? '' : perioder(m.dagar)
    g.font = `700 13px ${typsnitt}`
    const halv = m.dag === 0 ? 6 : 12
    const extra = Math.max(0, g.measureText(text).width / 2 - 8)
    for (const [kantbredd, fyll] of [
      [2.5, kant],
      [0, led],
    ] as const) {
      g.beginPath()
      g.roundRect(m.x - halv - extra - kantbredd, m.y - halv - kantbredd, 2 * (halv + extra + kantbredd), 2 * (halv + kantbredd), halv + kantbredd)
      g.fillStyle = fyll
      g.fill()
    }
    g.fillStyle = kant
    if (m.dag === 0) {
      g.beginPath()
      g.arc(m.x, m.y, 2.5, 0, 7)
      g.fill()
    } else g.fillText(text, m.x, m.y + 0.5)
    const plats = sidor[i]
    if (!m.text || !plats) continue
    g.font = `600 14px ${typsnitt}`
    g.textAlign = plats === 'hoger' ? 'left' : 'right'
    const x = m.x + (plats === 'hoger' ? 1 : -1) * (halv + extra + 7)
    g.lineWidth = 4
    g.strokeStyle = kant
    g.strokeText(m.text, x, m.y)
    g.fillStyle = farg('--color-etapp-prick')
    g.fillText(m.text, x, m.y)
    g.textAlign = 'center'
  }
  return medKarta
}
