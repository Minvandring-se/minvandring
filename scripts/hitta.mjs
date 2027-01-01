// Gör public/osm/hitta.json, listan med alla svenska leder i Hitta: längd, högsta punkt, landskap, län och om man går
// runt. Räknas ur leder.json, slingor.json och höjderna, så kör den sist.
//
//   npm run hitta -- <mapp>     med langa.json från scripts/osm/slingor.py
//
// Hela arbetsgången står i docs/kartlager.md.
import fs from 'node:fs'
import path from 'node:path'
import { createServer } from 'vite'

const rot = path.resolve(import.meta.dirname, '..')
const osm = path.join(rot, 'public', 'osm')
const mapp = process.argv[2]
if (!mapp) throw new Error('Ange mappen med langa.json: npm run hitta -- <mapp>')
const las = (fil) => JSON.parse(fs.readFileSync(fil, 'utf8'))

const vite = await createServer({ root: rot, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false } })
try {
  const { ledvag, rutfil } = await vite.ssrLoadModule('/src/moduler/turer/logik/ledvag.ts')
  const { skapaLedplan, startstallen, helaLeden } = await vite.ssrLoadModule('/src/moduler/turer/logik/ledplan.ts')
  const { hojdfil, packaUppHojder } = await vite.ssrLoadModule('/src/moduler/turer/logik/ledhojd.ts')
  const { hittapost, MINSTA_KM } = await vite.ssrLoadModule('/src/moduler/turer/logik/slingimport.ts')
  const { rutaMedEgnaStugor } = await vite.ssrLoadModule('/src/moduler/turer/logik/egnastugor.ts')
  const langa = las(path.join(mapp, 'langa.json'))
  const { andar } = las(path.join(osm, 'namn', 'andar.json'))
  const rutor = new Map()
  const ruta = (r) => rutor.get(r) ?? rutor.set(r, rutaMedEgnaStugor(r, las(path.join(osm, rutfil(r))))).get(r)
  const leder = ['leder.json', 'slingor.json'].flatMap((f) => las(path.join(osm, f)).leder).flatMap((l) => {
    const lan = l.lan ? [l.lan] : langa[l.namn]?.lan
    const hojder = path.join(osm, 'hojd', hojdfil(l.namn))
    if (!l.land.includes('SE') || !lan?.length || !fs.existsSync(hojder)) return []
    const vag = ledvag(l.rutor.map((r) => ({ ruta: r, fil: ruta(r) })), l.namn)
    const plan = vag && skapaLedplan(l.namn, vag, (l.andar ?? andar[l.namn] ?? []).map(([namn, lng, lat]) => ({ namn, punkt: [lng, lat] })))
    if (!plan || (!l.vid && (vag.varv ?? vag.langd) < MINSTA_KM) || startstallen(plan).length === 0) return []
    return [hittapost({ led: l.namn, vag, stracka: helaLeden(plan), hojder: packaUppHojder(las(hojder).hojder), lan, vid: l.vid, kust: l.kust ?? langa[l.namn]?.kust ?? false })]
  })
  if (leder.length < 500) throw new Error(`För lite data: ${leder.length} leder. Inget skrevs.`)
  const fil = { kalla: '© OpenStreetMap-bidragsgivarna och Naturvårdsverket', licens: 'ODbL 1.0, https://www.openstreetmap.org/copyright', leder: leder.sort((a, b) => a.led.localeCompare(b.led, 'sv')) }
  fs.writeFileSync(path.join(osm, 'hitta.json'), JSON.stringify(fil))
  console.log(`${leder.length} leder, ${leder.filter((l) => l.runda).length} rundor.`)
} finally {
  await vite.close()
}
