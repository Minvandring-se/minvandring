// Gör om Astras bilder till Matkatalogens rutor till WebP i public/katalog/.
//
//   npm run katalogbilder                      läser "Claude outputs/bilder-saknas/katalog"
//   npm run katalogbilder -- <mapp>            läser en annan mapp
//   npm run katalogbilder -- --kort [mapp]     kortbilderna för butiksvaror och livsmedel, se kortbilder nedan
//
// Mappen har undermapparna Påsar, Märkesvaror och Livsmedel med en SVG per ruta, där filnamnet är rutans namn på
// svenska. Bilderna är 5:2 med en enfärgad bakgrund. Rutan är 5:3 i mobil och 5:2 på dator, så bakgrunden förlängs
// uppåt och nedåt med samma färg till 5:3. Då klipps inget motiv i mobil, och på dator syns bilden som den ritades.
// Ut kommer <namn>-480.webp (480 × 288) och <namn>-960.webp (960 × 576). Se Claude outputs/bilder-saknas/lista.md.
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const rot = path.resolve(import.meta.dirname, '..')
const kalla = path.resolve(rot, process.argv[2] ?? path.join('Claude outputs', 'bilder-saknas', 'katalog'))
const mal = path.join(rot, 'public', 'katalog')

/** Mapp och filnamn hos Astra, och namnet i koden (katalogbild i src/moduler/mat/logik/matkatalog.ts). */
const BILDER = {
  Påsar: { Frukost: 'maltid-frukost', 'Lunch och middag': 'maltid-lunch-middag', Mellanmål: 'maltid-mellanmal', Efterrätt: 'maltid-dessert' },
  Märkesvaror: {
    Bröd: 'varor-brod',
    Frukost: 'varor-frukost',
    'Ost och mejeri': 'varor-ost-mejeri',
    'Korv och chark': 'varor-korv-chark',
    Snabbmat: 'varor-snabbmat',
    'Tuber och smaksättning': 'varor-tuber-smaksattning',
    Mellanmål: 'varor-mellanmal',
    Dryck: 'varor-drycker',
  },
  Livsmedel: {
    'Kött och fågel': 'livsmedel-kott',
    'Fisk och skaldjur': 'livsmedel-fisk',
    'Mejeri och ägg': 'livsmedel-mejeri',
    'Gryn, pasta och bröd': 'livsmedel-spannmal',
    'Grönsaker och potatis': 'livsmedel-gronsaker',
    'Frukt och bär': 'livsmedel-frukt',
    'Baljväxter, nötter och frön': 'livsmedel-baljvaxter',
    'Fett och smaksättning': 'livsmedel-smak',
    'Sött och snacks': 'livsmedel-sott',
    Dryck: 'livsmedel-dryck',
    'Färdiga rätter': 'livsmedel-ratter',
  },
}

const BREDDER = [480, 960]
const MAX_BYTE = 60 * 1024

/** Bilden som 5:3, med bakgrunden förlängd uppåt och nedåt. Bakgrunden är färgen i övre vänstra hörnet. */
async function femTre(fil, bredd) {
  const bild = await sharp(fil, { density: 300 }).resize({ width: bredd }).png().toBuffer()
  const { height } = await sharp(bild).metadata()
  const { data } = await sharp(bild).extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true })
  const hojd = Math.round((bredd * 3) / 5)
  const over = Math.floor((hojd - height) / 2)
  return sharp(bild).extend({ top: over, bottom: hojd - height - over, background: { r: data[0], g: data[1], b: data[2] } })
}

async function webp(fil, bredd, till) {
  for (let kvalitet = 82; kvalitet >= 40; kvalitet -= 6) {
    const data = await (await femTre(fil, bredd)).webp({ quality: kvalitet, effort: 6 }).toBuffer()
    if (data.length <= MAX_BYTE || kvalitet - 6 < 40) {
      fs.writeFileSync(till, data)
      return { kvalitet, kb: Math.round(data.length / 1024) }
    }
  }
}

/** Underkategorierna i förrådet och utrustningskatalogen, ur nycklarna i src/moduler/utrustning/logik/forrad.ts. */
function underkategorier() {
  const kod = fs.readFileSync(path.join(rot, 'src', 'moduler', 'utrustning', 'logik', 'forrad.ts'), 'utf8')
  return new Set([...kod.matchAll(/nyckel:\s*'([a-z0-9_]+)'/g)].map((m) => m[1]))
}

/** Andel av rutans höjd som motivets största sida fyller, så att alla motiv blir ungefär lika stora. */
const MOTIV_BRED = 0.72
const MOTIV_RUTA = 0.8

/**
 * Motivet beskuret till det som syns och lagt mitt i en genomskinlig ruta (bredd × höjd). Den största sidan blir
 * andel × höjden, så att ett brett och ett högt motiv får samma marginal till rutans kant.
 */
async function iRuta(motiv, bredd, hojd, andel) {
  const sida = Math.round(hojd * andel)
  const skalad = await sharp(motiv).resize({ width: sida, height: sida, fit: 'inside' }).png().toBuffer()
  const { width, height } = await sharp(skalad).metadata()
  const vanster = Math.floor((bredd - width) / 2)
  const over = Math.floor((hojd - height) / 2)
  return sharp({ create: { width: bredd, height: hojd, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: skalad, left: vanster, top: over }])
    .webp({ quality: 82, alphaQuality: 90, effort: 6 })
    .toBuffer()
}

/**
 * Kortbilderna (npm run katalogbilder -- --kort [mapp]): Astras kategoribilder i "Claude outputs/kategoribilder",
 * 1024 × 1024 och genomskinliga. Filnamnet är vara-<kategori> (butiksvaror), en huvudgrupp för livsmedel (frukt) eller
 * en underkategori i förrådet (talt), och frystorkat och recept för påsar och recept utan egen bild. Varje bild beskärs till motivet och läggs med samma marginal i en genomskinlig
 * ruta: 5:2 för kortet och detaljvyn (<namn>-480.webp och -960.webp) och för utrustningen också en kvadrat för kortet
 * (<namn>-160.webp). Allt hamnar i public/katalog/kort/, och src/lib/kortbilder.ts får listan över dem som finns.
 */
async function kortbilder(mapp) {
  const fran = path.resolve(rot, mapp ?? path.join('Claude outputs', 'kategoribilder'))
  const ut = path.join(mal, 'kort')
  fs.rmSync(ut, { recursive: true, force: true })
  fs.mkdirSync(ut, { recursive: true })
  const mat = new Map(
    [...Object.values(BILDER['Märkesvaror']), ...Object.values(BILDER.Livsmedel)].map((namn) => {
      const [del, ...rest] = namn.split('-')
      const nyckel = rest.join('-')
      return [del === 'varor' ? `vara-${nyckel.replaceAll('-', '_')}` : nyckel, namn]
    }),
  )
  // Platshållare för påsar utan egen bild och för MinVandrings recept utan illustration.
  mat.set('frystorkat', 'mat-frystorkat')
  mat.set('recept', 'mat-recept')
  const under = underkategorier()
  const finns = []
  const oanvanda = []
  for (const fil of fs.readdirSync(fran).filter((f) => f.endsWith('.png')).sort()) {
    const kalla = fil.slice(0, -4)
    const namn = mat.get(kalla) ?? (under.has(kalla) ? `utrustning-${kalla}` : null)
    if (!namn) {
      oanvanda.push(fil)
      continue
    }
    const motiv = await sharp(path.join(fran, fil)).trim({ threshold: 10 }).png().toBuffer()
    for (const bredd of BREDDER) {
      const data = await iRuta(motiv, bredd, Math.round((bredd * 2) / 5), MOTIV_BRED)
      fs.writeFileSync(path.join(ut, `${namn}-${bredd}.webp`), data)
    }
    if (namn.startsWith('utrustning-')) fs.writeFileSync(path.join(ut, `${namn}-160.webp`), await iRuta(motiv, 160, 160, MOTIV_RUTA))
    finns.push(namn)
  }
  const lista = finns.map((n) => `  '${n}',`).join('\n')
  fs.writeFileSync(
    path.join(rot, 'src', 'lib', 'kortbilder.ts'),
    `// Skapad med "npm run katalogbilder -- --kort" från Claude outputs/kategoribilder/. Ändra inte filen för hand.\n// Astras kategoribilder som finns i public/katalog/kort/: butiksvaror (varor-), livsmedel (livsmedel-) och utrustning\n// (utrustning-<underkategori>). Saknas en används rutans bild eller kategorins ikon.\n\nexport const KORTBILDER: ReadonlySet<string> = new Set<string>([${finns.length ? `\n${lista}\n` : ''}])\n`,
  )
  console.log(`${finns.length} kortbilder i public/katalog/kort/. src/lib/kortbilder.ts är uppdaterad.`)
  if (oanvanda.length) console.log(`Används inte (ingen kategori med det namnet): ${oanvanda.join(', ')}`)
}

if (process.argv[2] === '--kort') {
  await kortbilder(process.argv[3])
  process.exit(0)
}
fs.mkdirSync(mal, { recursive: true })
let antal = 0
for (const [mapp, filer] of Object.entries(BILDER)) {
  for (const [namn, ut] of Object.entries(filer)) {
    const fil = path.join(kalla, mapp, `${namn}.svg`)
    if (!fs.existsSync(fil)) throw new Error(`${mapp}/${namn}.svg saknas.`)
    for (const bredd of BREDDER) {
      const r = await webp(fil, bredd, path.join(mal, `${ut}-${bredd}.webp`))
      console.log(`${ut}-${bredd}.webp  ${r.kb} kB  (kvalitet ${r.kvalitet})`)
    }
    antal++
  }
}
const okanda = Object.entries(BILDER).flatMap(([mapp, filer]) =>
  fs
    .readdirSync(path.join(kalla, mapp))
    .filter((f) => f.endsWith('.svg') && !(f.slice(0, -4) in filer))
    .map((f) => `${mapp}/${f}`),
)
console.log(`\n${antal} rutor har bild.`)
if (okanda.length) console.log(`Bilder som inte används: ${okanda.join(', ')}`)
