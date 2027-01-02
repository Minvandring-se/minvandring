// Klickar runt i Visa i 3D i en riktig webbläsare: npm run prov3d. Körs också på GitHub vid varje ändring.
// Skärmbilder hamnar i node_modules/.prov3d/bilder när något faller, och alltid med --bilder.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const rot = path.resolve(import.meta.dirname, '../..')
const [bygget, publikt] = [path.join(rot, 'node_modules/.prov3d'), path.join(rot, 'public')]
const bilder = path.join(bygget, 'bilder')
const TYPER = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', svg: 'image/svg+xml' }
const GRA_RUTA = '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#808080"/></svg>'
const MOBIL = [390, 844]
const DATOR = [1280, 800]

// Molnets egen webbläsare när den finns, annars datorns Chrome.
const egen = '/opt/pw-browsers/chromium'
const webblasare = await chromium.launch({
  ...(fs.existsSync(egen) ? { executablePath: egen } : { channel: 'chrome' }),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})

async function oppna([bredd, hojd], fraga, { trasig, utan3d, direkt = true } = {}) {
  const mobil = bredd < 700
  const kontext = await webblasare.newContext({ viewport: { width: bredd, height: hojd }, screen: { width: bredd, height: hojd }, isMobile: mobil, hasTouch: mobil, serviceWorkers: 'block' })
  const sida = await kontext.newPage()
  sida.setDefaultTimeout(process.argv.includes('--kort') ? 7000 : 20_000)
  if (utan3d) await sida.addInitScript(() => { delete window.WebGL2RenderingContext })
  const fel = []
  const filer = []
  sida.on('pageerror', (e) => fel.push(e.stack ?? e.message))
  // Filer som saknas räknas nedan, med namn.
  sida.on('console', (m) => m.type() === 'error' && !/Failed to load/.test(m.text()) && fel.push(m.text().slice(0, 300)))
  await kontext.route('**/*', (r) => {
    // Den detaljerade kartan kommer från en karttjänst. Här är varje ruta grå.
    if (new URL(r.request().url()).hostname !== 'localhost') return r.fulfill({ body: GRA_RUTA, contentType: 'image/svg+xml' })
    const fil = decodeURIComponent(new URL(r.request().url()).pathname).slice(1) || 'prov/3d/index.html'
    if (fil.startsWith('3d/')) filer.push(fil)
    if (trasig?.(fil)) return r.fulfill({ status: 500, body: '' })
    const finns = [path.join(bygget, fil), path.join(publikt, fil)].find((f) => fs.existsSync(f))
    // Höjderna för ritade dagar hämtas från en annan tjänst, och kartan ska klara sig utan dem.
    if (!finns && !fil.startsWith('hojdrutor/')) fel.push(`saknas: ${fil}`)
    return finns ? r.fulfill({ body: fs.readFileSync(finns), contentType: TYPER[fil.split('.').pop()] ?? 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' })
  })
  await sida.goto(`http://localhost/?${new URLSearchParams(fraga)}`)
  const karta = sida.locator('dialog')
  if (direkt) await sida.getByRole('button', { name: 'Visa i 3D' }).first().click()
  // Datorn i GitHub ritar kartan utan grafikkort, så den får ta tid på sig.
  const klar = () => karta.getByRole('group', { name: 'Välj dag' }).waitFor({ timeout: 45_000 })
  const knapp = (namn, exakt = false) => karta.getByRole('button', { name: namn, exact: exakt })
  return {
    sida, karta, fel, filer, klar, knapp, kontext,
    async sok(text, stuga) {
      await knapp('Sök').click()
      await sida.getByRole('searchbox').fill(text)
      // En topp kan heta samma sak som stugan.
      await knapp(new RegExp(`^${stuga}.*(leden|turen)$`)).last().click()
      await knapp(`Stäng ${stuga}`).waitFor()
    },
    tryck: (x, y) => (mobil ? sida.touchscreen.tap(x, y) : sida.mouse.click(x, y)),
    /** Andelen av kartan som inte har samma färg som grannen. En tom karta ger noll. */
    async detaljer() {
      const bild = (await sida.screenshot({ clip: { x: 0, y: 80, width: bredd - 80, height: 220 } })).toString('base64')
      return sida.evaluate(async (data) => {
        const b = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
        const d = new OffscreenCanvas(b.width, b.height).getContext('2d')
        d.drawImage(b, 0, 0)
        const p = d.getImageData(0, 0, b.width, b.height).data
        let olika = 0
        for (let i = 4; i < p.length; i += 4) if (Math.abs(p[i] - p[i - 4]) + Math.abs(p[i + 1] - p[i - 3]) > 6) olika++
        return olika / (p.length / 4)
      }, bild)
    },
  }
}

const vanta = (ms) => new Promise((klar) => setTimeout(klar, ms))

async function leden([storlek, led, stuga]) {
  const s = await oppna(storlek, { led })
  await s.klar()
  await vanta(1800)
  assert.ok((await s.detaljer()) > 0.02, 'kartan är tom')
  await s.knapp('Dag 2', true).click()
  await vanta(1500)
  assert.match(await s.karta.innerText(), /km/)
  assert.ok(s.filer.some((f) => f.startsWith('3d/vatten/')), 'bäckarna hämtas inte')
  // Kartan kan fortfarande flyga när datorn är långsam.
  let toppar = 0
  for (let i = 0; i < 20 && toppar < 2; i++) {
    if (i) await vanta(500)
    toppar = await s.karta.locator('.topp').evaluateAll((alla) => alla.filter((e) => e.style.visibility === 'visible').length)
  }
  assert.ok(toppar >= 2, `bara ${toppar} toppar har namn`)
  await s.sok(stuga.slice(0, 5), stuga)
  await s.knapp(`Stäng ${stuga}`).click()
  await s.knapp('Följ leden').click()
  await vanta(900)
  await s.knapp('Pausa').click()
  await s.knapp('Fortsätt').waitFor()
  assert.match(await s.karta.innerText(), /km från start, .* högt, .* kvar/)
  await s.knapp('Börja om').click()
  await s.knapp('Pausa').waitFor()
  return s
}

const PROV = {
  'Padjelantaleden i mobilen': () => leden([MOBIL, 'Padjelantaleden', 'Kisuris']),
  'Jämtlandstriangeln på datorn': () => leden([DATOR, 'Jämtlandstriangeln', 'Sylarna']),
  async 'Följ leden stannar vid natten, och man zoomar och vrider utan att den pausar'() {
    const s = await oppna(DATOR, { led: 'Jämtlandstriangeln' })
    await s.klar()
    await s.knapp('Dag 1', true).click()
    await s.knapp('Följ leden').click()
    await s.sida.mouse.move(900, 400)
    for (let i = 0; i < 5; i++) await s.sida.mouse.wheel(0, -60)
    await s.sida.mouse.down()
    await s.sida.mouse.move(700, 380, { steps: 4 })
    await s.sida.mouse.up()
    await vanta(600)
    await s.knapp('Pausa').waitFor()
    if (process.argv.includes('--bilder')) await s.sida.screenshot({ path: path.join(bilder, 'folj-inzoomad.png') })
    // Ett tryck pausar, och med kurvan går man nästan fram till natten.
    await s.sida.mouse.click(900, 400)
    await s.knapp('Fortsätt').waitFor()
    await s.karta.getByRole('slider').focus()
    await s.sida.keyboard.press('End')
    await s.knapp('Fortsätt').click()
    await s.karta.locator('.karta3d-skylt.natt').filter({ hasText: 'Natt 1 i stuga', visible: true }).waitFor()
    await vanta(700)
    return s
  },
  async '2D i helskärm är den vanliga kartan med samma dagar, Följ leden och Sök, och går att byta till 3D och tillbaka'() {
    const s = await oppna(MOBIL, { led: 'Jämtlandstriangeln' }, { direkt: false })
    const adress = (vill) => s.sida.waitForFunction((v) => document.querySelector('[data-adress]').dataset.adress === v, vill)
    await s.sida.getByRole('button', { name: 'Visa i 2D' }).first().click()
    await s.klar()
    await s.karta.locator('.leaflet-tile-loaded').first().waitFor()
    assert.equal(s.filer.filter((f) => !f.startsWith('3d/namn/')).length, 0, 'kartan i 2D hämtar landskapet till 3D')
    // Rutorna möts utan vita linjer.
    const blandning = await s.karta.locator('img.leaflet-tile').first().evaluate((e) => getComputedStyle(e).mixBlendMode)
    assert.equal(blandning, 'normal')
    await s.knapp('Dag 2', true).click()
    await adress('?vy=2d&dag=2')
    assert.equal(await s.knapp('Vrid kartan').count(), 0)
    await s.knapp('Följ leden').click()
    await vanta(1500)
    await s.knapp('Zooma in').click()
    await vanta(600)
    await s.knapp('Pausa').click()
    await s.knapp('Byt till 3D').click()
    await adress('?vy=3d&dag=2')
    await s.knapp('Vrid kartan').waitFor({ timeout: 45_000 })
    await s.knapp('Byt till 2D').click()
    await s.klar()
    await s.sok('Hel', 'Helags')
    await s.knapp('Stäng Helags').click()
    await s.knapp('Visa terrängkartan').click()
    await s.knapp('Visa den detaljerade kartan').waitFor()
    await s.knapp('Stäng 2D').click()
    await s.karta.waitFor({ state: 'detached' })
    await adress('?dag=2')
    return s
  },
  async '2D i helskärm visar förslagen på väg till en stuga och natten när man följer leden'() {
    const s = await oppna(DATOR, { led: 'Jämtlandstriangeln', adress: '?vy=2d' }, { direkt: false })
    await s.klar()
    await s.sok('Hel', 'Helags')
    await s.karta.locator('.karta2d-nummer').first().waitFor()
    await s.knapp('Stäng Helags').click()
    assert.equal(await s.karta.locator('.karta2d-nummer').count(), 0)
    await s.karta.locator('.etappmarke:not(.start)').first().click()
    await s.knapp(/^Följ dag/).first().click()
    await s.karta.locator('.karta2d-skylt.natt').waitFor({ timeout: 45_000 })
    assert.match(await s.karta.locator('.karta2d-skylt.natt').innerText(), /Natt \d/)
    return s
  },
  async 'i 2D ligger zoomen kvar när man pausar, startar igen och byter dag och tillbaka'() {
    const s = await oppna(MOBIL, { led: 'Padjelantaleden', adress: '?vy=2d' }, { direkt: false })
    await s.klar()
    // Hur långt det är mellan två siffror på kartan säger hur inzoomad den är.
    const skala = () => s.sida.evaluate(() => {
      const [a, b] = [...document.querySelectorAll('dialog .etappmarke')].map((e) => e.getBoundingClientRect())
      return Math.hypot(a.x - b.x, a.y - b.y)
    })
    const samma = async (forut, nar) => assert.ok(Math.abs((await skala()) / forut - 1) < 0.1, `kartan zoomade ${nar}: ${Math.round(forut)} till ${Math.round(await skala())}`)
    await s.knapp('Dag 2', true).click()
    await vanta(1600)
    const dagen = await skala()
    // Två snabba tryck räknas båda.
    await s.knapp('Zooma in').click()
    await s.knapp('Zooma in').click()
    await vanta(1200)
    const inne = await skala()
    assert.ok(inne > dagen * 2, 'två tryck på plus zoomade bara en gång')
    await s.knapp('Följ leden').click()
    await vanta(1600)
    await samma(inne, 'när man började')
    await s.knapp('Pausa').click()
    await s.knapp('Fortsätt').click()
    await vanta(1200)
    await samma(inne, 'efter pausen')
    await s.tryck(170, 230)
    await s.knapp('Fortsätt').waitFor()
    // Två snabba tryck zoomar in, som på andra kartor.
    await vanta(500)
    await s.tryck(170, 230)
    await s.knapp('Pausa').waitFor()
    await vanta(1200)
    await samma(inne, 'när man tryckte på kartan efter pausen')
    await s.knapp('Dag 3', true).click()
    await s.knapp('Dag 2', true).click()
    await vanta(1600)
    await samma(dagen, 'fel när man bytte dag')
    return s
  },
  async 'en led går att se på kartan utan att man har någon tur'() {
    const s = await oppna(MOBIL, { karta: 'Jämtlandstriangeln' }, { direkt: false })
    const oppen = s.sida.getByRole('button', { name: 'Öppna leden' })
    await oppen.click()
    await s.klar()
    await s.karta.getByText('Från Storulvån och tillbaka').waitFor()
    await s.knapp('Planera turen').waitFor()
    // Hela leden syns ovanför panelen, också när höjdkurvan har kommit.
    await s.karta.getByText(/över havet/).waitFor()
    await vanta(1600)
    const [nederst, panelen] = await s.sida.evaluate(() => [Math.max(...[...document.querySelectorAll('dialog .etappmarke')].map((e) => e.getBoundingClientRect().bottom)), document.querySelector('dialog section[aria-label="Hela leden"]').getBoundingClientRect().top])
    assert.ok(nederst < panelen + 4, `leden hamnar bakom panelen: ${nederst} och ${panelen}`)
    await s.knapp('Stäng 2D').click()
    await s.karta.waitFor({ state: 'detached' })
    await oppen.waitFor()
    return s
  },
  async 'en runda utan namngivna ställen och en led med flera vägar går att öppna'() {
    const s = await oppna([320, 568], { karta: 'Änglaleden' }, { direkt: false })
    await s.sida.getByRole('button', { name: 'Öppna leden' }).click()
    await s.knapp('Följ leden').click()
    await s.knapp('Pausa').waitFor()
    await s.karta.getByText('Hela leden').waitFor()
    await s.sida.goto('http://localhost/?karta=S%C3%B6rmlandsleden')
    await s.sida.getByRole('button', { name: 'Öppna leden' }).click()
    await s.karta.getByText(/har flera vägar/).waitFor()
    await s.knapp('Öppna Ny tur').waitFor()
    return s
  },
  async '2D i helskärm finns också där det inte finns någon karta i 3D'() {
    const s = await oppna(MOBIL, { rita: '[[13.1,57.7],[13.15,57.73],[13.2,57.74]]', adress: '?vy=2d' }, { direkt: false })
    await s.klar()
    await s.karta.locator('.leaflet-tile-loaded').first().waitFor()
    assert.equal(await s.knapp('Byt till 3D').count(), 0)
    await s.knapp('Följ leden').click()
    await s.knapp('Pausa').waitFor()
    return s
  },
  async 'satellitbilden blir skarpare när man zoomar in, och bara då'() {
    const s = await oppna(MOBIL, { led: 'Padjelantaleden' })
    const skarpa = () => s.filer.filter((f) => f.startsWith('3d/skarp/')).length
    await s.klar()
    await s.knapp('Dag 3', true).click()
    await vanta(2500)
    await s.knapp('Hela turen', true).click()
    await vanta(2500)
    await s.knapp(/satellit/i).click()
    await vanta(1000)
    assert.equal(skarpa(), 0, 'den skarpa bilden hämtas innan den syns')
    await s.knapp('Dag 3', true).click()
    for (let i = 0; i < 40 && skarpa() < 4; i++) await vanta(250)
    assert.ok(skarpa() >= 4 && skarpa() <= 18, `${skarpa()} skarpa bilder hämtades`)
    return s
  },
  async 'parkeringen, hållplatsen och vägarna syns där turen börjar'() {
    const s = await oppna(MOBIL, { led: 'Dag Hammarskjöldsleden' })
    await s.klar()
    await s.knapp('Dag 1', true).click()
    for (const ikon of ['parkering', 'tag']) await s.karta.locator(`.ankomst.${ikon}`).filter({ visible: true }).first().waitFor()
    return s
  },
  'Abisko till Nikkaluokta i mobilen': () => leden([MOBIL, 'Dag Hammarskjöldsleden', 'Alesjaure']),
  async 'dagen är densamma i 3D och på kartan, och krysset, Esc och bakåt går dit man var'() {
    const s = await oppna(MOBIL, { led: 'Jämtlandstriangeln' }, { direkt: false })
    const adress = (vill) => s.sida.waitForFunction((v) => document.querySelector('[data-adress]').dataset.adress === v, vill)
    const valt = async (vill) => {
      await s.karta.waitFor({ state: 'detached' })
      await adress(vill)
      await s.sida.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Visa i 3D' || document.activeElement?.textContent === 'Visa i 3D')
    }
    const i3d = s.sida.getByRole('button', { name: 'Visa i 3D' }).first()
    await s.sida.getByRole('button', { name: /^4/ }).last().click()
    await i3d.click()
    await s.klar()
    await s.knapp('Dag 2', true).click()
    await adress('?dag=2&vy=3d')
    await s.knapp('Stäng 3D').click()
    await valt('?dag=2')
    await i3d.click()
    await s.klar()
    await s.sida.keyboard.press('Escape')
    await valt('?dag=2')
    await i3d.click()
    await s.klar()
    await s.knapp('Dag 3', true).click()
    await s.sida.locator('[data-bakat]').evaluate((e) => e.click())
    await valt('?dag=3')
    await i3d.click()
    await s.klar()
    await s.knapp('Hela turen').click()
    await adress('?vy=3d')
    await s.knapp('Stäng 3D').click()
    await valt('')
    return s
  },
  async 'utan WebGL är dagen kvar'() {
    const s = await oppna(MOBIL, { led: 'Jämtlandstriangeln', adress: '?dag=3' }, { utan3d: true })
    await s.knapp('Till kartan').click()
    await s.karta.waitFor({ state: 'detached' })
    assert.equal(await s.sida.locator('[data-adress]').getAttribute('data-adress'), '?dag=3')
    return s
  },
  async 'Enter visar träffen, och kurvan och broarna visar platsen på kartan'() {
    const s = await oppna(DATOR, { led: 'Padjelantaleden', avresa: '2027-01-10' })
    await s.klar()
    await s.knapp('Sök').click()
    await s.sida.keyboard.type('stadd')
    await s.sida.keyboard.press('ArrowDown')
    await s.sida.keyboard.press('Enter')
    await s.knapp(/^Stäng St/).waitFor()
    await s.sida.keyboard.press('Escape')
    await s.sok('Njun', 'Njunjes')
    await s.karta.getByText(/Stugan är stängd när ni sover här/).waitFor()
    await s.knapp('Stäng Njunjes').click()
    await s.knapp('Dag 2', true).click()
    await s.karta.getByText(/^Dag 2 av/).waitFor()
    await s.karta.getByRole('slider').focus()
    await s.sida.keyboard.press('ArrowRight')
    await s.karta.getByText(/km från start, .* högt/).waitFor()
    await s.karta.locator('.karta3d-prick:not([hidden])').waitFor()
    await s.karta.getByRole('list', { name: 'Det kartan visar längs dagen' }).getByRole('button').first().click()
    await s.knapp(/km från start$/).first().click()
    await vanta(1200)
    return s
  },
  async 'en runda frågar om start eller mål'() {
    const s = await oppna(MOBIL, { led: 'Jämtlandstriangeln' }, { direkt: false })
    const siffran = s.sida.getByRole('button', { name: /börjar och slutar här/ })
    await vanta(2600)
    await siffran.click()
    await s.sida.getByRole('button', { name: 'Start · dag 1' }).waitFor()
    await s.sida.keyboard.press('Escape')
    await s.sida.getByRole('button', { name: 'Start · dag 1' }).waitFor({ state: 'detached' })
    await s.sida.keyboard.press('Enter')
    if (process.argv.includes('--bilder')) await s.sida.screenshot({ path: path.join(bilder, 'runda.png') })
    await s.sida.getByRole('button', { name: 'Mål · dag 4' }).click()
    await s.sida.locator('[data-adress="?dag=4"]').waitFor({ state: 'attached' })
    return s
  },
  async 'en led i 3D innan turen finns'() {
    const s = await oppna(MOBIL, { valj: 'Jämtlandstriangeln' }, { direkt: false })
    await s.sida.getByRole('button', { name: 'Se leden i 3D' }).click()
    await s.klar()
    await s.knapp('Dag 2', true).click()
    await vanta(1500)
    await s.sok('Blåh', 'Blåhammaren')
    await s.knapp(/^Följ dag/).waitFor()
    await s.knapp('Stäng Blåhammaren').click()
    return s
  },
  async 'lägga in en stuga utanför turen'() {
    const s = await oppna(DATOR, { led: 'Padjelantaleden' })
    await s.klar()
    await s.sok('pieske', 'Pieskehaure')
    await s.karta.getByText('Så kan ni gå hit').waitFor()
    await s.knapp(/Från .+ till /).first().click()
    await s.knapp('Lägg in i turen').click()
    await s.knapp('Ångra').waitFor()
    return s
  },
  async 'Ritsem nås med båt, och ett tryck på tom karta stänger'() {
    const s = await oppna(MOBIL, { led: 'Padjelantaleden' })
    await s.klar()
    await s.sok('rits', 'Ritsem')
    await s.karta.getByText('Hit åker man båt').waitFor()
    await vanta(1600)
    await s.tryck(120, 110)
    await s.knapp('Stäng Ritsem').waitFor({ state: 'detached' })
    return s
  },
  async 'Kungsleden från Vakkotavare till Kvikkjokk i mobilen, och sökning på en topp'() {
    const s = await oppna(MOBIL, { led: 'Kungsleden', fran: 'Vakkotavare', till: 'Kvikkjokk', dagar: '5' })
    await s.klar()
    await vanta(1500)
    assert.ok((await s.detaljer()) > 0.02, 'kartan är tom')
    await s.knapp('Sök').click()
    await s.sida.getByRole('searchbox').fill('skierf')
    await s.knapp(/Topp/).first().click()
    await s.karta.locator('.karta3d-skylt.sokt').waitFor()
    return s
  },
  async 'Kvikkjokk till Ammarnäs i mobilen'() {
    const s = await oppna(MOBIL, { led: 'Kungsleden', fran: 'Kvikkjokk', till: 'Ammarnäs', dagar: '8' })
    await s.klar()
    await vanta(1500)
    assert.ok((await s.detaljer()) > 0.02, 'kartan är tom')
    await s.sok('pielj', 'Pieljekaisestugan')
    await s.karta.getByText(/fyra bäddar/).waitFor()
    return s
  },
  async 'Södra Kungsleden från Grövelsjön till Helags på datorn'() {
    const s = await oppna(DATOR, { led: 'Södra Kungsleden', fran: 'Grövelsjön', till: 'Helags', dagar: '6' })
    await s.klar()
    await vanta(1500)
    assert.ok((await s.detaljer()) > 0.02, 'kartan är tom')
    await s.sok('rogenst', 'Rogenstugan')
    await s.karta.getByText(/18 bäddar/).waitFor()
    return s
  },
  async 'Södra Kungsleden från Sälen till Grövelsjön i mobilen'() {
    const s = await oppna(MOBIL, { led: 'Södra Kungsleden', fran: 'Sälen', till: 'Grövelsjön', dagar: '11' })
    await s.klar()
    await vanta(1500)
    assert.ok((await s.detaljer()) > 0.02, 'kartan är tom')
    await s.sok('bergåd', 'Bergådalsstugan')
    await s.karta.getByText(/5 bäddar/).waitFor()
    return s
  },
  async 'ritade dagar i Oviksfjällen och Muddus'() {
    const muddus = '[[20.11378,66.77066],[20.14633,66.7634],[20.18501,66.75503],[20.19535,66.74984],[20.2337,66.75311]]'
    for (const rita of ['[[13.5629,63.1638],[13.66,63.14],[13.7644,63.1306]]', muddus]) {
      const s = await oppna(MOBIL, { rita })
      await s.klar()
      await vanta(1500)
      assert.ok((await s.detaljer()) > 0.02, 'kartan är tom')
      if (rita === muddus) return s
      await s.sida.context().close()
    }
  },
  async 'Lapplandsleden på datorn'() {
    const s = await oppna(DATOR, { led: 'Lapplandsleden', dagar: '9' })
    await s.klar()
    await vanta(1500)
    assert.ok((await s.detaljer()) > 0.02, 'kartan är tom')
    await s.sok('slips', 'Slipsikstugan')
    await s.karta.getByText(/4 till 6 personer/).waitFor()
    return s
  },
  async 'Ammarnäs till Hemavan på datorn'() {
    const s = await oppna(DATOR, { led: 'Kungsleden', fran: 'Ammarnäs', till: 'Hemavan', dagar: '5' })
    await s.klar()
    await vanta(1500)
    assert.ok((await s.detaljer()) > 0.02, 'kartan är tom')
    await s.sok('Syter', 'Syter')
    await s.karta.getByText(/28 bäddar/).waitFor()
    return s
  },
  async 'en egen ritad dag mellan två områden'() {
    const s = await oppna(MOBIL, { rita: '[[17.9,67.62],[17.98,67.66],[18.05,67.69],[18.15,67.7]]' })
    await s.klar()
    await vanta(1500)
    assert.ok((await s.detaljer()) > 0.02, 'kartan är tom')
    return s
  },
  async 'en lång led på snedden, med grövre rutor där det saknas skarpa'() {
    const s = await oppna(DATOR, { rita: '[[17.72,66.95],[17.5,67.3],[17.55,67.58],[18.1,67.8],[18.3,68],[18.78,68.35]]' })
    await s.klar()
    await vanta(1500)
    assert.ok((await s.detaljer()) > 0.02, 'kartan är tom')
    assert.ok(s.filer.some((f) => f.startsWith('3d/1/') && f.endsWith('.bin')), 'den långa leden ska använda nivå 1')
    return s
  },
  async 'en karta som inte går att hämta går att försöka igen'() {
    let trasig = true
    const s = await oppna(MOBIL, { led: 'Jämtlandstriangeln' }, { trasig: (fil) => trasig && fil.endsWith('.bin') })
    const igen = s.knapp(/igen/i)
    await igen.waitFor()
    trasig = false
    await igen.click()
    await s.klar()
    return s
  },
}

fs.mkdirSync(bilder, { recursive: true })
let trasiga = 0
// Två åt gången, så att det går fort utan att webbläsaren blir långsam.
// npm run prov3d -- --bara=runda kör bara dem som heter så.
const bara = process.argv.find((a) => a.startsWith('--bara='))?.slice(7)
const ko = Object.entries(PROV).filter(([namn]) => !bara || new RegExp(bara).test(namn))
async function kor() {
  for (let prov = ko.shift(); prov; prov = ko.shift()) {
    const [namn, gor] = prov
    const start = Date.now()
    try {
      const s = await gor()
      if (process.argv.includes('--bilder')) await s.sida.screenshot({ path: path.join(bilder, `${namn}.png`) })
      assert.equal(s.fel.join('; '), '')
      await s.kontext.close()
      console.log(`✓ ${namn} (${((Date.now() - start) / 1000).toFixed(1)} s, ${s.filer.length} kartfiler)`)
    } catch (e) {
      trasiga++
      console.log(`✗ ${namn}\n  ${e instanceof Error ? e.message.split('\n').slice(0, 6).join('\n  ') : e}`)
      const sida = webblasare.contexts().flatMap((k) => k.pages()).at(-1)
      await sida?.screenshot({ path: path.join(bilder, `FEL ${namn}.png`) }).catch(() => {})
    }
  }
}
await Promise.all([kor(), kor()])
await webblasare.close()
process.exit(trasiga ? 1 : 0)
