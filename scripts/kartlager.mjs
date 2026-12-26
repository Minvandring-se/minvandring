// Gör om leder.geojson, stugor.geojson och platser.geojson från scripts/osm/ till filerna i public/osm som kartan visar.
//
//   npm run kartlager -- <mappen resultat>    skriver public/osm/
//
// Hela arbetsgången står i docs/kartlager.md. Logiken ligger i src/moduler/turer/logik/kartlagerimport.ts och laddas
// genom Vite, så att TypeScript går att köra utan extra verktyg. Datan är © OpenStreetMap-bidragsgivarna (ODbL).
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { createServer } from 'vite'

const rot = path.resolve(import.meta.dirname, '..')
const ut = path.join(rot, 'public', 'osm')
const mapp = process.argv[2]
if (!mapp) throw new Error('Ange mappen med resultatet, till exempel: npm run kartlager -- C:\\Users\\namn\\osm-leder\\resultat')
const las = (fil) => JSON.parse(fs.readFileSync(path.join(mapp, fil), 'utf8'))
const kb = (n) => `${Math.round(n / 1000)} kB`

const vite = await createServer({ root: rot, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false } })
try {
  const { byggKartlager } = await vite.ssrLoadModule('/src/moduler/turer/logik/kartlagerimport.ts')
  const leder = las('leder.geojson').features
  const platser = [...las('stugor.geojson').features, ...las('platser.geojson').features]
  const hamtad = las('resultat.json').skapad.slice(0, 10)
  const { oversikt, rutor } = byggKartlager(leder, platser)

  // Ett trasigt underlag ska aldrig ersätta filerna som finns.
  if (oversikt.linjer.length < 100 || rutor.size < 100) throw new Error(`För lite data: ${oversikt.linjer.length} linjer i översikten och ${rutor.size} rutor. Inget skrevs.`)

  const kalla = { kalla: '© OpenStreetMap-bidragsgivarna', licens: 'ODbL 1.0, https://www.openstreetmap.org/copyright' }
  fs.rmSync(ut, { recursive: true, force: true })
  fs.mkdirSync(path.join(ut, 'rutor'), { recursive: true })
  const storlekar = []
  const skriv = (fil, innehall) => {
    const text = JSON.stringify({ ...kalla, ...innehall })
    fs.writeFileSync(path.join(ut, fil), text)
    storlekar.push({ fil, byte: text.length, gzip: zlib.gzipSync(text).length })
  }
  skriv('index.json', { hamtad, rutor: [...rutor.keys()] })
  skriv('oversikt.json', oversikt)
  for (const [k, r] of rutor) skriv(`rutor/${k}.json`, r)

  const antal = {}
  for (const r of rutor.values()) for (const [sort] of r.platser) antal[sort] = (antal[sort] ?? 0) + 1
  const summa = (f) => storlekar.reduce((s, x) => s + x[f], 0)
  console.log(`${leder.length} leder, ${rutor.size} rutor, hämtat ${hamtad}`)
  console.log('Platser:', antal)
  console.log(`Totalt ${kb(summa('byte'))}, ${kb(summa('gzip'))} med gzip. Översikten ${kb(storlekar[1].gzip)} med gzip.`)
  console.log('Störst:', storlekar.toSorted((a, b) => b.gzip - a.gzip).slice(0, 5).map((s) => `${s.fil} ${kb(s.gzip)}`).join(', '))
} finally {
  await vite.close()
}
