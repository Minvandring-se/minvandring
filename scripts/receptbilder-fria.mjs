// Gör receptbilderna utan beige botten, så att motivet ligger direkt på sidan i ljust och mörkt läge.
//
//   node scripts/receptbilder-fria.mjs        kör efter npm run receptbilder
//
// Läser public/recept/<id>-vy-1800.webp och skriver <id>-fri-720.webp, beskuren runt motivet. Bara bottnen som hänger
// ihop med bildens kant tas bort, så att ljusa delar inne i motivet är kvar. Kantens halvgenomskinliga pixlar räknas
// om, så att ingen beige rand syns mot mörk bakgrund.
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const mapp = path.join(path.resolve(import.meta.dirname, '..'), 'public', 'recept')
/** Så nära bottnens färg (största skillnaden i en kanal) räknas som botten. */
const BOTTEN = 16

for (const fil of fs.readdirSync(mapp).filter((f) => f.endsWith('-vy-1800.webp')).sort()) {
  const { data, info } = await sharp(path.join(mapp, fil)).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  const bg = [data[0], data[1], data[2]]
  const skillnad = (p) => Math.max(Math.abs(data[p * 3] - bg[0]), Math.abs(data[p * 3 + 1] - bg[1]), Math.abs(data[p * 3 + 2] - bg[2]))

  // Bottnen från kanterna och inåt.
  const ute = new Uint8Array(w * h)
  const ko = []
  const prova = (p) => {
    if (!ute[p] && skillnad(p) < BOTTEN) {
      ute[p] = 1
      ko.push(p)
    }
  }
  for (let x = 0; x < w; x++) [x, (h - 1) * w + x].forEach(prova)
  for (let y = 0; y < h; y++) [y * w, y * w + w - 1].forEach(prova)
  while (ko.length) {
    const p = ko.pop()
    const x = p % w
    if (x > 0) prova(p - 1)
    if (x < w - 1) prova(p + 1)
    if (p >= w) prova(p - w)
    if (p < w * (h - 1)) prova(p + w)
  }

  const ut = Buffer.alloc(w * h * 4)
  let [x0, y0, x1, y1] = [w, h, 0, 0]
  for (let p = 0; p < w * h; p++) {
    if (ute[p]) continue
    const x = p % w
    const y = (p - x) / w
    let kant = false
    for (let dy = -2; dy <= 2 && !kant; dy++) for (let dx = -2; dx <= 2; dx++) if (ute[(y + dy) * w + x + dx]) kant = true
    const a = kant ? Math.min(1, Math.max(0.1, skillnad(p) / 70)) : 1
    for (let k = 0; k < 3; k++) ut[p * 4 + k] = Math.min(255, Math.max(0, Math.round((data[p * 3 + k] - (1 - a) * bg[k]) / a)))
    ut[p * 4 + 3] = Math.round(a * 255)
    if (a > 0.5) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]
  }
  const till = path.join(mapp, fil.replace('-vy-1800', '-fri-720'))
  const bild = await sharp(ut, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 })
    .resize({ width: 720, height: 480, fit: 'inside' })
    .webp({ quality: 80, effort: 6 })
    .toFile(till)
  console.log(`${path.basename(till)}  ${bild.width} × ${bild.height}  ${Math.round(bild.size / 1024)} kB`)
}
