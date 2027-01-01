// Gör favicon och appikonerna av den ljusa appikonen (minvandring-appikon-ljus.svg). Formerna ändras inte, symbolen skalas
// bara om i den maskerade ikonen. Sharp finns i projektet, men inte png-to-ico:
//   npm install --no-save png-to-ico
//   node design/logo/ikoner.cjs
const fs = require('fs')
const path = require('path')
const sharp = require('sharp')
const pngToIcoModul = require('png-to-ico')
const pngToIco = pngToIcoModul.default ?? pngToIcoModul

const ut = (fil) => path.join(__dirname, '..', '..', 'public', fil)
const ikon = fs.readFileSync(path.join(__dirname, 'minvandring-appikon-ljus.svg'), 'utf8')
const yta = /<rect[^>]*fill="(#[0-9A-F]{6})"/i.exec(ikon)[1]
const png = (storlek) => sharp(Buffer.from(ikon), { density: 200 }).resize(storlek, storlek).png().toBuffer()

;(async () => {
  fs.writeFileSync(ut('favicon.svg'), ikon)
  fs.writeFileSync(ut('favicon.ico'), await pngToIco(await Promise.all([16, 32, 48].map(png))))
  for (const [fil, storlek] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) fs.writeFileSync(ut(fil), await png(storlek))
  // Maskable: allt viktigt inom cirkeln med 40 % radie i mitten, alltså mer luft runt symbolen.
  const inre = await png(410)
  fs.writeFileSync(ut('icon-maskable-512.png'), await sharp({ create: { width: 512, height: 512, channels: 4, background: yta } }).composite([{ input: inre }]).png().toBuffer())
  console.log('Klart')
})()
