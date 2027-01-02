import type { IkonNamn } from '@/components/ikoner/Ikon'
import { ikonDom } from '@/components/ikoner/ikonDom'
import type { Paket3D } from '@/moduler/turer/hookar/hamta3d'
import { STUGA, TALT } from '@/moduler/turer/komponenter/karta3dModeller'
import { skapaSkarpbild, stangAvSkarpt } from '@/moduler/turer/komponenter/skarpbild3d'
import { HIMMEL, LED, MARK, MODELL, VATTEN } from '@/moduler/turer/komponenter/karta3dSkuggare'
import type { Ankomst3D, Vagklass, Vaglinje } from '@/moduler/turer/logik/anslutning'
import { natter3D, type Passerar3D, type Stalle3D } from '@/moduler/turer/logik/kart3d'
import { mattKm, type Omrade3D } from '@/moduler/turer/logik/rutor3d'
import { HOJNING } from '@/moduler/turer/logik/terrang3d'
import { vattennamn } from '@/moduler/turer/logik/vattendrag3d'
import { avstandKm, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'

// Kartan i Visa i 3D, ritad direkt i WebGL 2 utan bibliotek. Måtten är km, med x mot öster, y uppåt och z mot söder, och
// mitten av området i origo. Den ritas bara om när något har ändrats, så att telefonen vilar när man bara tittar.

/** Kamerans synfält uppifrån och ner, i radianer. */
const SYNFALT = 0.62
const NARMAST_KM = 1.8
/** Så nära måste kameran vara för att det ska stå vid ikonerna vad de är. */
const TEXT_KM = 14
/** Kameran måste vara närmare än så för att visa stugorna som turen inte går förbi. */
const RUNT_KM = 60
/** Förslagen ligger bredvid varandra där de går samma väg, så många bildpunkter isär. */
const ISAR = 6
/** Så långt från stugan ligger rutan om den, och så långt når pratbubblans spets, i bildpunkter. */
const SPETS = 46
const MAX_SPETS = 260
/** Pinnen under en parkering eller hållplats, i bildpunkter. */
const PINNE = 12
const FLYGTID_MS = 1300
/** Så lång tid tar en km av leden när man följer den. */
const MS_PER_KM = 1100
/** Så länge stannar den där man sover. */
const NATT_MS = 2200
/** Så långt ut går det att zooma medan man följer leden, och så lutar kameran från början. */
const FOLJ_LANGST_KM = 40
const FOLJ_LUT = 1.16
/** I 2D ser man kartan rakt uppifrån. Helt noll går inte, för då har kameran ingen riktning. */
const PLATT_LUT = 0.001
/** Leden ligger strax ovanför marken, i km. */
const OVANFOR = 0.025
/** Vattendragen efter storlek: bredden i bildpunkter, och hur långt bort de syns, räknat i kamerans avstånd. */
const VATTENDRAG = { 3: { bredd: 3, racker: 4 }, 2: { bredd: 2.2, racker: 2.2 }, 1: { bredd: 1.5, racker: 1.5 } } as const
/** Kameran måste vara närmare än så för att visa de minsta bäckarna, och namnen på älvar och bäckar. */
const BACK_KM = 50
const VATTENNAMN_KM = 32
/** På långa turer, där kartan är grövre, syns de minsta bäckarna bara så här nära turen. */
const BACK_VID_TUREN_KM = 12
/** På satellitbilden är sjöarna mörka, och då behöver bäckarna vara ljusa. */
const VATTEN_PA_SATELLIT: Trippel = [0.56, 0.8, 0.9]

/** Bilvägarna efter klass, som vattendragen. 4 är båtlinjer. kant är den ljusa kanten, som skiljer vägen från bäckarna. */
const VAGAR: Record<Vagklass, { bredd: number; racker: number; kant: number }> = { 1: { bredd: 2.4, racker: 4, kant: 4.6 }, 2: { bredd: 1.8, racker: 3, kant: 3.6 }, 3: { bredd: 1.3, racker: 1.5, kant: 0 }, 4: { bredd: 1.8, racker: 3, kant: 0 } }
/** De små vägarna syns först så här nära, och bara så här långt från turen. */
const SMAVAG_KM = 35
const SMAVAG_VID_TUREN_KM = 4
/** På satellitbilden är vägarna ljusa. */
const VAG_PA_SATELLIT: Trippel = [0.96, 0.95, 0.9]
const VAGKANT_PA_SATELLIT: Trippel = [0.2, 0.25, 0.28]

type Trippel = [number, number, number]
type Kamera = { x: number; y: number; z: number; vrid: number; lut: number; av: number; dx: number; dy: number }

const FARGER = {
  skog: '--color-karta3d-skog',
  hed: '--color-karta3d-hed',
  berg: '--color-karta3d-berg',
  is: '--color-karta3d-is',
  sjo: '--color-karta3d-sjo',
  kurva: '--color-primary',
  himmel: '--color-karta3d-dis',
  topp: '--color-karta3d-himmel',
  led: '--color-etapp-led',
  ledkant: '--color-etapp-kant',
  vag: '--color-kartvag',
  vagkant: '--color-kartvag-kant',
  forslag0: '--color-forslag-a',
  forslag1: '--color-forslag-b',
  forslag2: '--color-forslag-c',
} as const

interface Skylt {
  el: HTMLElement
  /** topp, sjo, vatten och passerar är bara namn, och forslag är numret på en väg. */
  sort: Stalle3D['sort'] | 'topp' | 'sjo' | 'vatten' | 'passerar' | 'forslag'
  x: number
  y: number
  z: number
  dagar: number[]
  /** Turen går förbi här, annars är det en stuga runt omkring. */
  vidLeden: boolean
  /** Toppens höjd eller sjöns bredd, för vilka namn som får plats först. */
  matt: number
  /** Modellens storlek just nu, i km. */
  storlek: number
  bredd: number
  hojd: number
  viktig: boolean | null
  stalle: Stalle3D | null
  /** Vägen som numret hör till. */
  nr?: number
  /** Ställen på vägen där numret kan stå, de bästa först. */
  platser?: Trippel[]
  /** Slaget av parkering eller hållplats, och om den ligger där turen börjar eller slutar. */
  ankomst?: Ankomst3D['ikon']
  vidAnde?: boolean
  /** Man sover här i något av förslagen. */
  iForslag?: boolean
}

interface Dagsled {
  dag: number
  /** x, y, z och km från dagens början. */
  punkter: [number, number, number, number][]
  langd: number
  vila: boolean
  vao: WebGLVertexArrayObject | null
}

export interface Karta3D {
  /** Flyger till en dag, eller hela turen med null. */
  visa: (dag: number | null) => void
  /** Flyger fram till ett ställe. */
  visaStalle: (stalle: Stalle3D) => void
  /** Flyger till en topp och gör namnet tydligare än de andra. */
  visaTopp: (punkt: Punkt) => void
  /** Släpper stället utan att flytta kartan. */
  slappStalle: () => void
  /** Ritar förslagen på vägar till stället man har valt, var sin färg och ett nummer, och flyger så att alla syns. */
  forslag: (vagar: readonly (readonly (readonly Punkt[])[])[]) => void
  /** Gör en av vägarna tydligare än de andra, och med null är alla lika tydliga. */
  valjForslag: (nr: number | null) => void
  /**
   * Åker längs dagen, och med vidare också dagarna efter. onAndel får hur långt man har kommit på dagen (0 till 1) och om
   * det är pausat, och null när det är slut eller avbrutet. Ett tryck på kartan pausar.
   */
  folj: (dag: number, vidare: boolean) => void
  pausa: () => void
  fortsatt: () => void
  stanna: () => void
  /** Visar en punkt på dagens väg, 0 till 1, och med null ingen. flyg flyttar kartan dit. Medan man åker flyttas man dit i stället. */
  peka: (dag: number, andel: number | null, flyg?: boolean) => void
  zooma: (faktor: number) => void
  norr: () => void
  /** Vrider kartan ett åttondels varv. */
  vrid: () => void
  satellit: (pa: boolean) => void
  /** Kartan rakt uppifrån med norr uppåt (2D), eller i 3D. */
  platt: (pa: boolean) => void
  /** Läser färgerna igen, när läget har bytts mellan ljust och mörkt. */
  farga: () => void
  /** Måtten igen, när något som täcker kartan har ändrats. */
  matt: () => void
  stang: () => void
}

const mjuk = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const klam = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
/** Skillnaden mellan två vinklar, den kortaste vägen. */
const vinkel = (fran: number, till: number) => ((((till - fran + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI
const enhet = (v: Trippel): Trippel => {
  const l = Math.hypot(...v)
  return [v[0] / l, v[1] / l, v[2] / l]
}
const kryss = (a: Trippel, b: Trippel): Trippel => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const prick = (a: Trippel, b: Trippel) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
function gangra(a: Float32Array<ArrayBuffer>, b: Float32Array<ArrayBuffer>): Float32Array<ArrayBuffer> {
  const r = new Float32Array(16)
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[i * 4 + j] += b[i * 4 + k] * a[k * 4 + j]
  return r
}
const rgb = (hex: string): Trippel => {
  const h = hex.trim().replace('#', '')
  const hel = h.length === 3 ? [...h].map((c) => c + c).join('') : h
  return [0, 2, 4].map((i) => parseInt(hel.slice(i, i + 2), 16) / 255 || 0) as Trippel
}

/** Om webbläsaren klarar kartan. */
export function klarar3d(): boolean {
  return typeof WebGL2RenderingContext !== 'undefined' && typeof DecompressionStream !== 'undefined' && typeof OffscreenCanvas !== 'undefined'
}

/**
 * Ritar kartan i rutan. Rutan får en duk och ett lager med skyltar, och stang tar bort dem. hinder är det som täcker
 * kartan: den första (panelen) flyttar också mitten till den fria ytan, och den
 * andra är knapparna och den tredje rubriken. bubbla är rutan om stället man har valt, som ligger bredvid det på kartan.
 */
export function skapaKarta3d(
  ruta: HTMLElement,
  { platt: forstPlatt, omrade, paket, linjer, stallen, passerar, vagar, ankomster, hinder, bubbla, onAndel, onDag, onFoljer, onStalle, onForslag, onTom, onTappad }: { platt: boolean; omrade: Omrade3D; paket: Paket3D; linjer: readonly Dagslinje[]; stallen: readonly Stalle3D[]; passerar: readonly Passerar3D[]; vagar: readonly Vaglinje[]; ankomster: readonly Ankomst3D[]; hinder: () => HTMLElement[]; bubbla: () => HTMLElement | null; onAndel: (andel: number | null, pausad: boolean) => void; onDag: (dag: number) => void; onFoljer: (dag: number) => void; onStalle: (stalle: Stalle3D) => void; onForslag: (nr: number) => void; onTom: () => void; onTappad: () => void },
): Karta3D {
  const duk = document.createElement('canvas')
  duk.className = 'karta3d-duk'
  duk.tabIndex = 0
  duk.setAttribute('role', 'application')
  duk.setAttribute('aria-label', 'Karta. Dra för att flytta, och använd två fingrar för att zooma, vrida och luta. Med tangentbordet flyttar pilarna, skift och pilarna vrider och lutar, och plus och minus zoomar.')
  const skyltlager = document.createElement('div')
  skyltlager.className = 'karta3d-skyltar'
  skyltlager.setAttribute('aria-hidden', 'true')
  const kontext = duk.getContext('webgl2', { antialias: true, alpha: false })
  if (!kontext) throw new Error('WebGL 2 saknas')
  const gl = kontext
  ruta.append(duk, skyltlager)

  const lugn = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const liten = Math.min(screen.width, screen.height) < 700
  const { bredd: W, hojd: H } = omrade
  const [vast, syd, ost, nord] = omrade.ram
  const { hojder, foto } = paket
  /** Områdets bredd och höjd i km. */
  const { bredd: BX, hojd: BZ } = mattKm(omrade, omrade)
  const LANGST_KM = Math.max(BX, BZ) * 2.25
  /** Omlandets mått, och den sida i km som säkert ryms i det. */
  const utanfor = mattKm(omrade.omland, omrade)
  const UT = Math.min(utanfor.bredd, utanfor.hojd) - 2
  let hogst = 0
  for (const h of hojder) if (h > hogst) hogst = h
  const TAK_KM = (hogst / 1000) * HOJNING + 0.05

  const plan = ([lng, lat]: Punkt): [number, number] => [((lng - vast) / (ost - vast) - 0.5) * BX, (0.5 - (lat - syd) / (nord - syd)) * BZ]
  /** Markens höjd i km på kartan, med höjningen. Utanför området är det kantens höjd. */
  function markhojd(x: number, z: number): number {
    const u = klam((x / BX + 0.5) * W - 0.5, 0, W - 1.001)
    const v = klam((z / BZ + 0.5) * H - 0.5, 0, H - 1.001)
    const [i, j] = [Math.floor(u), Math.floor(v)]
    const [p, q, k] = [u - i, v - j, j * W + i]
    return (((hojder[k] * (1 - p) + hojder[k + 1] * p) * (1 - q) + (hojder[k + W] * (1 - p) + hojder[k + W + 1] * p) * q) / 1000) * HOJNING
  }

  /** Omlandets höjd i km, grövre. */
  function uthojd(x: number, z: number): number {
    const { bredd: w, hojd: h } = omrade.omland
    const i = klam(Math.round(((x - utanfor.mitt[0]) / utanfor.bredd + 0.5) * w - 0.5), 0, w - 1)
    const j = klam(Math.round(((z - utanfor.mitt[1]) / utanfor.hojd + 0.5) * h - 0.5), 0, h - 1)
    return (paket.omland.hojder[j * w + i] / 1000) * HOJNING
  }

  // Program och bilder på grafikkortet.
  function program({ horn, punkt }: { horn: string; punkt: string }) {
    const p = gl.createProgram()
    for (const [typ, kod] of [[gl.VERTEX_SHADER, horn], [gl.FRAGMENT_SHADER, punkt]] as const) {
      const s = gl.createShader(typ)
      if (!s) throw new Error('Kartan gick inte att starta')
      gl.shaderSource(s, `#version 300 es\nprecision highp float;precision highp sampler2D;\n${kod}`)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'Skuggaren gick inte att bygga')
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'Programmet gick inte att bygga')
    const platser = new Map<string, WebGLUniformLocation | null>()
    const u = (namn: string) => {
      if (!platser.has(namn)) platser.set(namn, gl.getUniformLocation(p, namn))
      return platser.get(namn) ?? null
    }
    return { p, u }
  }
  const [mark, led, vatten, modell, himmel] = [program(MARK), program(LED), program(VATTEN), program(MODELL), program(HIMMEL)]

  const skarphet = gl.getExtension('EXT_texture_filter_anisotropic')
  function bild(plats: number, mjukt: boolean, fyll: () => void) {
    gl.activeTexture(gl.TEXTURE0 + plats)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    fyll()
    if (mjukt) gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mjukt ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mjukt ? gl.LINEAR : gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (mjukt && skarphet) gl.texParameterf(gl.TEXTURE_2D, skarphet.TEXTURE_MAX_ANISOTROPY_EXT, liten ? 4 : 8)
  }
  bild(0, false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, W, H, 0, gl.RED, gl.FLOAT, hojder))
  bild(1, true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, paket.ljus))
  bild(2, true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, foto))
  foto.close()
  const { omland } = paket
  bild(3, false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, omrade.omland.bredd, omrade.omland.hojd, 0, gl.RED, gl.FLOAT, omland.hojder))
  bild(4, true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, omrade.omland.bredd, omrade.omland.hojd, 0, gl.RGBA, gl.UNSIGNED_BYTE, omland.ljus))
  bild(5, true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, omland.foto))
  omland.foto.close()
  const skarpbild = skapaSkarpbild(gl, 6, omrade, { liten, lugn, skarphet, begar })

  function buffert(mal: number, data: Float32Array | Uint32Array) {
    gl.bindBuffer(mal, gl.createBuffer())
    gl.bufferData(mal, data, gl.STATIC_DRAW)
  }
  function hornlista(data: Float32Array, delar: readonly number[]): WebGLVertexArrayObject | null {
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    buffert(gl.ARRAY_BUFFER, data)
    const steg = delar.reduce((s, n) => s + n, 0) * 4
    delar.forEach((n, i) => {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, steg, delar.slice(0, i).reduce((s, d) => s + d, 0) * 4)
    })
    return vao
  }

  // Marken som ett rutnät, glesare på telefonen, och omlandet runt om, glesare ju längre bort det ligger.
  const GX = Math.round(W / (liten ? 3 : 2))
  const GY = Math.round(H / (liten ? 3 : 2))
  const horn: number[] = []
  const index: number[] = []
  /** Lägger till ett rutnät. Rutorna där hal är sant hoppas över. */
  function nat(xs: readonly number[], zs: readonly number[], hal?: (i: number, j: number) => boolean) {
    const b = horn.length / 3
    for (const z of zs) for (const x of xs) horn.push(x, z, 0)
    for (let j = 0; j < zs.length - 1; j++) {
      for (let i = 0; i < xs.length - 1; i++) {
        if (hal?.(i, j)) continue
        const k = b + j * xs.length + i
        index.push(k, k + xs.length, k + 1, k + 1, k + xs.length, k + xs.length + 1)
      }
    }
  }
  const jamnt = (n: number, langd: number) => Array.from({ length: n + 1 }, (_, i) => (i / n - 0.5) * langd)
  const [markX, markZ] = [jamnt(GX, BX), jamnt(GY, BZ)]
  nat(markX, markZ)
  /** Från omlandets kant till områdets kant, förbi det och ut på andra sidan. */
  function utat(langd: number): { lagen: number[]; fran: number; till: number } {
    const ut: number[] = []
    for (let d = langd / 2, steg = liten ? 0.8 : 0.45; d < UT / 2; steg *= liten ? 1.05 : 1.03) {
      d = Math.min(UT / 2, d + steg)
      ut.push(d)
    }
    const inne = jamnt(Math.round(langd / (liten ? 0.8 : 0.45)), langd)
    return { lagen: [...ut.map((d) => -d).reverse(), ...inne, ...ut], fran: ut.length, till: ut.length + inne.length - 1 }
  }
  const [utX, utZ] = [utat(BX), utat(BZ)]
  nat(utX.lagen, utZ.lagen, (i, j) => i >= utX.fran && i < utX.till && j >= utZ.fran && j < utZ.till)
  // En smal kjol ner från områdets kant, som döljer gliporna där näten möts.
  const kjol = (n: number, lage: (t: number) => [number, number]) => {
    const b = horn.length / 3
    for (let i = 0; i <= n; i++) horn.push(...lage(i / n - 0.5), 0, ...lage(i / n - 0.5), 1)
    for (let i = 0; i < n; i++) index.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 3)
  }
  for (const k of [-0.5, 0.5]) {
    kjol(GX, (t) => [t * BX, k * BZ])
    kjol(GY, (t) => [k * BX, t * BZ])
  }
  const markhorn = hornlista(new Float32Array(horn), [3])
  buffert(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(index))
  const himmelhorn = hornlista(new Float32Array([-1, -1, 3, -1, -1, 3]), [2])

  /** Markens höjd som den ritas, med rutnätets raka ytor, så att leden aldrig hamnar under den. */
  function ritadHojd(x: number, z: number): number {
    const [u, v] = [klam((x / BX + 0.5) * GX, 0, GX - 0.001), klam((z / BZ + 0.5) * GY, 0, GY - 0.001)]
    const [i, j] = [Math.floor(u), Math.floor(v)]
    const [p, q] = [u - i, v - j]
    const h = (a: number, b: number) => markhojd((a / GX - 0.5) * BX, (b / GY - 0.5) * BZ)
    const [no, sv] = [h(i + 1, j), h(i, j + 1)]
    return p + q < 1 ? h(i, j) * (1 - p - q) + no * p + sv * q : h(i + 1, j + 1) * (p + q - 1) + no * (1 - q) + sv * (1 - p)
  }
  const ledhojd = (x: number, z: number) => Math.max(markhojd(x, z), ritadHojd(x, z)) + OVANFOR

  /** Linjen som en remsa på marken. */
  function remsan(linje: readonly Punkt[]) {
    const r = linje.map(plan)
    const punkter: Dagsled['punkter'] = [[r[0][0], ledhojd(...r[0]), r[0][1], 0]]
    let km = 0
    for (let i = 1; i < r.length; i++) {
      const [[ax, az], [bx, bz]] = [r[i - 1], r[i]]
      const bit = Math.hypot(bx - ax, bz - az)
      const antal = Math.ceil(bit / 0.06)
      for (let k = 1; k <= antal; k++) {
        const [x, z] = [ax + ((bx - ax) * k) / antal, az + ((bz - az) * k) / antal]
        punkter.push([x, ledhojd(x, z), z, km + (bit * k) / antal])
      }
      km += bit
    }
    const data: number[] = []
    punkter.forEach(([x, y, z, k], i) => {
      const [f, e] = [punkter[Math.max(0, i - 2)], punkter[Math.min(punkter.length - 1, i + 2)]]
      for (const s of [-1, 1]) data.push(x, y, z, f[0], f[1], f[2], e[0], e[1], e[2], s, k)
    })
    return { punkter, langd: km, vao: km === 0 ? null : hornlista(new Float32Array(data), [3, 3, 3, 2]) }
  }
  const dagar: Dagsled[] = linjer.map((l) => {
    const r = remsan(l.linje)
    return { dag: l.dag.dag, ...r, vila: !!l.vila || r.langd === 0 }
  })
  /** Punkterna som korta remsor efter varandra, för programmet VATTEN. */
  function bitar(data: readonly number[]) {
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    buffert(gl.ARRAY_BUFFER, new Float32Array(data))
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 16, i * 16)
      gl.vertexAttribDivisor(i, 1)
    }
    return { vao, antal: Math.max(0, data.length / 4 - 1) }
  }
  /** Vattendragen av varje storlek, de största först. Ute i en sjö ritas de inte. */
  const vattnen = ([3, 2, 1] as const).map((storlek) => {
    const data: number[] = []
    const blott = (kol: number, rad: number) => paket.ljus[(Math.round(klam(rad, 0, H - 1)) * W + Math.round(klam(kol, 0, W - 1))) * 4 + 1] > 128
    // En smal älv är bara en eller ett par bildpunkter bred och blir hackig, så där behövs linjen också.
    const iSjo = (x: number, z: number) => {
      const [kol, rad] = [(x / BX + 0.5) * W - 0.5, (z / BZ + 0.5) * H - 0.5]
      return [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].every(([a, b]) => blott(kol + a, rad + b))
    }
    const turen = omrade.niva === 0 || storlek > 1 ? null : linjer.flatMap((l) => l.linje.filter((_, i) => i % 8 === 0).map(plan))
    for (const { linje } of paket.vattendrag.filter((v) => v.storlek === storlek)) {
      const r = linje.map(plan)
      if (!r.some(([x, z]) => Math.abs(x) < BX / 2 && Math.abs(z) < BZ / 2)) continue
      if (turen && !turen.some(([x, z]) => Math.hypot(x - r[0][0], z - r[0][1]) < BACK_VID_TUREN_KM)) continue
      let borjar = true
      const punkt = (x: number, z: number) => {
        if (iSjo(x, z)) borjar = true
        else {
          data.push(x, ledhojd(x, z), z, borjar ? 0 : storlek)
          borjar = false
        }
      }
      punkt(...r[0])
      for (let i = 1; i < r.length; i++) {
        const [[ax, az], [bx, bz]] = [r[i - 1], r[i]]
        const antal = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.09)
        for (let k = 1; k <= antal; k++) punkt(ax + ((bx - ax) * k) / antal, az + ((bz - az) * k) / antal)
      }
    }
    return { ...VATTENDRAG[storlek], storlek, ...bitar(data) }
  })
  /** Bilvägarna och båtlinjerna, de minsta först så att de stora ligger överst. */
  const vaglagren = ([3, 4, 2, 1] as const).map((klass) => {
    const data: number[] = []
    const turen = klass === 3 ? linjer.flatMap((l) => l.linje.filter((_, i) => i % 8 === 0).map(plan)) : null
    for (const del of vagar.filter((v) => v.klass === klass).flatMap((v) => v.delar)) {
      const r = del.map(plan)
      if (!r.some(([x, z]) => Math.abs(x) < BX / 2 && Math.abs(z) < BZ / 2)) continue
      if (turen && !turen.some(([x, z]) => [r[0], r[r.length - 1]].some(([a, b]) => Math.hypot(x - a, z - b) < SMAVAG_VID_TUREN_KM))) continue
      let nr = 0
      // En båtlinje är streckad: varannan bit ritas inte.
      const punkt = (x: number, z: number) => {
        data.push(x, ledhojd(x, z), z, nr === 0 || (klass === 4 && nr % 4 > 1) ? 0 : 1)
        nr++
      }
      punkt(...r[0])
      for (let i = 1; i < r.length; i++) {
        const [[ax, az], [bx, bz]] = [r[i - 1], r[i]]
        const antal = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.09)
        for (let k = 1; k <= antal; k++) punkt(ax + ((bx - ax) * k) / antal, az + ((bz - az) * k) / antal)
      }
    }
    return { ...VAGAR[klass], klass, ...bitar(data) }
  })
  const stuga = { vao: hornlista(STUGA, [3, 3, 3]), antal: STUGA.length / 9 }
  const talt = { vao: hornlista(TALT, [3, 3, 3]), antal: TALT.length / 9 }
  gl.bindVertexArray(null)

  // Skyltarna är vanlig text ovanpå duken.
  const skyltar: Skylt[] = []
  function skylt(namn: string, sort: Skylt['sort'], x: number, z: number, resten: Partial<Skylt> = {}, under?: string, ikon?: IkonNamn) {
    const el = document.createElement('div')
    el.className = `karta3d-skylt ${sort}`
    const text = document.createElement('span')
    if (ikon) {
      const ord = document.createElement('b')
      ord.textContent = namn
      text.append(ikonDom(ikon, 24), ord)
    } else text.textContent = namn
    el.append(text)
    if (under) {
      const rad = document.createElement('small')
      rad.textContent = under
      el.append(rad)
    }
    el.append(document.createElement('i'))
    skyltlager.append(el)
    skyltar.push({ el, sort, x, y: markhojd(x, z), z, dagar: [], vidLeden: false, matt: 0, storlek: 0, bredd: 0, hojd: 0, viktig: null, stalle: null, ...resten })
  }
  for (const s of stallen) skylt(s.namn, s.sort, ...plan(s.punkt), { dagar: s.dagar, vidLeden: s.fran < 1, stalle: s })
  for (const [namn, lng, lat, hojd] of paket.toppar) {
    // Toppens läge i kartdatan är inte exakt den högsta rutan i höjdmodellen, så skylten går uppför tills det är slut.
    let [x, z] = plan([lng, lat])
    for (let steg = 0; steg < 6; steg++) {
      const grannar = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j): [number, number] => [x + i * 0.06, z + j * 0.06]))
      const bast = grannar.reduce((a, b) => (markhojd(...b) > markhojd(...a) ? b : a), [x, z])
      if (bast[0] === x && bast[1] === z) break
      ;[x, z] = bast
    }
    // Några toppar saknar höjd i kartdatan. De får namnet, och höjden på kartan avgör vilka som får plats först.
    skylt(namn, 'topp', x, z, { matt: hojd || (markhojd(x, z) / HOJNING) * 1000 }, hojd ? `${hojd.toLocaleString('sv-SE')} m` : undefined)
  }
  for (const [namn, lng, lat, bredd] of paket.sjoar) skylt(namn, 'sjo', ...plan([lng, lat]), { matt: bredd })
  for (const v of vattennamn(paket.vattendrag)) skylt(v.namn, 'vatten', ...plan(v.punkt), { matt: v.storlek })
  for (const p of passerar) skylt(p.namn, 'passerar', ...plan(p.punkt), { dagar: p.dagar, vidLeden: true }, undefined, p.ikon)
  for (const p of ankomster) {
    // Båten som turen går förbi har redan en skylt.
    if (p.ikon === 'bat' && passerar.some((b) => b.sort === 'bat' && avstandKm(b.punkt, p.punkt) < 3)) continue
    skylt(p.namn, 'passerar', ...plan(p.punkt), { dagar: p.dagar, vidLeden: true, ankomst: p.ikon, vidAnde: p.vidAnde, matt: p.vidAnde ? 1 : 0 }, undefined, p.ikon)
    skyltar[skyltar.length - 1].el.classList.add('ankomst', p.ikon)
  }
  const prickEl = document.createElement('div')
  prickEl.className = 'karta3d-prick'
  prickEl.hidden = true
  skyltlager.append(prickEl)
  // Pratbubblans spets, från rutan till stugan.
  const spets = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  spets.setAttribute('class', 'karta3d-spets')
  const spetsform = spets.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path'))
  skyltlager.append(spets)

  // Det som ändras.
  const kam: Kamera = { x: 0, y: 0, z: 0, vrid: 0.35, lut: 0.9, av: LANGST_KM, dx: 0, dy: 0 }
  let flyg: { fran: Kamera; till: Kamera; start: number } | null = null
  let gang: { dag: Dagsled; vidare: boolean; start: number; kamerastart: number; km: number; paus: boolean; igang: boolean; fran: Kamera; plats: Trippel; riktning: number } | null = null
  /** Hur man själv har zoomat, vridit och lutat medan man följer leden, och hur långt kameran har hunnit dit. */
  const sikt = { zoom: 1, vrid: 0, lut: 0 }
  const hunnen = { ...sikt }
  let platt = forstPlatt
  const foljavstand = () => (platt ? 14 : smal() ? 11 : 8.5)
  /** I 2D tittar kameran alltid rakt ner, med norr uppåt. */
  const rakt = <T extends Partial<Kamera>>(k: T): T => (platt ? { ...k, lut: PLATT_LUT, vrid: 0 } : k)
  const aker = () => gang !== null && !gang.paus
  function satSikt({ zoom = sikt.zoom, vrid = sikt.vrid, lut = sikt.lut }: Partial<typeof sikt>) {
    sikt.zoom = klam(zoom, NARMAST_KM / foljavstand(), FOLJ_LANGST_KM / foljavstand())
    sikt.vrid = vrid
    sikt.lut = klam(lut, 0.08 - FOLJ_LUT, 1.36 - FOLJ_LUT)
    begar()
  }
  /** Skylten som visar natten just nu. */
  let nattskylt: Skylt | null = null
  const natter = natter3D(linjer)
  function visaNatt(dag: number | null) {
    const text = dag === null ? undefined : natter.get(dag)
    const s = (text && narmast(linjer.find((l) => l.dag.dag === dag)?.linje.at(-1))) || null
    if (s === nattskylt) return
    if (nattskylt) {
      nattskylt.el.classList.remove('natt')
      nattskylt.el.querySelector('em')?.remove()
      nattskylt.viktig = null
    }
    nattskylt = s
    if (!s || !text) return
    const rad = document.createElement('em')
    rad.textContent = text
    s.el.firstElementChild?.append(rad)
    s.el.classList.add('natt')
    s.viktig = null
  }
  /** Punkten man pekar på i höjdkurvan. */
  let pekad: Trippel | null = null
  let pekadDag: number | null = null
  let vald: number | null = null
  let valtStalle: Stalle3D | null = null
  /** Toppen man har sökt fram. */
  let soktTopp: Skylt | null = null
  let forslagen: ReturnType<typeof remsan>[][] = []
  let valtForslag: number | null = null
  /** Från stället till rutan om det, i bildpunkter. */
  let bubbelavstand = SPETS
  /** Rutan om ett ställe har stängts och kartan ligger kvar, så att mitten inte flyttas till panelen förrän man väljer något. */
  let ligger = false
  let nara = false
  let satellit = false
  let farger = lasFarger()
  let bredd = 1
  let hojd = 1
  let tackt: [number, number, number, number][] = []
  let panel: [number, number, number, number] | null = null
  let vy = new Float32Array(16)
  let oga: Trippel = [0, 0, 0]
  /** Det som behövs för att räkna från skärmen till marken. */
  let blick = { x: [1, 0, 0] as Trippel, y: [0, 1, 0] as Trippel, z: [0, 0, 1] as Trippel, a: 1, b: 1, dx: 0, dy: 0 }
  let skala = Math.min(window.devicePixelRatio || 1, 2)
  let begard = 0
  let stangd = false

  function lasFarger() {
    const stil = getComputedStyle(ruta)
    const f = Object.fromEntries(Object.entries(FARGER).map(([k, v]) => [k, rgb(stil.getPropertyValue(v))])) as Record<keyof typeof FARGER, Trippel>
    return { ...f, mork: f.himmel[0] + f.himmel[1] + f.himmel[2] < 1.5 }
  }

  /** Läser hur stor kartan är och vad som täcker den. */
  function las() {
    const r = ruta.getBoundingClientRect()
    bredd = Math.max(1, r.width)
    hojd = Math.max(1, r.height)
    tackt = hinder().map((e) => {
      const b = e.getBoundingClientRect()
      return [b.left - r.left, b.top - r.top, b.right - r.left, b.bottom - r.top]
    })
    panel = tackt[0] ?? null
  }
  function matt() {
    las()
    for (const s of skyltar) s.viktig = null
    if (!bubbla() && !ligger) {
      Object.assign(kam, mitten())
      if (flyg) Object.assign(flyg.till, mitten())
    }
    begar()
  }

  /** Panelen ligger längs hela nederkanten. På en låg skärm, som en telefon på tvären, ligger den till vänster. */
  const smal = () => bredd <= 820 && !(panel && hojd < bredd && panel[2] < bredd * 0.72)
  /** Panelen och på telefonen knapparna täcker en del av kartan, så mitten flyttas till den fria ytan. */
  const mitten = () => ({ dx: panel && !smal() ? (panel[2] / bredd) * 0.72 : -0.13, dy: panel && smal() ? ((hojd - panel[1]) / hojd) * 0.86 : 0 })
  /** Där rutan om stället får ligga: från vänster, uppifrån, till höger och nerifrån. */
  const bubbelyta = () => [16, (tackt[2]?.[3] ?? 0) + 12, (tackt[1]?.[0] ?? bredd) - 12, (panel?.[1] ?? hojd) - 12] as const

  function raknaVy() {
    const s = Math.sin(kam.lut)
    oga = [kam.x + Math.sin(kam.vrid) * s * kam.av, kam.y + Math.cos(kam.lut) * kam.av, kam.z + Math.cos(kam.vrid) * s * kam.av]
    // Kameran går aldrig ner i marken, inte heller i fjällen utanför området.
    oga[1] = Math.max(oga[1], (Math.abs(oga[0]) < BX / 2 && Math.abs(oga[2]) < BZ / 2 ? markhojd : uthojd)(oga[0], oga[2]) + 0.25)
    const z = enhet([oga[0] - kam.x, oga[1] - kam.y, oga[2] - kam.z])
    const x = enhet(kryss([0, 1, 0], z))
    const y = kryss(z, x)
    const [nara, bort] = [Math.max(0.05, kam.av * 0.03), kam.av * 3 + UT]
    const f = 1 / Math.tan(SYNFALT / 2)
    const q = bredd < hojd ? Math.max(0.72, (bredd / hojd) * 1.25) : 1
    const { dx, dy } = kam
    blick = { x, y, z, a: (f * q * hojd) / bredd, b: f * q, dx, dy }
    // prettier-ignore
    const proj = new Float32Array([(f * q * hojd) / bredd, 0, 0, 0, 0, f * q, 0, 0, -dx, -dy, (bort + nara) / (nara - bort), -1, 0, 0, (2 * bort * nara) / (nara - bort), 0])
    // prettier-ignore
    vy = gangra(proj, new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -prick(x, oga), -prick(y, oga), -prick(z, oga), 1]))
  }
  function paSkarmen(x: number, y: number, z: number): Trippel {
    const w = vy[3] * x + vy[7] * y + vy[11] * z + vy[15]
    return [(((vy[0] * x + vy[4] * y + vy[8] * z + vy[12]) / w) * 0.5 + 0.5) * bredd, (0.5 - ((vy[1] * x + vy[5] * y + vy[9] * z + vy[13]) / w) * 0.5) * hojd, w]
  }
  /** Platsen på marken under en punkt på skärmen, räknad på samma höjd som kartans mitt, eller null mot himlen. */
  function markUnder(px: number, py: number): [number, number] | null {
    raknaVy()
    const { x, y, z, a, b, dx, dy } = blick
    const [u, v] = [((px / bredd) * 2 - 1 - dx) / a, (1 - (py / hojd) * 2 - dy) / b]
    const r = [0, 1, 2].map((i) => x[i] * u + y[i] * v - z[i])
    const t = (kam.y - oga[1]) / r[1]
    // Nära horisonten blir stegen för stora.
    return r[1] < 0 && t > 0 && t < kam.av * 5 ? [oga[0] + r[0] * t, oga[2] + r[2] * t] : null
  }
  /** Om inget berg står i vägen. */
  function syns(x: number, y: number, z: number): boolean {
    for (let i = 1; i < 48; i++) {
      const t = 0.02 + (i / 48) * 0.95
      const [a, b, c] = [x + (oga[0] - x) * t, y + (oga[1] - y) * t, z + (oga[2] - z) * t]
      if (b > TAK_KM) return true
      if (Math.abs(a) < BX / 2 && Math.abs(c) < BZ / 2 && markhojd(a, c) > b) return false
    }
    return true
  }

  function rita() {
    const [w, h] = [Math.round(bredd * skala), Math.round(hojd * skala)]
    if (duk.width !== w || duk.height !== h) {
      duk.width = w
      duk.height = h
    }
    raknaVy()
    gl.viewport(0, 0, w, h)
    gl.clearColor(...farger.himmel, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)

    // Horisonten på skärmen, från -1 längst ner till 1 längst upp.
    const [fx, fz] = [-Math.sin(kam.vrid), -Math.cos(kam.vrid)]
    gl.depthMask(false)
    gl.useProgram(himmel.p)
    gl.uniform3f(himmel.u('himmel'), ...farger.himmel)
    gl.uniform3f(himmel.u('topp'), ...farger.topp)
    gl.uniform1f(himmel.u('horisont'), (vy[1] * fx + vy[9] * fz) / (vy[3] * fx + vy[11] * fz || 1e-6))
    gl.bindVertexArray(himmelhorn)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.depthMask(true)

    gl.useProgram(mark.p)
    gl.uniformMatrix4fv(mark.u('vy'), false, vy)
    gl.uniform2f(mark.u('matt'), BX, BZ)
    gl.uniform2f(mark.u('utmatt'), utanfor.bredd, utanfor.hojd)
    gl.uniform2f(mark.u('utmitt'), ...utanfor.mitt)
    gl.uniform2f(mark.u('storlek'), W, H)
    gl.uniform2f(mark.u('utstorlek'), omrade.omland.bredd, omrade.omland.hojd)
    gl.uniform1f(mark.u('hojning'), HOJNING)
    for (const [plats, namn] of ['hojder', 'ljus', 'foto', 'uthojder', 'utljus', 'utfoto'].entries()) gl.uniform1i(mark.u(namn), plats)
    gl.uniform1i(mark.u('satellit'), satellit ? 1 : 0)
    gl.uniform1f(mark.u('dagsljus'), farger.mork ? 0.78 : 1)
    gl.uniform1f(mark.u('styrka'), farger.mork ? 0.8 : 1)
    gl.uniform1f(mark.u('dimma'), Math.max(30, kam.av * 1.9))
    gl.uniform3f(mark.u('oga'), ...oga)
    for (const k of ['skog', 'hed', 'berg', 'is', 'sjo', 'kurva', 'himmel'] as const) gl.uniform3f(mark.u(k), ...farger[k])
    // I våra färger blir kartan lugnare med den vanliga bilden.
    if (satellit) skarpbild.titta(klam(kam.x / BX + 0.5, 0, 1), klam(kam.z / BZ + 0.5, 0, 1), kam.av)
    if (skarpbild.satt(mark.u)) begar()
    gl.bindVertexArray(markhorn)
    gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_INT, 0)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    gl.depthMask(false)
    const lyft = Math.min(0.004, 0.05 / kam.av)
    gl.useProgram(vatten.p)
    gl.uniformMatrix4fv(vatten.u('vy'), false, vy)
    gl.uniform2f(vatten.u('ruta'), w, h)
    gl.uniform2f(vatten.u('matt'), BX, BZ)
    gl.uniform3f(vatten.u('oga'), ...oga)
    gl.uniform3f(vatten.u('farg'), ...(satellit ? VATTEN_PA_SATELLIT : farger.sjo))
    gl.uniform1f(vatten.u('skala'), skala)
    gl.uniform1f(vatten.u('lyft'), lyft)
    for (const v of vattnen) {
      if (!v.antal || (v.storlek === 1 && kam.av > BACK_KM)) continue
      gl.uniform1f(vatten.u('bredd'), v.bredd)
      gl.uniform1f(vatten.u('racker'), Math.max(14, kam.av * v.racker))
      gl.bindVertexArray(v.vao)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, v.antal)
    }
    for (const kant of [true, false]) {
      gl.uniform3f(vatten.u('farg'), ...(kant ? (satellit ? VAGKANT_PA_SATELLIT : farger.vagkant) : satellit ? VAG_PA_SATELLIT : farger.vag))
      for (const v of vaglagren) {
        if (!v.antal || (kant && !v.kant) || (v.klass === 3 && kam.av > SMAVAG_KM)) continue
        gl.uniform1f(vatten.u('bredd'), kant ? v.kant : v.bredd)
        gl.uniform1f(vatten.u('racker'), Math.max(14, kam.av * v.racker))
        gl.bindVertexArray(v.vao)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, v.antal)
      }
    }

    gl.useProgram(led.p)
    gl.uniformMatrix4fv(led.u('vy'), false, vy)
    gl.uniform2f(led.u('ruta'), w, h)
    const remsa = (d: Pick<Dagsled, 'vao' | 'punkter'>, tjock: number, farg: Trippel, synlighet: number, streck: number, narmare: number, sid = 0) => {
      gl.bindVertexArray(d.vao)
      gl.uniform1f(led.u('bredd'), tjock * skala)
      gl.uniform1f(led.u('lyft'), narmare)
      gl.uniform1f(led.u('sid'), sid * skala)
      gl.uniform4f(led.u('farg'), ...farg, synlighet)
      gl.uniform2f(led.u('streck'), streck, streck * 0.62)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, d.punkter.length * 2)
    }
    const gar = dagar.filter((d) => !d.vila)
    // En dag man stannar har ingen egen väg, och då syns hela leden som vanligt.
    const dennaDag = gar.find((d) => d.dag === vald)
    const ordning = dennaDag ? [...gar.filter((d) => d !== dennaDag), dennaDag] : gar
    // Det som ligger bakom ett berg syns svagt.
    gl.depthFunc(gl.GREATER)
    const vagar = forslagen.map((delar, nr) => ({ delar, nr, farg: farger[`forslag${nr as 0 | 1 | 2}`], sid: nr === valtForslag ? 0 : [0, ISAR, -ISAR][nr] }))
    // Den valda ritas sist, så att den ligger överst.
    vagar.sort((a, b) => Number(a.nr === valtForslag) - Number(b.nr === valtForslag))
    for (const { delar, farg, sid } of vagar) for (const d of delar) remsa(d, 4, farg, 0.7, 0, lyft, sid)
    for (const d of ordning) if (!vagar.length && (!dennaDag || d === dennaDag)) remsa(d, 3, farger.led, 0.4, 0, lyft)
    gl.depthFunc(gl.LEQUAL)
    for (const d of ordning) {
      if (vagar.length || (dennaDag && d !== dennaDag)) {
        remsa(d, 4, farger.led, 1, Math.max(0.35, kam.av * 0.018), lyft)
        continue
      }
      remsa(d, dennaDag ? 11 : 8, farger.ledkant, 0.95, 0, lyft)
      remsa(d, dennaDag ? 6.5 : 4.5, farger.led, 1, 0, lyft * 1.3)
    }
    const ritaVagar = (nagra: typeof vagar, kant: number, tjock: number) => {
      for (const { delar, sid } of nagra) for (const d of delar) remsa(d, kant, farger.ledkant, 0.95, 0, lyft * 1.3, sid)
      for (const { delar, farg, sid } of nagra) for (const d of delar) remsa(d, tjock, farg, 1, 0, lyft * 1.6, sid)
    }
    ritaVagar(vagar.filter((v) => v.nr !== valtForslag), valtForslag === null ? 9 : 5.5, valtForslag === null ? 5.5 : 3.5)
    ritaVagar(vagar.filter((v) => v.nr === valtForslag), 13, 8)
    gl.depthMask(true)
    gl.disable(gl.BLEND)

    gl.useProgram(modell.p)
    gl.uniformMatrix4fv(modell.u('vy'), false, vy)
    for (const s of skyltar) {
      if (s.sort !== 'stuga' && s.sort !== 'talt') continue
      const bort = Math.hypot(s.x - oga[0], s.y - oga[1], s.z - oga[2])
      if (!s.vidLeden && !s.iForslag && !visarRunt(bort)) {
        s.storlek = 0
        continue
      }
      // Lika stor på skärmen på håll, och aldrig mindre än drygt hundra meter.
      s.storlek = Math.max(0.11, ((bort * SYNFALT) / hojd) * (vald === null ? 14 : arDagens(s) ? 24 : s.vidLeden ? 17 : 12))
      const m = s.sort === 'stuga' ? stuga : talt
      gl.bindVertexArray(m.vao)
      gl.uniform4f(modell.u('plats'), s.x, s.y + s.storlek * 0.45, s.z, s.storlek)
      gl.drawArrays(gl.TRIANGLES, 0, m.antal)
    }
    gl.bindVertexArray(null)
    placeraSkyltar()
  }

  /** Så nära måste man vara för att se stugorna runt omkring och namnen på toppar och sjöar, i km. */
  const granne = () => Math.max(14, kam.av * 2.1)
  /** Stugorna en bit från turen syns först när man har zoomat in, så att hela turen inte blir plottrig. */
  const visarRunt = (bort: number) => kam.av < RUNT_KM && bort < granne()
  /** Broar och vadställen syns för dagen man har valt, eller när man har zoomat in. */
  const visarPasserar = (s: Skylt) => kam.av < 30 || (s.vidAnde && vald === null) || (arDagens(s) && kam.av < 70)
  const arDagens = (s: Skylt) => vald !== null && s.dagar.includes(vald)
  const arViktig = (s: Skylt) => (s.stalle !== null && s.stalle === valtStalle) || (vald === null ? s === start || s === slut : arDagens(s))
  const arNamn = (s: Skylt) => s.sort === 'topp' || s.sort === 'sjo' || s.sort === 'vatten' || s.sort === 'passerar'
  const narmast = (p: Punkt | undefined) => {
    if (!p) return null
    const [x, z] = plan(p)
    return skyltar.reduce<Skylt | null>((b, s) => (arNamn(s) || (b && Math.hypot(b.x - x, b.z - z) <= Math.hypot(s.x - x, s.z - z)) ? b : s), null)
  }
  /** De högsta topparna får sina namn före stugorna runt omkring. */
  const hogsta = new Set(skyltar.filter((s) => s.sort === 'topp').sort((a, b) => b.matt - a.matt).slice(0, 3))
  const start = narmast(linjer[0]?.linje[0])
  const slut = narmast(linjer[linjer.length - 1]?.linje.at(-1))

  /** Lägger rutan om stället till höger om det, med spetsen mot stugan. Svarar med ytan den täcker. */
  function placeraBubbla(): [number, number, number, number] | null {
    const el = bubbla()
    const s = valtStalle && skyltar.find((x) => x.stalle === valtStalle)
    spets.style.display = 'none'
    if (!el || !s) return null
    const [vanster, topp, hoger, botten] = bubbelyta()
    const [b, h] = [el.offsetWidth, el.offsetHeight]
    const [x, y, w] = paSkarmen(s.x, s.y + s.storlek * 0.5, s.z)
    const [l, t] = [klam(x + bubbelavstand, vanster, Math.max(vanster, hoger - b)), klam(y - h * 0.4, topp, Math.max(topp, botten - h))]
    el.style.maxHeight = `${Math.round(botten - topp)}px`
    el.style.transform = `translate(${l.toFixed(1)}px,${t.toFixed(1)}px)`
    el.style.visibility = 'visible'
    const langd = l - x
    if (w > 0 && langd > 16 && langd < MAX_SPETS) {
      const fast = klam(y, t + 30, t + h - 30)
      spets.style.display = ''
      spetsform.setAttribute('d', `M${x + 13} ${y}L${l + 2} ${fast - 13}V${fast + 13}Z`)
    }
    return [l, t, l + b, t + h]
  }

  /** Visar skyltarna som får plats, de viktigaste först. Vid stugorna syns alltid huset, också när namnet inte ryms. */
  function placeraSkyltar() {
    if (nara !== kam.av < TEXT_KM) {
      nara = !nara
      skyltlager.classList.toggle('nara', nara)
      for (const s of skyltar) if (s.sort === 'passerar') s.viktig = null
    }
    const upptaget = [...tackt]
    const bubblan = placeraBubbla()
    if (bubblan) upptaget.push(bubblan)
    const vikt = (s: Skylt) => (s.sort === 'topp' ? 4 : s.sort === 'sjo' ? 5 : s.sort === 'vatten' ? 6 : s.sort === 'passerar' ? 3 : s.sort === 'forslag' || arViktig(s) ? 0 : s.vidLeden || s.iForslag ? 1 : 2)
    // Namnen på kartan läggs inte över husen och tälten.
    const hus = skyltar.flatMap((s): [number, number, number, number][] => {
      if (!s.storlek) return []
      const [[x, y, w], [, botten]] = [paSkarmen(s.x, s.y + s.storlek * 1.1, s.z), paSkarmen(s.x, s.y, s.z)]
      const halv = Math.max(5, (botten - y) * 0.55)
      return w > 0 ? [[x - halv, y, x + halv, botten]] : []
    })
    /** Vattendragen som redan har fått sitt namn på skärmen. */
    const namngivna = new Set<string>()
    /** Slagen av parkeringar och hållplatser som har flyttats. */
    const flyttade = new Set<string>()
    // På en liten skärm får kartan andas när man ser hela turen.
    let toppar = smal() && kam.av > 60 ? 6 : Infinity
    const ordning = (s: Skylt) => (s === soktTopp ? 0.2 : hogsta.has(s) ? 0.5 : vikt(s))
    for (const s of [...skyltar].sort((a, b) => ordning(a) - ordning(b) || b.matt - a.matt)) {
      const v = vikt(s)
      const naramn = arNamn(s)
      // Namnen är många, så de som ligger för långt bort mäts inte ens.
      if (v > 3 && (Math.hypot(s.x - oga[0], s.z - oga[2]) > (v === 6 ? granne() * 0.7 : granne()) || (v === 6 && (kam.av > VATTENNAMN_KM || namngivna.has(s.el.textContent))))) {
        s.el.style.visibility = 'hidden'
        continue
      }
      if (s.viktig !== (v === 0)) {
        s.viktig = v === 0
        s.el.classList.toggle('vald', v === 0)
        s.bredd = s.el.offsetWidth
        s.hojd = s.el.offsetHeight
      }
      // Numret på ett förslag flyttas längs vägen tills det får plats, och står sedan kvar där så länge det går.
      if (s.platser) {
        const far = ([a, b, c]: Trippel) => {
          const [px, py, pw] = paSkarmen(a, b + 0.02, c)
          const q = [px - s.bredd / 2 - 4, py - s.hojd - 3, px + s.bredd / 2 + 4, py - 1]
          return pw > 0 && q[0] > 2 && q[2] < bredd - 2 && q[1] > 6 && py < hojd - 8 && !upptaget.some((u) => q[0] < u[2] && q[2] > u[0] && q[1] < u[3] && q[3] > u[1])
        }
        const plats = far([s.x, s.y, s.z]) ? null : s.platser.find(far)
        if (plats) [s.x, s.y, s.z] = plats
      }
      const topp = s.y + (s.storlek ? s.storlek * 1.4 : 0.02)
      const [x, y, w] = paSkarmen(s.x, topp, s.z)
      const bort = Math.hypot(s.x - oga[0], s.z - oga[2])
      const lage = (sid: number, ner = 0): [number, number, number, number] => [x + sid - s.bredd / 2 - 4, y + ner - s.hojd - 3, x + sid + s.bredd / 2 + 4, y + ner - (ner ? PINNE : 1)]
      const ledig = (q: [number, number, number, number]) => q[0] > 2 && q[2] < bredd - 2 && q[1] > 6 && q[3] < hojd - 8 && ![upptaget, v > 3 || s.ankomst ? hus : []].some((l) => l.some((u) => q[0] < u[2] && q[2] > u[0] && q[1] < u[3] && q[3] > u[1]))
      let sid: number | undefined
      let ner = 0
      if (w > 0 && !(v === 3 && !visarPasserar(s)) && !(v === 2 && !visarRunt(bort)) && !(v > 2 && bort > granne()) && !(s.sort === 'sjo' && bort > s.matt * 14)) {
        // Stugorna och topparna flyttas hellre lite i sidled än tappar namnet.
        sid = (v < 3 || v === 4 ? [0, -20, 20, -40, 40, -58, 58] : [0]).find((f) => (f === 0 || Math.abs(f) < s.bredd / 2 - 10) && ledig(lage(f)))
        // Det som hamnar bakom stugan där dagen börjar eller slutar läggs på rad under den eller bredvid, ett av varje slag per stuga.
        const ande = s.ankomst ? [start, slut].find((e) => e && Math.hypot(e.x - s.x, e.z - s.z) < 3) : null
        const slag = `${s.ankomst} ${ande?.el.textContent}`
        if (sid === undefined && ande && !flyttade.has(slag)) {
          // Räknat från husets nederkant. Utan pinne är märket lägre.
          const [hx, hy] = paSkarmen(ande.x, ande.y, ande.z)
          const plats = [4 + s.hojd, PINNE].flatMap((n) => [0, 1, -1, 2, -2].map((f) => [hx - x + f * (s.bredd + 9), hy - y + n])).find(([f, n]) => ledig(lage(f, n)))
          if (plats) {
            ;[sid, ner] = plats
            flyttade.add(slag)
          }
        }
        if (sid !== undefined && v > 0 && !ner && !syns(s.x, topp + (s.sort === 'passerar' ? 0.25 : 0.06), s.z)) sid = undefined
      }
      s.el.style.visibility = sid === undefined ? 'hidden' : 'visible'
      if (sid !== undefined && v === 4 && --toppar < 0) {
        s.el.style.visibility = 'hidden'
        continue
      }
      if (sid === undefined) continue
      upptaget.push(lage(sid, ner))
      if (s.ankomst) s.el.classList.toggle('flyttad', ner !== 0)
      if (v === 6) namngivna.add(s.el.textContent)
      if (!naramn || v === 4) (s.el.lastChild as HTMLElement).style.transform = sid ? `translateX(${-sid}px)` : ''
      s.el.style.transform = `translate(${(x - s.bredd / 2 + sid).toFixed(1)}px,${(y + ner - s.hojd).toFixed(1)}px)`
    }
    const prick = gang?.plats ?? pekad
    const [x, y, w] = prick ? paSkarmen(...prick) : [0, 0, 0]
    prickEl.hidden = w <= 0
    if (w > 0) {
      prickEl.style.transform = `translate(${x}px,${y}px)`
    }
  }

  const ogonblicket = () => performance.now()
  function flygTill(onskad: Partial<Kamera>) {
    const mal = rakt(onskad)
    const till = { ...kam, ...mal }
    if (mal.vrid !== undefined) till.vrid = kam.vrid + vinkel(kam.vrid, mal.vrid)
    if (lugn) {
      flyg = null
      Object.assign(kam, till)
    } else flyg = { fran: { ...kam }, till, start: ogonblicket() }
    begar()
  }

  function taBortForslag() {
    for (const d of forslagen.flat()) gl.deleteVertexArray(d.vao)
    forslagen = []
    valtForslag = null
    for (const s of skyltar) s.iForslag = false
    for (const s of skyltar.filter((x) => x.sort === 'forslag')) {
      s.el.remove()
      skyltar.splice(skyltar.indexOf(s), 1)
    }
  }
  /** Mitten av punkterna och hur långt det är tvärs över dem. */
  function utstrackning(p: readonly Dagsled['punkter'][number][]) {
    const [xs, zs] = [p.map((q) => q[0]), p.map((q) => q[2])]
    const [minX, maxX, minZ, maxZ] = [xs, zs].flatMap((l) => [l.reduce((a, b) => Math.min(a, b)), l.reduce((a, b) => Math.max(a, b))])
    const [x, z] = [(minX + maxX) / 2, (minZ + maxZ) / 2]
    return { x, z, y: markhojd(x, z), vid: Math.hypot(maxX - minX, maxZ - minZ) }
  }
  /** Flyttar kartan och avståndet tills punkterna precis ryms på ytan, med den vridning och lutning som kameran har. */
  function rym(punkter: readonly Trippel[], yta: readonly number[], sida: Pick<Kamera, 'dx' | 'dy'>, varv = 5) {
    const [cx, cy] = [(yta[0] + yta[2]) / 2, (yta[1] + yta[3]) / 2]
    const hogstAv = (l: number[]) => l.reduce((a, b) => Math.max(a, b))
    const lagstAv = (l: number[]) => l.reduce((a, b) => Math.min(a, b))
    for (let i = 0; i < varv; i++) {
      raknaVy()
      const p = punkter.map((q) => paSkarmen(...q))
      const [px, py] = [p.map((q) => q[0]), p.map((q) => q[1])]
      const [minX, maxX, minY, maxY] = [lagstAv(px), hogstAv(px), lagstAv(py), hogstAv(py)]
      // Avståndet ändras samtidigt, och då flyttar sig allt utom kartans mitt lika mycket som det krymper eller växer.
      const k = Math.max((maxX - minX) / (yta[2] - yta[0]), (maxY - minY) / (yta[3] - yta[1]))
      const mal = markUnder((minX + maxX) / 2 - (cx - ((sida.dx + 1) / 2) * bredd) * k, (minY + maxY) / 2 - (cy - ((1 - sida.dy) / 2) * hojd) * k)
      if (mal) Object.assign(kam, { x: mal[0], z: mal[1], y: markhojd(...mal) })
      kam.av = klam(kam.av * k, 6, LANGST_KM)
    }
  }
  /**
   * Kameran som visar alla punkterna på den fria ytan. Kartan vrids bara om vägarna då syns större, eller om de annars
   * hamnar under rutan till höger om stället.
   */
  function passa(punkter: readonly Trippel[], stalle: Trippel): Kamera {
    const nu = { ...kam }
    const el = bubbla()
    const [vanster, topp, hoger, botten] = bubbelyta()
    const bredvid = !el && panel && !smal()
    const yta = [(bredvid ? panel![2] : vanster) + 36, topp + 44, hoger - (el ? el.offsetWidth + SPETS : 0) - 20, (bredvid ? hojd - 28 : botten) - 16]
    const [cx, cy] = [(yta[0] + yta[2]) / 2, (yta[1] + yta[3]) / 2]
    const sida = el ? { dx: (cx / bredd) * 2 - 1, dy: 1 - (cy / hojd) * 2 } : mitten()
    const [xs, zs] = [punkter.map((p) => p[0]), punkter.map((p) => p[2])]
    const mitt = [xs, zs].map((l) => (Math.min(...l) + Math.max(...l)) / 2)
    let bast = { pris: Infinity, kamera: nu }
    for (let i = platt ? 0 : -11; i <= (platt ? 0 : 12); i++) {
      const vridning = (i * Math.PI) / 12
      Object.assign(kam, { x: mitt[0], z: mitt[1], y: markhojd(mitt[0], mitt[1]), ...rakt({ vrid: nu.vrid + vridning, lut: 0.72 }), av: 70, ...sida })
      rym(punkter, yta, sida)
      raknaVy()
      const kvar = (Math.max(...punkter.map((p) => paSkarmen(...p)[0])) - paSkarmen(...stalle)[0]) / (yta[2] - yta[0])
      const pris = Math.log2(kam.av) + (el ? kvar * 1.5 : 0) + Math.abs(vridning) * 0.12
      if (pris < bast.pris) bast = { pris, kamera: { ...kam } }
    }
    Object.assign(kam, bast.kamera)
    raknaVy()
    if (el) bubbelavstand = Math.max(SPETS, yta[2] + 20 + SPETS - paSkarmen(...stalle)[0])
    Object.assign(kam, nu)
    return bast.kamera
  }
  /** Där numret kan stå: helst mitt på den del av vägen som de andra inte går, och annars så nära det som möjligt. */
  function nummerplatser(nr: number): Trippel[] {
    const glest = (delar: ReturnType<typeof remsan>[]) => delar.flatMap((d) => d.punkter.filter((_, i) => i % 15 === 0))
    const andra = forslagen.flatMap((delar, i) => (i === nr ? [] : glest(delar)))
    const punkter = glest(forslagen[nr]).map(([x, y, z]) => ({ plats: [x, y, z] as Trippel, langd: andra.reduce((l, a) => Math.min(l, Math.hypot(a[0] - x, a[2] - z)), 1e9) }))
    const langst = Math.max(...punkter.map((p) => p.langd))
    const egna = punkter.filter((p) => p.langd >= Math.min(1, langst * 0.6))
    const bast = egna[Math.floor(egna.length / 2)].plats
    const avstand = ([x, , z]: Trippel) => Math.hypot(x - bast[0], z - bast[2])
    return [egna, punkter.filter((p) => !egna.includes(p))].flatMap((l) => l.map((p) => p.plats).sort((a, b) => avstand(a) - avstand(b)))
  }
  function forslag(vagar: readonly (readonly (readonly Punkt[])[])[]) {
    slutaFolja()
    taBortForslag()
    if (!valtStalle || vagar.length === 0) return begar()
    forslagen = vagar.map((linjer) => linjer.map(remsan))
    gl.bindVertexArray(null)
    const natter = forslagen.flat().flatMap((d) => [d.punkter[0], d.punkter[d.punkter.length - 1]])
    for (const s of skyltar) s.iForslag = s.stalle !== null && natter.some(([a, , b]) => Math.hypot(a - s.x, b - s.z) < 0.8)
    forslagen.forEach((_, nr) => {
      const platser = nummerplatser(nr)
      skylt(String(nr + 1), 'forslag', platser[0][0], platser[0][2], { vidLeden: true, nr, platser })
      skyltar[skyltar.length - 1].el.classList.add(`nr${nr}`)
    })
    matt()
    visaForslagen()
  }
  /** Flyger så att alla förslagen syns. */
  function visaForslagen() {
    if (!valtStalle || !forslagen.length) return
    const [x, z] = plan(valtStalle.punkt)
    const stalle: Trippel = [x, markhojd(x, z), z]
    flygTill(passa([stalle, ...forslagen.flat().flatMap((d) => d.punkter.filter((_, i) => i % 25 === 0).map(([a, b, c]): Trippel => [a, b, c]))], stalle))
  }
  function valjForslag(nr: number | null) {
    valtForslag = nr
    for (const s of skyltar) if (s.nr !== undefined) s.el.classList.toggle('svag', nr !== null && s.nr !== nr)
    begar()
  }
  function visaStalle(stalle: Stalle3D) {
    slutaFolja()
    taBortForslag()
    ligger = false
    slappTopp()
    valtStalle = stalle
    for (const s of skyltar) s.viktig = null
    matt()
    const [x, z] = plan(stalle.punkt)
    const el = bubbla()
    bubbelavstand = SPETS
    // Stället och rutan till höger om det ligger tillsammans mitt på kartan.
    const sida = el ? { dx: klam((bredd - el.offsetWidth) / bredd - 1, -0.75, 0), dy: 0.05 } : mitten()
    // Går turen inte hit syns snart vägarna dit, och då behöver man inte flyga ända fram först.
    const av = stalle.dagar.length ? Math.min(kam.av, smal() ? 11 : 8) : Math.min(kam.av, 26)
    flygTill({ x, z, y: markhojd(x, z), av, lut: klam(kam.lut, 0.95, 1.2), ...sida })
  }
  function slappStalle() {
    slutaFolja()
    flyg = null
    taBortForslag()
    ligger = true
    valtStalle = null
    for (const s of skyltar) s.viktig = null
    begar()
  }
  /** På en telefon är ytan mellan rubriken och panelen liten, så där räknas kameran ut så att vägen fyller den. */
  function iRuta(p: readonly Dagsled['punkter'][number][], mal: Kamera): Kamera {
    if (!smal() && !platt) return mal
    const nu = { ...kam }
    Object.assign(kam, rakt(mal))
    const yta = bubbelyta()
    // På datorn ligger panelen till vänster, så där är hela höjden fri.
    const [vanster, topp, hoger, botten] = !smal() && panel ? [panel[2], 0, yta[2], hojd - 24] : yta
    // Överst får skylten plats ovanför stugan, och nederst parkeringen och hållplatsen under den.
    const under = ankomster.length && botten - topp > 220 ? 56 : 10
    rym(
      p.filter((_, i) => i % 20 === 0 || i === p.length - 1).map(([x, y, z]): Trippel => [x, y, z]),
      [vanster + 30, Math.min(topp + 70, botten - 110), hoger - 30, botten - under],
      mal,
    )
    const klar = { ...kam }
    Object.assign(kam, nu)
    return klar
  }
  function slappTopp() {
    soktTopp?.el.classList.remove('sokt')
    if (soktTopp) soktTopp.viktig = null
    soktTopp = null
  }
  function visaTopp(punkt: Punkt) {
    slutaFolja()
    taBortForslag()
    valtStalle = null
    ligger = false
    slappTopp()
    las()
    const [x, z] = plan(punkt)
    soktTopp = skyltar.filter((s) => s.sort === 'topp').reduce<Skylt | null>((b, s) => (b && Math.hypot(b.x - x, b.z - z) <= Math.hypot(s.x - x, s.z - z) ? b : s), null)
    for (const s of skyltar) s.viktig = null
    if (!soktTopp) return
    soktTopp.el.classList.add('sokt')
    flygTill({ x: soktTopp.x, y: soktTopp.y, z: soktTopp.z, av: 16, lut: 1.05, ...mitten() })
  }
  function visa(dag: number | null) {
    // På en långsam telefon hinner man peka i dagens kurva innan kartan har bytt till dagen.
    const kvar = pekadDag === dag ? pekad : null
    slutaFolja()
    pekad = kvar
    taBortForslag()
    vald = dag
    valtStalle = null
    slappTopp()
    ligger = false
    las()
    const sida = mitten()
    const d = dagar.find((x) => x.dag === dag)
    const p = (d ? [d] : dagar).flatMap((x) => x.punkter)
    const { vid, ...mitt } = utstrackning(p)
    const [forst, sist] = [p[0], p[p.length - 1]]
    if (d?.vila) flygTill({ ...mitt, ...sida, av: 9, lut: 1.1 })
    else if (d) {
      // Går dagen runt och slutar där den börjar finns ingen riktning att titta åt.
      const rikt = Math.hypot(forst[0] - sist[0], forst[2] - sist[2]) > 1 ? Math.atan2(forst[0] - sist[0], forst[2] - sist[2]) + 0.55 : kam.vrid
      flygTill(iRuta(p, { ...mitt, ...sida, av: vid * (smal() ? 2.9 : 1.8) + 4, lut: 1.13, vrid: rikt }))
    } else flygTill(iRuta(p, { ...mitt, ...sida, av: vid * (smal() ? 2.75 : 2.05) + 3, lut: vid > 50 ? 0.84 : 0.98, vrid: 0.42 }))
    for (const s of skyltar) s.viktig = null
  }

  function punktPa(d: Dagsled, km: number): Trippel {
    const p = d.punkter
    let [a, b] = [0, p.length - 1]
    while (b - a > 1) {
      const m = (a + b) >> 1
      if (p[m][3] < km) a = m
      else b = m
    }
    const t = klam((km - p[a][3]) / (p[b][3] - p[a][3] || 1), 0, 1)
    return [0, 1, 2].map((i) => p[a][i] + (p[b][i] - p[a][i]) * t) as Trippel
  }
  function slutaFolja() {
    pekad = null
    visaNatt(null)
    sikt.vrid = 0
    if (!gang) return
    gang = null
    onAndel(null, false)
    begar()
  }
  function pausa() {
    if (!gang || gang.paus) return
    gang.paus = true
    gang.fran = { ...kam }
    onAndel(gang.km / gang.dag.langd, true)
    begar()
  }
  function fortsatt() {
    if (!gang?.paus) return
    flyg = null
    const nu = ogonblicket()
    // Har man vridit eller zoomat under pausen fortsätter det så.
    if (kam.av !== gang.fran.av) satSikt({ zoom: kam.av / foljavstand() })
    if (!platt && (kam.vrid !== gang.fran.vrid || kam.lut !== gang.fran.lut)) satSikt({ vrid: vinkel(gang.riktning, kam.vrid), lut: kam.lut - FOLJ_LUT })
    Object.assign(gang, { paus: false, igang: false, start: nu - gang.km * MS_PER_KM, kamerastart: nu, fran: { ...kam } })
    begar()
  }
  function peka(dag: number, andel: number | null, flytta = false) {
    const d = dagar.find((x) => x.dag === dag && !x.vila)
    if (gang) {
      if (andel === null || gang.dag !== d) return
      gang.km = andel * d.langd
      gang.start = ogonblicket() - gang.km * MS_PER_KM
      gang.plats = punktPa(d, gang.km)
      if (andel < 1) visaNatt(null)
      onAndel(andel, gang.paus)
      if (gang.paus) flygTill({ x: gang.plats[0], y: gang.plats[1], z: gang.plats[2], ...mitten() })
      return begar()
    }
    pekad = d && andel !== null ? punktPa(d, andel * d.langd) : null
    pekadDag = dag
    if (pekad && flytta) {
      const [x, y, z] = pekad
      // Panelen har kanske ändrat höjd.
      las()
      flygTill({ x, y, z, av: Math.min(kam.av, smal() ? 11 : 8), lut: klam(kam.lut, 0.95, 1.2), ...mitten() })
    }
    begar()
  }
  function folj(dag: number, vidare: boolean) {
    const d = dagar.find((x) => x.dag === dag && !x.vila)
    if (!d) return
    flyg = null
    vald = dag
    valtStalle = null
    slappTopp()
    ligger = false
    taBortForslag()
    for (const s of skyltar) s.viktig = null
    pekad = null
    visaNatt(null)
    const nu = ogonblicket()
    gang = { dag: d, vidare, start: nu, kamerastart: nu, km: 0, paus: false, igang: false, fran: { ...kam }, plats: punktPa(d, 0), riktning: kam.vrid - hunnen.vrid }
    onAndel(0, false)
    onFoljer(dag)
    begar()
  }

  let forra = 0
  let trog = 0
  function steg(nu: number) {
    begard = 0
    if (stangd) return
    // Hinner telefonen inte med sänks skärpan i stället för att det hackar.
    const gick = nu - forra
    forra = nu
    if (gick < 400) {
      trog = gick > 42 ? trog + 1 : Math.max(0, trog - 1)
      if (trog > 10 && skala > 1) {
        skala = Math.max(1, skala * 0.75)
        trog = 0
      }
    }
    if (flyg) {
      const t = klam((nu - flyg.start) / FLYGTID_MS, 0, 1)
      for (const k of Object.keys(kam) as (keyof Kamera)[]) kam[k] = flyg.fran[k] + (flyg.till[k] - flyg.fran[k]) * mjuk(t)
      if (t === 1) flyg = null
      begar()
    }
    if (gang && !gang.paus) {
      const { dag: d, fran } = gang
      // Har man varit i en annan app fortsätter den där den var, och är telefonen mycket långsam går den bara saktare.
      if (gick > 400 && gang.igang) {
        gang.start += gick - 100
        gang.kamerastart += gick - 100
      }
      gang.igang = true
      const t = klam((nu - gang.start) / (d.langd * MS_PER_KM), 0, 1)
      const km = t * d.langd
      gang.km = km
      gang.plats = punktPa(d, km)
      // Blicken går längs vägen några kilometer fram, så att den inte rycker i varje krök.
      const [a, b] = [punktPa(d, Math.max(0, km - 1.6)), punktPa(d, Math.min(d.langd, km + 2.4))]
      // Blicken hinner ifatt det man har zoomat och vridit, och har man zoomat in tittar den närmare prickens plats.
      const ifatt = lugn ? 1 : 1 - 0.8 ** (Math.min(gick, 100) / 16.7)
      for (const k of ['zoom', 'vrid', 'lut'] as const) hunnen[k] += (sikt[k] - hunnen[k]) * ifatt
      const nara = Math.min(1, hunnen.zoom)
      const [x, y, z] = [0, 1, 2].map((i) => gang!.plats[i] + ((a[i] + b[i] - 2 * gang!.plats[i]) / 3) * nara)
      const mal = { x, y, z, lut: platt ? PLATT_LUT : FOLJ_LUT + hunnen.lut, av: foljavstand() * hunnen.zoom, ...mitten() }
      const e = lugn ? 1 : mjuk(klam((nu - gang.kamerastart) / 1800, 0, 1))
      for (const k of Object.keys(mal) as (keyof typeof mal)[]) kam[k] = fran[k] + (mal[k] - fran[k]) * e
      // Med "minska rörelse" vrider sig inte kartan.
      if (!lugn) gang.riktning += vinkel(gang.riktning, Math.atan2(a[0] - b[0], a[2] - b[2])) * (1 - 0.965 ** (Math.min(gick, 100) / 16.7))
      if (platt) kam.vrid += vinkel(kam.vrid, 0) * ifatt
      else kam.vrid = gang.riktning + hunnen.vrid
      onAndel(t, false)
      visaNatt(t === 1 ? d.dag : null)
      // Där man sover stannar den till innan nästa dag börjar.
      if (nu - gang.start >= d.langd * MS_PER_KM + (natter.has(d.dag) ? NATT_MS : 0)) {
        const nasta = gang.vidare ? dagar.slice(dagar.indexOf(d) + 1).find((x) => !x.vila) : undefined
        if (nasta) folj(nasta.dag, true)
        else slutaFolja()
      }
      begar()
    }
    rita()
  }
  function begar() {
    if (!begard && !stangd) begard = requestAnimationFrame(steg)
  }

  // Dra flyttar, som på den vanliga kartan. Höger knapp, skift eller ctrl vrider och lutar. Med två fingrar zoomar och vrider man,
  // och lutar när man drar båda uppåt eller neråt.
  const fingrar = new Map<number, [number, number]>()
  /** Där fingret sattes ner, så länge det kan bli ett tryck. */
  let tryck: [number, number] | null = null
  type Nyp = { langd: number; vinkel: number; x: number; y: number }
  let nyp: Nyp | null = null
  /** Det två fingrar gör, när det har visat sig. */
  let gest: { start: Nyp; sort: 'luta' | 'nyp' | null } | null = null
  /** Medan man följer leden vrider och zoomar man utan att den stannar. Ett tryck pausar, och då går det att flytta kartan. */
  const avbryt = () => {
    flyg = null
    pausa()
  }
  function grans() {
    kam.lut = platt ? PLATT_LUT : klam(kam.lut, 0.08, 1.36)
    if (platt) kam.vrid = 0
    kam.av = klam(kam.av, NARMAST_KM, LANGST_KM)
    kam.x = klam(kam.x, -BX / 2, BX / 2)
    kam.z = klam(kam.z, -BZ / 2, BZ / 2)
    // Mjukt, så att kartan inte hoppar när man drar den över berg och dalar.
    kam.y += (markhojd(kam.x, kam.z) - kam.y) * 0.2
    begar()
  }
  const iRutan = (x: number, y: number): [number, number] => {
    const r = duk.getBoundingClientRect()
    return [x - r.left, y - r.top]
  }
  /** Flyttar kartan så att marken under fingret följer med. */
  function flytta(fran: [number, number], till: [number, number]) {
    const [a, b] = [markUnder(...iRutan(...fran)), markUnder(...iRutan(...till))]
    if (!a || !b) return
    kam.x += klam(a[0] - b[0], -kam.av, kam.av)
    kam.z += klam(a[1] - b[1], -kam.av, kam.av)
  }
  /** Zoomar mot en punkt på skärmen, så att den ligger kvar. */
  function zoomaMot(faktor: number, x: number, y: number) {
    const mal = markUnder(...iRutan(x, y))
    const av = klam(kam.av * faktor, NARMAST_KM, LANGST_KM)
    const k = av / kam.av
    kam.av = av
    if (!mal) return
    kam.x = mal[0] + (kam.x - mal[0]) * k
    kam.z = mal[1] + (kam.z - mal[1]) * k
  }
  function ner(e: PointerEvent) {
    duk.setPointerCapture(e.pointerId)
    fingrar.set(e.pointerId, [e.clientX, e.clientY])
    tryck = fingrar.size === 1 && e.button === 0 ? [e.clientX, e.clientY] : null
    nyp = null
    gest = null
    if (!aker()) avbryt()
  }
  function dra(e: PointerEvent) {
    const f = fingrar.get(e.pointerId)
    if (!f) return
    const [dx, dy] = [e.clientX - f[0], e.clientY - f[1]]
    fingrar.set(e.pointerId, [e.clientX, e.clientY])
    if (fingrar.size === 1) {
      // Ett tryck darrar lite, och då ska kartan stå still.
      if (tryck && Math.hypot(e.clientX - tryck[0], e.clientY - tryck[1]) <= 5) return
      tryck = null
      // I 2D finns inget att vrida, så där pausar den och kartan följer med fingret.
      if (platt) pausa()
      if (aker()) satSikt({ vrid: sikt.vrid - dx * 0.006, lut: sikt.lut - dy * 0.005 })
      else if (e.buttons & 2 || e.shiftKey || e.ctrlKey) {
        kam.vrid -= dx * 0.006
        kam.lut -= dy * 0.005
      } else flytta(f, [e.clientX, e.clientY])
    } else {
      tryck = null
      const [a, b] = [...fingrar.values()]
      const nu = { langd: Math.hypot(a[0] - b[0], a[1] - b[1]), vinkel: Math.atan2(b[1] - a[1], b[0] - a[0]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }
      gest ??= { start: nu, sort: null }
      if (!gest.sort) {
        const { start } = gest
        const [lyft, nypt] = [Math.abs(nu.y - start.y), Math.max(Math.abs(nu.langd - start.langd), Math.abs(vinkel(start.vinkel, nu.vinkel)) * start.langd * 0.5)]
        if (Math.max(lyft, nypt, Math.abs(nu.x - start.x)) > 12) gest.sort = !platt && lyft > nypt * 1.5 && lyft > Math.abs(nu.x - start.x) ? 'luta' : 'nyp'
      } else if (nyp && gest.sort === 'luta') {
        if (aker()) satSikt({ lut: sikt.lut - (nu.y - nyp.y) * 0.006 })
        else kam.lut -= (nu.y - nyp.y) * 0.006
      } else if (nyp && aker()) {
        const dv = vinkel(nyp.vinkel, nu.vinkel)
        satSikt({ zoom: (sikt.zoom * nyp.langd) / Math.max(20, nu.langd), vrid: sikt.vrid + (Math.abs(dv) < 1 && !platt ? dv : 0) })
      } else if (nyp) {
        zoomaMot(nyp.langd / Math.max(20, nu.langd), nu.x, nu.y)
        const dv = vinkel(nyp.vinkel, nu.vinkel)
        if (Math.abs(dv) < 1 && !platt) kam.vrid += dv
        flytta([nyp.x, nyp.y], [nu.x, nu.y])
      }
      nyp = nu
    }
    if (aker()) return
    grans()
  }
  /** Stället vars hus eller skylt man tryckte på. */
  function stalleVid(x: number, y: number): Stalle3D | null {
    let bast: { stalle: Stalle3D; langd: number } | null = null
    for (const s of skyltar) {
      if (!s.stalle || (!s.storlek && s.el.style.visibility === 'hidden')) continue
      const [a, b, w] = paSkarmen(s.x, s.y + s.storlek * 0.5, s.z)
      if (w <= 0) continue
      const el = s.el.style.visibility === 'hidden' ? null : s.el.getBoundingClientRect()
      const r = duk.getBoundingClientRect()
      const paSkylten = el && x > el.left - r.left - 4 && x < el.right - r.left + 4 && y > el.top - r.top - 4 && y < el.bottom - r.top + 4
      const langd = paSkylten ? 0 : Math.hypot(a - x, b - y)
      if (langd < 26 && (!bast || langd < bast.langd)) bast = { stalle: s.stalle, langd }
    }
    return bast?.stalle ?? null
  }
  /** Förslaget vars väg eller nummer man tryckte på. Går flera samma väg byter man mellan dem med ett tryck till. */
  function forslagVid(x: number, y: number): number | null {
    let bast = { nr: null as number | null, langd: 24 }
    forslagen.forEach((delar, nr) => {
      const s = skyltar.find((k) => k.nr === nr)
      const [el, r] = [s?.el.getBoundingClientRect(), duk.getBoundingClientRect()]
      const paNumret = s?.el.style.visibility === 'visible' && el && Math.hypot(el.left + el.width / 2 - r.left - x, el.top + 16 - r.top - y) < 24
      let langd = paNumret ? -1 : Infinity
      for (const d of delar) {
        for (let i = 0; i < d.punkter.length; i += 2) {
          const [a, b, w] = paSkarmen(d.punkter[i][0], d.punkter[i][1], d.punkter[i][2])
          if (w > 0) langd = Math.min(langd, Math.hypot(a - x, b - y))
        }
      }
      if (nr === valtForslag) langd += 8
      if (langd < bast.langd) bast = { nr, langd }
    })
    return bast.nr
  }
  /** Dagen vars led går närmast ett tryck, eller null när man tryckte bredvid. */
  function dagVid(x: number, y: number): number | null {
    let bast = { dag: null as number | null, langd: 26 }
    for (const d of dagar) {
      if (d.vila) continue
      for (let i = 0; i < d.punkter.length; i += 2) {
        const [a, b, w] = paSkarmen(d.punkter[i][0], d.punkter[i][1], d.punkter[i][2])
        const langd = w > 0 ? Math.hypot(a - x, b - y) : Infinity
        if (langd < bast.langd) bast = { dag: d.dag, langd }
      }
    }
    return bast.dag
  }
  function slapp(e: PointerEvent) {
    fingrar.delete(e.pointerId)
    nyp = null
    gest = null
    if (e.type !== 'pointerup' || !tryck) return
    tryck = null
    if (aker()) return pausa()
    const [x, y] = iRutan(e.clientX, e.clientY)
    const stalle = stalleVid(x, y)
    const vag = stalle ? null : forslagVid(x, y)
    // Medan man jämför förslag byter ett tryck på turen inte dag, för då försvinner de.
    const dag = stalle || vag !== null || forslagen.length ? null : dagVid(x, y)
    if (stalle) {
      // Stugan är redan öppen, kanske med förslag som man jämför.
      if (stalle !== valtStalle) onStalle(stalle)
    } else if (vag !== null) onForslag(vag)
    else if (dag !== null && dag !== vald) onDag(dag)
    else onTom()
  }
  /** Två tryck på marken zoomar in dit. */
  function dubbel(e: MouseEvent) {
    const [x, y] = iRutan(e.clientX, e.clientY)
    const mal = stalleVid(x, y) ? null : markUnder(x, y)
    if (!mal) return
    pausa()
    const av = klam(kam.av * 0.5, NARMAST_KM, LANGST_KM)
    const k = av / kam.av
    const [nx, nz] = [klam(mal[0] + (kam.x - mal[0]) * k, -BX / 2, BX / 2), klam(mal[1] + (kam.z - mal[1]) * k, -BZ / 2, BZ / 2)]
    flygTill({ x: nx, z: nz, y: markhojd(nx, nz), av })
  }
  function hjul(e: WheelEvent) {
    e.preventDefault()
    const faktor = Math.exp(klam(e.deltaY, -60, 60) * 0.0025)
    if (aker()) return satSikt({ zoom: sikt.zoom * faktor })
    avbryt()
    zoomaMot(faktor, e.clientX, e.clientY)
    grans()
  }
  function tangent(e: KeyboardEvent) {
    const steg = (hoger: number, upp: number) => {
      if (platt) pausa()
      if (aker()) return satSikt({ vrid: sikt.vrid - hoger * 0.12, lut: sikt.lut - upp * 0.08 })
      if (e.shiftKey) {
        kam.vrid -= hoger * 0.12
        kam.lut -= upp * 0.08
        return
      }
      const [c, s, k] = [Math.cos(kam.vrid), Math.sin(kam.vrid), kam.av * 0.08]
      kam.x += (hoger * c - upp * s) * k
      kam.z += (-hoger * s - upp * c) * k
    }
    const gor = {
      ArrowLeft: () => steg(-1, 0),
      ArrowRight: () => steg(1, 0),
      ArrowUp: () => steg(0, 1),
      ArrowDown: () => steg(0, -1),
      '+': () => (aker() ? satSikt({ zoom: sikt.zoom * 0.85 }) : (kam.av *= 0.85)),
      '-': () => (aker() ? satSikt({ zoom: sikt.zoom / 0.85 }) : (kam.av /= 0.85)),
    }[e.key]
    if (!gor || e.ctrlKey || e.metaKey || e.altKey) return
    e.preventDefault()
    if (aker()) return void gor()
    avbryt()
    gor()
    grans()
  }
  const ingenMeny = (e: Event) => e.preventDefault()
  const tappad = (e: Event) => {
    e.preventDefault()
    if (stangd) return
    skarpbild.stang()
    stangAvSkarpt()
    onTappad()
  }
  duk.addEventListener('pointerdown', ner)
  duk.addEventListener('pointermove', dra)
  duk.addEventListener('pointerup', slapp)
  duk.addEventListener('pointercancel', slapp)
  duk.addEventListener('dblclick', dubbel)
  duk.addEventListener('wheel', hjul, { passive: false })
  duk.addEventListener('keydown', tangent)
  duk.addEventListener('contextmenu', ingenMeny)
  duk.addEventListener('webglcontextlost', tappad)
  const storlek = new ResizeObserver(() => {
    const forut = [bredd, hojd]
    matt()
    // När telefonen vrids ska förslagen fortfarande synas.
    if (Math.abs(bredd - forut[0]) > 80) visaForslagen()
  })
  storlek.observe(ruta)
  for (const e of hinder()) storlek.observe(e)
  matt()

  return {
    visa,
    visaStalle,
    visaTopp,
    slappStalle,
    forslag,
    valjForslag,
    folj,
    pausa,
    fortsatt,
    stanna: slutaFolja,
    peka,
    zooma(faktor) {
      if (aker()) return satSikt({ zoom: sikt.zoom * faktor })
      const mal = flyg ? flyg.till : kam
      const av = klam(mal.av * faktor, NARMAST_KM, LANGST_KM)
      pausa()
      flygTill({ ...mal, av })
    },
    norr() {
      const mal = flyg ? flyg.till : kam
      pausa()
      flygTill({ ...mal, vrid: 0 })
    },
    vrid() {
      if (aker()) return satSikt({ vrid: sikt.vrid + Math.PI / 4 })
      const mal = flyg ? flyg.till : kam
      pausa()
      flygTill({ ...mal, vrid: mal.vrid + Math.PI / 4 })
    },
    satellit(pa) {
      satellit = pa
      skyltlager.classList.toggle('satellit', pa)
      begar()
    },
    platt(pa) {
      if (platt === pa) return
      platt = pa
      // Från 2D lutar kartan igen, åt samma håll som när den ritas första gången.
      if (!gang || gang.paus) return flygTill({ lut: 0.95 })
      Object.assign(gang, { kamerastart: ogonblicket(), fran: { ...kam }, riktning: kam.vrid - hunnen.vrid })
    },
    farga() {
      farger = lasFarger()
      begar()
    },
    matt,
    stang() {
      stangd = true
      skarpbild.stang()
      cancelAnimationFrame(begard)
      storlek.disconnect()
      // Telefoner har ont om minne för grafik, så det lämnas tillbaka direkt.
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      duk.remove()
      skyltlager.remove()
    },
  }
}
