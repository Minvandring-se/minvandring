// Ställena man kan börja och sluta på längs varje led, för sökningen mellan två stugor i Ny tur: public/osm/ledstallen.json.
//
//   npm run ledstallen
//
// Räknas ur filerna som redan finns i public/osm. Kör om efter npm run kartlager, npm run kartnamn och när en egen stuga
// har lagts till i egnastugor.ts.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { createServer } from 'vite'

const rot = path.resolve(import.meta.dirname, '..')
const osm = path.join(rot, 'public', 'osm')
const las = (...fil) => JSON.parse(fs.readFileSync(path.join(osm, ...fil), 'utf8'))

const vite = await createServer({ root: rot, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false } })
try {
  const ladda = (fil) => vite.ssrLoadModule(`/src/moduler/turer/logik/${fil}.ts`)
  const { ledvag } = await ladda('ledvag')
  const { skapaLedplan } = await ladda('ledplan')
  const { rutaMedEgnaStugor } = await ladda('egnastugor')
  const { stallenForSok } = await ladda('strackor')
  const { andar, kalla, licens, utgava } = las('namn', 'andar.json')
  const rutor = new Map(las('index.json').rutor.map((r) => [r, rutaMedEgnaStugor(r, las('rutor', `${r}.json`))]))
  const leder = {}
  for (const { namn, rutor: iRutor } of las('leder.json').leder) {
    const vag = ledvag(iRutor.map((ruta) => ({ ruta, fil: rutor.get(ruta) })), namn)
    if (!vag) continue
    const stallen = stallenForSok(skapaLedplan(namn, vag, (andar[namn] ?? []).map(([ort, lng, lat]) => ({ namn: ort, punkt: [lng, lat] }))))
    if (stallen.length > 1) leder[namn] = stallen
  }
  const text = JSON.stringify({ kalla, licens, utgava, leder })
  fs.writeFileSync(path.join(osm, 'ledstallen.json'), text)
  const antal = Object.values(leder).reduce((s, l) => s + l.length, 0)
  console.log(`${Object.keys(leder).length} leder med ${antal} ställen (${Math.round(zlib.gzipSync(text).length / 1000)} kB med gzip).`)
} finally {
  await vite.close()
}
