// Gör public/osm/etapper.json: ledernas riktiga etapper. De flesta ligger i OpenStreetMap som delar av leden med egna
// namn, och några är avskrivna från dem som sköter leden (scripts/osm/etapper-kallor.json).
//
//   npm run etapper
//
// Kör om efter npm run kartlager och npm run slingor. Går en led inte att reda ut säkert tas etapperna inte med, och
// då visar appen ett eget förslag i stället. Hela arbetsgången står i docs/kartlager.md.
import fs from 'node:fs'
import path from 'node:path'
import { createServer } from 'vite'

const rot = path.resolve(import.meta.dirname, '..')
const osm = path.join(rot, 'public', 'osm')
const las = (...fil) => JSON.parse(fs.readFileSync(path.join(...fil), 'utf8'))

const vite = await createServer({ root: rot, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false } })
try {
  const ladda = (fil) => vite.ssrLoadModule(`/src/moduler/turer/logik/${fil}.ts`)
  const { ledvag, rutfil } = await ladda('ledvag')
  const { skapaLedplan } = await ladda('ledplan')
  const { rutaMedEgnaStugor } = await ladda('egnastugor')
  const { etapperIKartan, etapperUrKalla } = await ladda('etappimport')
  const { andar } = las(osm, 'namn', 'andar.json')
  const { INGEN_PLATS } = await ladda('ledplan')
  const platser = [...las(osm, 'namn', 'platser.json').platser.map(([namn, , , lng, lat]) => ({ namn, punkt: [lng, lat] })), ...las(osm, 'namn', 'orter.json').orter.map(([namn, lng, lat]) => ({ namn, punkt: [lng, lat] }))].filter((p) => !INGEN_PLATS.test(p.namn))
  const kallor = las(import.meta.dirname, 'osm', 'etapper-kallor.json')
  const rutor = new Map()
  const ruta = (r) => rutor.get(r) ?? rutor.set(r, rutaMedEgnaStugor(r, las(osm, rutfil(r)))).get(r)

  const leder = {}
  for (const l of [...las(osm, 'leder.json').leder, ...las(osm, 'slingor.json').leder]) {
    if (!l.land.includes('SE') || kallor.finns[l.namn] || kallor.utan.includes(l.namn)) continue
    const filer = l.rutor.map((r) => ({ ruta: r, fil: ruta(r) }))
    const egen = kallor.leder[l.namn]
    if (!egen && !filer.some(({ fil }) => fil.leder.some(([led, etapp]) => led === l.namn && etapp))) continue
    const vag = ledvag(filer, l.namn)
    const plan = vag && skapaLedplan(l.namn, vag, (l.andar ?? andar[l.namn] ?? []).map(([namn, lng, lat]) => ({ namn, punkt: [lng, lat] })))
    const svar = egen ? etapperUrKalla(plan, egen, platser) : etapperIKartan(l.namn, filer.map(({ fil }) => fil), plan, platser, kallor.namn[l.namn])
    if (typeof svar === 'string') console.log(`- ${l.namn}: ${svar}`)
    else {
      leder[l.namn] = svar
      console.log(`+ ${l.namn}: ${svar.etapper.length} etapper, ${svar.etapper.filter((e) => e[0] === null || e[1] === null).length} utan namn${plan ? '' : ', utan plats på vägen'}`)
    }
  }
  if (Object.keys(leder).length < 20) throw new Error('För lite data. Inget skrevs.')
  fs.writeFileSync(path.join(osm, 'etapper.json'), JSON.stringify({ kalla: '© OpenStreetMap-bidragsgivarna', licens: 'ODbL 1.0, https://www.openstreetmap.org/copyright', leder, finns: kallor.finns }))
  console.log(`${Object.keys(leder).length} leder.`)
} finally {
  await vite.close()
}
