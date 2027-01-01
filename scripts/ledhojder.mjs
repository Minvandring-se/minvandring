// Höjderna längs lederna, i två steg med scripts/terrang/terrang.py emellan:
//
//   npm run ledhojder -- punkter <mapp>    skriver <mapp>/punkter.json med en punkt var 50:e meter längs varje led
//   npm run ledhojder -- skriv <mapp>      läser <mapp>/hojder.json och nathojder.json och skriver public/osm/hojd/
//                                          och public/osm/nat/
//
// Med nya sist görs bara de leder som saknar höjder, och de andra filerna står kvar. Kör då terrang.py <mapp> leder.
//
// Vägen räknas av samma ledvag() som appen använder, så att höjderna hamnar rätt på linjen. Hela arbetsgången och
// licenserna står i docs/kartlager.md. Kör om efter npm run kartlager och npm run slingor.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { createServer } from 'vite'

const rot = path.resolve(import.meta.dirname, '..')
const osm = path.join(rot, 'public', 'osm')
const [steg, mapp, vilka] = process.argv.slice(2)
const baraNya = vilka === 'nya'
if (!['punkter', 'skriv'].includes(steg) || !mapp) throw new Error('Ange punkter eller skriv, och en mapp: npm run ledhojder -- punkter C:\\Users\\namn\\terrang')
const KALLA =
  'Lederna © OpenStreetMap-bidragsgivarna. Höjder: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved'
const LICENS = 'ODbL 1.0, https://www.openstreetmap.org/copyright'
const las = (fil) => JSON.parse(fs.readFileSync(fil, 'utf8'))

const vite = await createServer({ root: rot, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false } })
try {
  const { ledvag, rutfil } = await vite.ssrLoadModule('/src/moduler/turer/logik/ledvag.ts')
  const { delarAvLed, packaUppLinje } = await vite.ssrLoadModule('/src/moduler/turer/logik/kartlager.ts')
  const { punkterVarje, packaHojder, hojdfil } = await vite.ssrLoadModule('/src/moduler/turer/logik/ledhojd.ts')
  const { kmLangs } = await vite.ssrLoadModule('/src/moduler/turer/logik/karta.ts')
  const leder = ['leder.json', 'slingor.json'].flatMap((f) => las(path.join(osm, f)).leder)
  const allaRutor = las(path.join(osm, 'index.json')).rutor
  if (steg === 'punkter') {
    const rutor = new Map()
    const ruta = (r) => rutor.get(r) ?? rutor.set(r, las(path.join(osm, rutfil(r)))).get(r)
    const ut = []
    const narhet = new Set()
    for (const l of leder) {
      const filer = l.rutor.map((r) => ({ ruta: r, fil: ruta(r) }))
      for (const { fil } of filer) for (const del of delarAvLed(fil, l.namn)) for (const [lng, lat] of del) narhet.add(`${lng.toFixed(2)},${lat.toFixed(2)}`)
      const vag = ledvag(filer, l.namn)
      const fil = path.join(osm, 'hojd', hojdfil(l.namn))
      if (baraNya && vag && fs.existsSync(fil) && Math.abs(las(fil).langd - vag.langd) < 0.05) continue
      if (vag) ut.push({ led: l.namn, langd: vag.langd, punkter: punkterVarje(vag.linje, vag.km, 0.05) })
    }
    // Alla bitar i kartans rutor, i filernas ordning. Skriv läser dem i samma ordning.
    const nat = (baraNya ? [] : allaRutor).flatMap((r) =>
      ruta(r).linjer.flatMap(([, delar]) =>
        delar.map((d) => {
          const linje = packaUppLinje(d)
          return punkterVarje(linje, kmLangs(linje), 0.05)
        }),
      ),
    )
    fs.mkdirSync(mapp, { recursive: true })
    fs.writeFileSync(path.join(mapp, 'punkter.json'), JSON.stringify({ nat, leder: ut, narhet: [...narhet].map((p) => p.split(',').map(Number)) }))
    console.log(`${ut.length} leder av ${leder.length} går att dela på dagar och får höjder. ${nat.length} bitar i ${allaRutor.length} rutor.`)
  } else {
    if (!baraNya) skrivNat(las(path.join(mapp, 'nathojder.json')))
    // Med nat sist i terrang.py görs bara nätet, och då står ledernas filer kvar.
    if (fs.existsSync(path.join(mapp, 'hojder.json'))) skrivLeder()
  }

  /** En fil per ruta med höjderna för varje bit i rutans fil, i samma ordning, och bitarna som går över vatten. */
  function skrivNat(bitar) {
    const ut = path.join(osm, 'nat')
    fs.rmSync(ut, { recursive: true, force: true })
    fs.mkdirSync(ut)
    let i = 0
    let byte = 0
    let gzip = 0
    for (const r of allaRutor) {
      const vatten = []
      const hojder = las(path.join(osm, 'rutor', `${r}.json`)).linjer.map(([, delar], l) =>
        delar.map((_, d) => {
          const bit = bitar[i++]
          for (const [fran, till] of bit.vatten) vatten.push([l, d, fran, till])
          return packaHojder(bit.hojder)
        }),
      )
      const text = JSON.stringify({ kalla: KALLA, licens: LICENS, hojder, vatten })
      fs.writeFileSync(path.join(ut, `${r}.json`), text)
      byte += text.length
      gzip += zlib.gzipSync(text).length
    }
    if (i !== bitar.length) throw new Error('Rutorna har ändrats sedan punkterna gjordes. Börja om från punkter.')
    console.log(`Nätet: ${allaRutor.length} filer, ${Math.round(byte / 1000)} kB, ${Math.round(gzip / 1000)} kB med gzip.`)
  }

  function skrivLeder() {
    const hojder = las(path.join(mapp, 'hojder.json'))
    if (!baraNya && hojder.length < 100) throw new Error(`För lite data: ${hojder.length} leder. Inget skrevs.`)
    const filer = new Set(hojder.map((h) => hojdfil(h.led)))
    if (filer.size !== hojder.length) throw new Error('Två leder får samma filnamn.')
    const ut = path.join(osm, 'hojd')
    if (!baraNya) fs.rmSync(ut, { recursive: true, force: true })
    fs.mkdirSync(ut, { recursive: true })
    let byte = 0
    let gzip = 0
    for (const h of hojder) {
      const text = JSON.stringify({
        kalla: KALLA,
        licens: LICENS,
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
