// Höjderna längs lederna, i två steg med scripts/terrang/terrang.py emellan:
//
//   npm run ledhojder -- punkter <mapp>    skriver <mapp>/punkter.json med en punkt var 50:e meter längs varje led
//   npm run ledhojder -- skriv <mapp>      läser <mapp>/hojder.json och skriver public/osm/hojd/
//
// Vägen räknas av samma ledvag() som appen använder, så att höjderna hamnar rätt på linjen. Hela arbetsgången och
// licenserna står i docs/kartlager.md. Kör om efter npm run kartlager.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { createServer } from 'vite'

const rot = path.resolve(import.meta.dirname, '..')
const osm = path.join(rot, 'public', 'osm')
const [steg, mapp] = process.argv.slice(2)
if (!['punkter', 'skriv'].includes(steg) || !mapp) throw new Error('Ange punkter eller skriv, och en mapp: npm run ledhojder -- punkter C:\\Users\\namn\\terrang')
const las = (fil) => JSON.parse(fs.readFileSync(fil, 'utf8'))

const vite = await createServer({ root: rot, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false } })
try {
  const { ledvag } = await vite.ssrLoadModule('/src/moduler/turer/logik/ledvag.ts')
  const { delarAvLed } = await vite.ssrLoadModule('/src/moduler/turer/logik/kartlager.ts')
  const { punkterVarje, packaHojder, hojdfil } = await vite.ssrLoadModule('/src/moduler/turer/logik/ledhojd.ts')
  const leder = las(path.join(osm, 'leder.json')).leder
  if (steg === 'punkter') {
    const rutor = new Map()
    const ruta = (r) => rutor.get(r) ?? rutor.set(r, las(path.join(osm, 'rutor', `${r}.json`))).get(r)
    const ut = []
    const narhet = new Set()
    for (const l of leder) {
      const filer = l.rutor.map((r) => ({ ruta: r, fil: ruta(r) }))
      for (const { fil } of filer) for (const del of delarAvLed(fil, l.namn)) for (const [lng, lat] of del) narhet.add(`${lng.toFixed(2)},${lat.toFixed(2)}`)
      const vag = ledvag(filer, l.namn)
      if (vag) ut.push({ led: l.namn, langd: vag.langd, punkter: punkterVarje(vag.linje, vag.km, 0.05) })
    }
    fs.mkdirSync(mapp, { recursive: true })
    fs.writeFileSync(path.join(mapp, 'punkter.json'), JSON.stringify({ leder: ut, narhet: [...narhet].map((p) => p.split(',').map(Number)) }))
    console.log(`${ut.length} leder av ${leder.length} går att dela på dagar och får höjder.`)
  } else {
    const hojder = las(path.join(mapp, 'hojder.json'))
    if (hojder.length < 100) throw new Error(`För lite data: ${hojder.length} leder. Inget skrevs.`)
    const filer = new Set(hojder.map((h) => hojdfil(h.led)))
    if (filer.size !== hojder.length) throw new Error('Två leder får samma filnamn.')
    const ut = path.join(osm, 'hojd')
    fs.rmSync(ut, { recursive: true, force: true })
    fs.mkdirSync(ut)
    let byte = 0
    let gzip = 0
    for (const h of hojder) {
      const text = JSON.stringify({
        kalla: 'Leden © OpenStreetMap-bidragsgivarna. Höjder: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved',
        licens: 'ODbL 1.0, https://www.openstreetmap.org/copyright',
        led: h.led,
        langd: Math.round(h.langd * 1000) / 1000,
        hojder: packaHojder(h.hojder),
      })
      fs.writeFileSync(path.join(ut, hojdfil(h.led)), text)
      byte += text.length
      gzip += zlib.gzipSync(text).length
    }
    console.log(`${hojder.length} filer, ${Math.round(byte / 1000)} kB, ${Math.round(gzip / 1000)} kB med gzip.`)
  }
} finally {
  await vite.close()
}
