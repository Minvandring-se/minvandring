// Namnen i public/osm/namn: platserna man får förslag på när man skriver Från och Till, orterna vid ledernas ändar och
// sjöarna och topparna på terrängkartan.
//
//   python scripts/osm/namn.py <mapp>    hämtar namnen (se docs/kartlager.md)
//   npm run kartnamn -- <mapp>           läser <mapp>/namn.json och skriver public/osm/namn/
//
// Kör om efter npm run kartlager, eftersom platserna och ändarna räknas ur lederna.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { createServer } from 'vite'

const rot = path.resolve(import.meta.dirname, '..')
const osm = path.join(rot, 'public', 'osm')
const mapp = process.argv[2]
if (!mapp) throw new Error('Ange mappen med namn.json: npm run kartnamn -- C:\\Users\\namn\\kartnamn')
const las = (...fil) => JSON.parse(fs.readFileSync(path.join(...fil), 'utf8'))
const { toppar, vatten, orter, utgava } = las(mapp, 'namn.json')
if (toppar.length < 1000 || vatten.length < 1000 || orter.length < 1000) throw new Error('För lite data. Inget skrevs.')

const KALLA = { kalla: '© OpenStreetMap-bidragsgivarna', licens: 'ODbL 1.0, https://www.openstreetmap.org/copyright' }

const vite = await createServer({ root: rot, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false } })
try {
  const ladda = (fil) => vite.ssrLoadModule(`/src/moduler/turer/logik/${fil}.ts`)
  const { ledvag } = await ladda('ledvag')
  const { avstandKm } = await ladda('karta')
  const { kartplatser, ledlinjer, rutnyckel } = await ladda('kartlager')
  const { HUSBIL, ortnamn, RASTSTUGA, skapaLedplan, startstallen } = await ladda('ledplan')
  const rutor = new Map(las(osm, 'index.json').rutor.map((r) => [r, las(osm, 'rutor', `${r}.json`)]))

  // Ledernas punkter i ett rutnät på ungefär en kilometer.
  const nat = new Map()
  const cell = ([lng, lat]) => [Math.floor(lng / 0.02), Math.floor(lat / 0.01)]
  for (const fil of rutor.values())
    for (const { delar } of ledlinjer(fil))
      for (const del of delar)
        for (const p of del) {
          const k = cell(p).join()
          const lista = nat.get(k)
          if (lista) lista.push(p)
          else nat.set(k, [p])
        }
  const tillLed = (p, max) => {
    const [x, y] = cell(p)
    const n = Math.ceil(max) + 1
    let bast = Infinity
    for (let dx = -n; dx <= n; dx++) for (let dy = -n; dy <= n; dy++) for (const q of nat.get(`${x + dx},${y + dy}`) ?? []) bast = Math.min(bast, avstandKm(p, q))
    return bast <= max
  }

  const byar = orter.filter(([, , , sort]) => sort)
  /** Orten som ligger närmast en punkt. En by får ligga längre bort än en gård. */
  const ortVid = (punkt) =>
    byar
      .flatMap(([namn, lng, lat, sort]) => {
        if (Math.abs(lat - punkt[1]) > 0.04 || Math.abs(lng - punkt[0]) > 0.1) return []
        const d = avstandKm(punkt, [lng, lat])
        const max = sort === 'hamlet' ? 1.5 : 3
        return d <= max ? [{ namn, d: sort === 'hamlet' ? d + 1 : d }] : []
      })
      .sort((a, b) => a.d - b.d)[0]?.namn

  const runt = (x) => Math.round(x * 1e4) / 1e4
  const andar = {}
  const platser = []
  const laggTill = (ort, namn, sort, [lng, lat]) => {
    if (platser.some((p) => p[0].toLowerCase() === ort.toLowerCase() && avstandKm([p[3], p[4]], [lng, lat]) < 3)) return
    platser.push([ort, namn === ort ? '' : namn, sort, runt(lng), runt(lat)])
  }
  for (const [r, fil] of rutor)
    for (const p of kartplatser(r, fil)) if ((p.sort === 'stuga' || p.sort === 'obemannad') && p.namn && !RASTSTUGA.test(p.namn) && !HUSBIL.test(p.namn)) laggTill(ortnamn(p.namn), p.namn, 'stuga', p.punkt)
  for (const { namn, rutor: iRutor } of las(osm, 'leder.json').leder) {
    const vag = ledvag(iRutor.map((r) => ({ ruta: r, fil: rutor.get(r) })), namn)
    if (!vag) continue
    if (!vag.varv) {
      const vid = [vag.linje[0], vag.linje[vag.linje.length - 1]].flatMap((p) => {
        const ort = ortVid(p)
        return ort ? [[ort, runt(p[0]), runt(p[1])]] : []
      })
      if (vid.length > 0) andar[namn] = vid
    }
    const plan = skapaLedplan(namn, vag, (andar[namn] ?? []).map(([ort, lng, lat]) => ({ namn: ort, punkt: [lng, lat] })))
    for (const s of startstallen(plan)) {
      if (/^Ledens /.test(s.ort)) continue
      const i = plan.pos.reduce((b, p, i) => (Math.abs(p - s.pos) < Math.abs(plan.pos[b] - s.pos) ? i : b), 0)
      laggTill(s.ort, s.namn, s.sort === 'ande' ? 'ort' : s.sort, plan.linje[i])
    }
  }
  for (const [namn, lng, lat, sort] of byar) if (sort !== 'hamlet' && tillLed([lng, lat], 1.5)) laggTill(namn, namn, 'ort', [lng, lat])

  // Sjöarna, topparna och orterna i hela landet, i samma rutor som lederna. Det största och det högsta först.
  const karta = new Map()
  const iRuta = (sort, rader) => {
    for (const [namn, lng, lat, matt] of rader) {
      const r = rutnyckel([lng, lat])
      if (!karta.has(r)) karta.set(r, { sjoar: [], toppar: [], orter: [] })
      karta.get(r)[sort].push([namn.split(/ ?[/;] ?/)[0], runt(lng), runt(lat), matt])
    }
  }
  iRuta('sjoar', vatten.toSorted((a, b) => b[3] - a[3]))
  iRuta('toppar', toppar.filter((t) => t[3] !== null).map((t) => [t[0], t[1], t[2], Math.round(t[3])]).sort((a, b) => b[3] - a[3]))

  // Storleken på orten: 4 stad, 3 mindre stad, 2 by och 1 gård eller liten by.
  const STORLEK = { city: 4, town: 3, village: 2, hamlet: 1 }
  const medStorlek = byar.map(([namn, lng, lat, sort]) => [namn, lng, lat, STORLEK[sort]]).sort((a, b) => b[3] - a[3])
  iRuta('orter', medStorlek)

  const ut = path.join(osm, 'namn')
  fs.rmSync(ut, { recursive: true, force: true })
  fs.mkdirSync(path.join(ut, 'karta'), { recursive: true })
  let gzip = 0
  const skriv = (fil, innehall) => {
    const text = JSON.stringify({ ...KALLA, utgava, ...innehall })
    fs.writeFileSync(path.join(ut, fil), text)
    return zlib.gzipSync(text).length
  }
  const [pl, an] = [skriv('platser.json', { platser }), skriv('andar.json', { andar })]
  // De större orterna i en fil, för kartan när man har zoomat ut.
  gzip += skriv('orter.json', { orter: medStorlek.filter((o) => o[3] > 1).map(([namn, lng, lat, storlek]) => [namn, runt(lng), runt(lat), storlek]) })
  for (const [r, v] of karta) gzip += skriv(`karta/${r}.json`, v)
  const kb = (n) => `${Math.round(n / 1000)} kB`
  console.log(`${platser.length} platser (${kb(pl)} med gzip), ändar för ${Object.keys(andar).length} leder (${kb(an)}), ${karta.size} rutor med namn (${kb(gzip)}).`)
} finally {
  await vite.close()
}
