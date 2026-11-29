// Gör om Astras bilder till MinVandrings recept till WebP i public/recept/.
//
//   npm run receptbilder                      läser "Claude outputs/receptbilder"
//   npm run receptbilder -- <mapp>            läser en annan mapp
//
// Varje mapp har <mapp>-kort och <mapp>-receptvy, som PNG och SVG eller bara SVG. PNG används när den finns. Den kan också
// ha <mapp>-stor, en hög bild (1024 × 1536, 2:3) till den stora vyn på dator. Den blir <id>-stor-600.webp och
// <id>-stor-1200.webp, och src/moduler/mat/logik/receptbilderstora.ts får listan över recepten som har den. Utan den används den breda.
// Den höga bilden visas hel på receptytan (#F8EFD4, --color-receptyta), så den kodas near-lossless: kanten behåller
// exakt samma färg, och ingen kant syns mellan bilden och ytan. Skriptet varnar om kanten avviker.
// Ut kommer <id>-kort-600.webp, <id>-kort-1200.webp, <id>-vy-900.webp och <id>-vy-1800.webp, där id är receptets
// id i supabase/katalog/recept/recept.csv. Kvaliteten sänks tills en bild är under 60 kB. Se docs/katalog/recept.md.
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const rot = path.resolve(import.meta.dirname, '..')
const kalla = path.resolve(rot, process.argv[2] ?? path.join('Claude outputs', 'receptbilder'))
const mal = path.join(rot, 'public', 'recept')
const MAX_BYTE = 60 * 1024

// Mappar vars namn inte är receptets namn. Övriga kopplas på namnet i recept.csv, gjort till små bokstäver utan å, ä, ö.
const UNDANTAG = {
  'tortillabrod-med-jordnotssmor-och-sylt': 'jordnotstortilla',
  'havregryn-med-svamp-parmesan-och-bacon': 'havregryta',
  'makaroner-med-kikarter-och-gronsaker': 'pastasallad',
}

const STORLEKAR = [
  { fil: 'kort', namn: 'kort', bredder: [600, 1200] },
  { fil: 'receptvy', namn: 'vy', bredder: [900, 1800] },
  // Valfri: den höga bilden till den stora vyn. Near-lossless och större, så gränsen är högre.
  { fil: 'stor', namn: 'stor', bredder: [600, 1200], valfri: true, maxByte: 180 * 1024, exaktKant: true },
]

/** "Bönsallad med majs och lime" blir "bonsallad-med-majs-och-lime". */
function slug(text) {
  return text
    .toLowerCase()
    .replaceAll('å', 'a')
    .replaceAll('ä', 'a')
    .replaceAll('ö', 'o')
    .replaceAll('ü', 'u')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function recept() {
  const [rubrik, ...rader] = fs.readFileSync(path.join(rot, 'supabase', 'katalog', 'recept', 'recept.csv'), 'utf8').trim().split(/\r?\n/)
  const kolumner = rubrik.split(',')
  const id = kolumner.indexOf('id')
  const namn = kolumner.indexOf('namn')
  // id och namn står före första fältet med citattecken, så en enkel delning räcker här.
  return rader.map((r) => r.split(',')).map((f) => ({ id: f[id], namn: f[namn] }))
}

/** Receptytan bakom den höga bilden, samma som --color-receptyta i src/index.css. */
const RECEPTYTA = [0xf8, 0xef, 0xd4]

/** Största avvikelsen från receptytan längs bildens kant, 0 när kanten är exakt samma färg. */
async function kantavvikelse(data) {
  const { data: px, info } = await sharp(data).raw().toBuffer({ resolveWithObject: true })
  const { width: w, height: h, channels: c } = info
  let storst = 0
  const kolla = (x, y) => {
    for (let k = 0; k < 3; k++) storst = Math.max(storst, Math.abs(px[(y * w + x) * c + k] - RECEPTYTA[k]))
  }
  for (let x = 0; x < w; x++) {
    kolla(x, 0)
    kolla(x, h - 1)
  }
  for (let y = 0; y < h; y++) {
    kolla(0, y)
    kolla(w - 1, y)
  }
  return storst
}

/** Den höga bilden, near-lossless så att kanten behåller receptytans färg exakt. */
async function webpExaktKant(fran, bredd, till) {
  const data = await sharp(fran, { density: 300 }).resize({ width: bredd }).webp({ nearLossless: true, quality: 60, effort: 6 }).toBuffer()
  fs.writeFileSync(till, data)
  return { kvalitet: 'near-lossless', kb: Math.round(data.length / 1024), kant: await kantavvikelse(data) }
}

async function webp(fran, bredd, till, maxByte = MAX_BYTE) {
  for (let kvalitet = 82; kvalitet >= 40; kvalitet -= 6) {
    const data = await sharp(fran, { density: 300 }).resize({ width: bredd }).webp({ quality: kvalitet, effort: 6 }).toBuffer()
    if (data.length <= maxByte || kvalitet - 6 < 40) {
      fs.writeFileSync(till, data)
      return { kvalitet, kb: Math.round(data.length / 1024) }
    }
  }
}

const alla = recept()
const efterSlug = new Map(alla.map((r) => [slug(r.namn), r.id]))
const mappar = fs.readdirSync(kalla, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
fs.mkdirSync(mal, { recursive: true })

const kopplade = new Set()
const stora = []
const utanRecept = []
for (const mapp of mappar.sort()) {
  const id = UNDANTAG[mapp] ?? efterSlug.get(mapp)
  if (!id) {
    utanRecept.push(mapp)
    continue
  }
  for (const s of STORLEKAR) {
    const bas = path.join(kalla, mapp, `${mapp}-${s.fil}`)
    const fran = fs.existsSync(`${bas}.png`) ? `${bas}.png` : fs.existsSync(`${bas}.svg`) ? `${bas}.svg` : null
    if (!fran) {
      if (s.valfri) continue
      throw new Error(`${mapp}: ${mapp}-${s.fil}.png eller .svg saknas.`)
    }
    const grans = (s.maxByte ?? MAX_BYTE) / 1024
    for (const bredd of s.bredder) {
      const till = path.join(mal, `${id}-${s.namn}-${bredd}.webp`)
      const ut = s.exaktKant ? await webpExaktKant(fran, bredd, till) : await webp(fran, bredd, till, s.maxByte)
      const kant = ut.kant ? `  KANTEN AVVIKER (${ut.kant}) FRÅN RECEPTYTAN` : ''
      console.log(`${id}-${s.namn}-${bredd}.webp  ${ut.kb} kB  (kvalitet ${ut.kvalitet}, från ${path.extname(fran).slice(1)})${ut.kb > grans ? `  ÖVER ${grans} kB` : ''}${kant}`)
    }
    if (s.namn === 'stor') stora.push(id)
  }
  kopplade.add(id)
}

const lista = stora.sort().map((id) => `  '${id}',`).join('\n')
fs.writeFileSync(
  path.join(rot, 'src', 'lib', 'receptbilderstora.ts'),
  `// Skapad med "npm run receptbilder" från Claude outputs/receptbilder/. Ändra inte filen för hand.\n// Recepten som har en hög bild (<id>-stor-*.webp) till den stora vyn på dator. Övriga använder den breda.\n\nexport const STORA_RECEPTBILDER: ReadonlySet<string> = new Set<string>([${stora.length ? `\n${lista}\n` : ''}])\n`,
)

console.log(`\n${kopplade.size} recept har bild, ${stora.length} med hög bild till den stora vyn.`)
if (utanRecept.length) console.log(`Bilder utan recept: ${utanRecept.join(', ')}`)
const utanBild = alla.filter((r) => !kopplade.has(r.id)).map((r) => r.id)
if (utanBild.length) console.log(`Recept utan bild: ${utanBild.join(', ')}`)
