// Gör om slingor.json från scripts/osm/slingor.py till filerna i public/osm för de lokala lederna: public/osm/slingor.json
// (listan) och public/osm/slingor/<led>.json (en fil per led, med platserna intill).
//
//   npm run slingor -- <mapp>
//
// Kör sedan ledhojder för de nya lederna och npm run hitta. Hela arbetsgången står i docs/kartlager.md.
import fs from 'node:fs'
import path from 'node:path'
import { createServer } from 'vite'

const rot = path.resolve(import.meta.dirname, '..')
const osm = path.join(rot, 'public', 'osm')
const mapp = process.argv[2]
if (!mapp) throw new Error('Ange mappen med slingor.json: npm run slingor -- <mapp>')
const las = (fil) => JSON.parse(fs.readFileSync(fil, 'utf8'))

const vite = await createServer({ root: rot, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false } })
try {
  const { ledvag, LOKAL } = await vite.ssrLoadModule('/src/moduler/turer/logik/ledvag.ts')
  const { packaLinje, rutnyckel } = await vite.ssrLoadModule('/src/moduler/turer/logik/kartlager.ts')
  const { hojdfil } = await vite.ssrLoadModule('/src/moduler/turer/logik/ledhojd.ts')
  const { valjSlingor, andarFor, platserIntill } = await vite.ssrLoadModule('/src/moduler/turer/logik/slingimport.ts')
  const { medEgnaStugor } = await vite.ssrLoadModule('/src/moduler/turer/logik/egnastugor.ts')
  const finns = new Set(las(path.join(osm, 'index.json')).rutor)
  const rutor = new Map()
  const platser = (r) => rutor.get(r) ?? rutor.set(r, medEgnaStugor(r, finns.has(r) ? las(path.join(osm, 'rutor', `${r}.json`)).platser : [])).get(r)

  const klara = las(path.join(mapp, 'slingor.json')).flatMap((s) => {
    const nycklar = new Set(s.linjer.flatMap((l) => l.flatMap(([x, y]) => [-1, 1].flatMap((dx) => [-1, 1].map((dy) => rutnyckel([x + dx * 0.02, y + dy * 0.01]))))))
    const fil = { leder: [[s.namn, '']], linjer: [[[0], s.linjer.map(packaLinje)]], platser: platserIntill(s.linjer, [...nycklar].flatMap(platser)) }
    const vag = ledvag([{ ruta: LOKAL + s.namn, fil }], s.namn)
    return vag ? [{ s, fil, vag }] : []
  })
  const valda = valjSlingor(klara.map(({ s, vag }) => ({ id: s.id, far: s.far, km: vag.varv ?? vag.langd, kort: s.kort })))
  const upptagna = new Set(las(path.join(osm, 'leder.json')).leder.map((l) => hojdfil(l.namn)))
  const kalla = { kalla: '© OpenStreetMap-bidragsgivarna', licens: 'ODbL 1.0, https://www.openstreetmap.org/copyright' }
  // Leder från scripts/osm/naturvard.py har Naturvårdsverket som källa i sin egen fil.
  const nv = { kalla: 'Naturvårdsverket', licens: 'CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/deed.sv' }
  const leder = []
  const filer = []
  for (const { s, fil, vag } of klara) {
    if (!valda.has(s.id)) continue
    const filnamn = hojdfil(s.namn)
    if (upptagna.has(filnamn)) {
      console.log('Samma filnamn, hoppas över:', s.namn)
      continue
    }
    upptagna.add(filnamn)
    const alla = s.linjer.flat()
    const ram = [Math.min(...alla.map((p) => p[0])), Math.min(...alla.map((p) => p[1])), Math.max(...alla.map((p) => p[0])), Math.max(...alla.map((p) => p[1]))]
    leder.push({ namn: s.namn, land: ['SE'], ram: ram.map((x) => Math.round(x * 1000) / 1000), rutor: [`${LOKAL}${filnamn.replace(/\.json$/, '')}`], andar: andarFor(vag, s.orter, s.plats), vid: s.vid, lan: s.lan, ...(s.kust && { kust: true }) })
    filer.push([filnamn, { ...(s.nv ? nv : kalla), ...fil }])
  }
  if (leder.length < 300) throw new Error(`För lite data: ${leder.length} leder. Inget skrevs.`)
  const ut = path.join(osm, 'slingor')
  fs.rmSync(ut, { recursive: true, force: true })
  fs.mkdirSync(ut)
  for (const [namn, fil] of filer) fs.writeFileSync(path.join(ut, namn), JSON.stringify(fil))
  fs.writeFileSync(path.join(osm, 'slingor.json'), JSON.stringify({ ...kalla, kalla: `${kalla.kalla} och Naturvårdsverket`, leder: leder.toSorted((a, b) => a.namn.localeCompare(b.namn, 'sv')) }))
  console.log(`${klara.length} går att planera, ${leder.length} valda.`)
} finally {
  await vite.close()
}
