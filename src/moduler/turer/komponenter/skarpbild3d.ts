// Satellitbilden i full skärpa i Visa i 3D. Kartan öppnas med den vanliga bilden, och när man har valt satellitbild och zoomat in hämtas de skarpa
// rutorna runt det man tittar på. De har var sin plats i en enda bild på grafikkortet, så minnet växer aldrig.
import { hamtaFil } from '@/moduler/turer/hookar/bygg3d'
import { orkarSkarpt, SKARPRUTA, skarpaRutor, skarpnat, type Omrade3D, type Skarpruta } from '@/moduler/turer/logik/rutor3d'

/** Längre bort än så syns ingen skillnad. */
const SYNS_KM = 45
/** Så länge ska kartan vara stilla innan något hämtas, och så länge tonar en ruta fram. */
const STILLA_MS = 180
const TONA_MS = 350
const SAMTIDIGT = 3
const NIVAER = 5
/** Flest platser, samma tal som i skuggaren. */
const SKARPA_PLATSER = 20

/** Finns märket kvar när kartan öppnas tog minnet slut förra gången, och då används bara den vanliga bilden. */
const MARKE = 'minvandring.skarp3d'
const las = () => {
  try {
    return localStorage.getItem(MARKE)
  } catch {
    return null
  }
}
const markera = (visas: boolean) => {
  try {
    if (visas) localStorage.setItem(MARKE, 'visas')
    else localStorage.removeItem(MARKE)
  } catch {
    // Utan lagring minns telefonen inte att minnet tog slut.
  }
}
let avstangd = false
/** När telefonen har tagit tillbaka grafikminnet ritas kartan om med bara den vanliga bilden, tills sidan laddas om. */
export function stangAvSkarpt() {
  avstangd = true
}

function klarar(gl: WebGL2RenderingContext): boolean {
  if (avstangd || las()) return false
  const { deviceMemory, connection } = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } }
  return orkarSkarpt({ textur: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, minne: deviceMemory, sparar: connection?.saveData, nat: connection?.effectiveType })
}

interface Skarpbild {
  /** Hämtar rutorna runt en punkt på kartan, 0 till 1 från nordväst, när kartan har varit stilla en stund. */
  titta: (u: number, v: number, avstand: number) => void
  /** Skickar läget till skuggaren. Säger true så länge något tonar fram. */
  satt: (u: (namn: string) => WebGLUniformLocation | null) => boolean
  stang: () => void
}

export function skapaSkarpbild(gl: WebGL2RenderingContext, enhet: number, omrade: Omrade3D, { liten, lugn, skarphet, begar }: { liten: boolean; lugn: boolean; skarphet: EXT_texture_filter_anisotropic | null; begar: () => void }): Skarpbild {
  const antal: [number, number] = liten ? [3, 3] : [5, 4]
  const nat = skarpnat(omrade)
  /** Rutan på varje plats, och när den kom. */
  const platser: ({ x: number; y: number; kom: number } | null)[] = Array.from({ length: antal[0] * antal[1] }, () => null)
  const plats = (r: { x: number; y: number }) => (r.x % antal[0]) + (r.y % antal[1]) * antal[0]
  const finns = (r: Skarpruta) => platser[plats(r)]?.x === r.x && platser[plats(r)]?.y === r.y
  const pagar = new Map<string, AbortController>()
  const missade = new Set<string>()
  const pa = klarar(gl)
  const lagen = new Float32Array(SKARPA_PLATSER * 3).fill(-1)
  let bild: WebGLTexture | null = null
  let vill: Skarpruta[] = []
  let forra = ''
  let klocka = 0
  let stangd = false

  // Byter man app kan telefonen stänga sidan utan att något är fel.
  const syns = () => bild && markera(!document.hidden)
  const lamna = () => bild && markera(false)
  document.addEventListener('visibilitychange', syns)
  window.addEventListener('pagehide', lamna)

  /** En tom bild tills det första kommer, eftersom skuggaren alltid läser den. */
  function gorBild(bredd: number, hojd: number, nivaer: number) {
    gl.activeTexture(gl.TEXTURE0 + enhet)
    const ny = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, ny)
    gl.texStorage2D(gl.TEXTURE_2D, nivaer, gl.RGBA8, bredd, hojd)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, nivaer > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
    if (skarphet) gl.texParameterf(gl.TEXTURE_2D, skarphet.TEXTURE_MAX_ANISOTROPY_EXT, liten ? 4 : 8)
    return ny
  }
  const tom = gorBild(1, 1, 1)

  function lagg(r: Skarpruta, ruta: ImageBitmap) {
    if (!bild) {
      gl.deleteTexture(tom)
      bild = gorBild(antal[0] * SKARPRUTA.bredd, antal[1] * SKARPRUTA.hojd, NIVAER)
      syns()
    }
    gl.activeTexture(gl.TEXTURE0 + enhet)
    gl.bindTexture(gl.TEXTURE_2D, bild)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, (r.x % antal[0]) * SKARPRUTA.bredd, (r.y % antal[1]) * SKARPRUTA.hojd, gl.RGBA, gl.UNSIGNED_BYTE, ruta)
    gl.generateMipmap(gl.TEXTURE_2D)
    platser[plats(r)] = { x: r.x, y: r.y, kom: performance.now() }
    begar()
  }

  function hamta() {
    for (const r of vill) {
      if (pagar.size >= SAMTIDIGT) return
      if (finns(r) || pagar.has(r.adress) || missade.has(r.adress)) continue
      const avbryt = new AbortController()
      pagar.set(r.adress, avbryt)
      hamtaFil(r.adress, avbryt.signal)
        .then((svar) => svar.blob())
        .then((blob) => createImageBitmap(blob))
        .then((ruta) => {
          if (!stangd && vill.some((v) => v.adress === r.adress)) lagg(r, ruta)
          ruta.close()
        })
        // Utan den skarpa rutan ligger den vanliga bilden kvar.
        .catch(() => !avbryt.signal.aborted && missade.add(r.adress))
        .finally(() => {
          pagar.delete(r.adress)
          if (!stangd) hamta()
        })
    }
  }

  return {
    titta(u, v, avstand) {
      if (!pa || avstand > SYNS_KM) return
      const nya = skarpaRutor(omrade, [u, v], antal)
      const vilka = nya.map((r) => r.adress).join()
      if (vilka === forra) return
      forra = vilka
      clearTimeout(klocka)
      klocka = window.setTimeout(() => {
        vill = nya
        for (const [adress, avbryt] of pagar) if (!nya.some((r) => r.adress === adress)) avbryt.abort()
        hamta()
      }, STILLA_MS)
    },
    satt(u) {
      const nu = performance.now()
      let tonar = false
      for (const [i, p] of platser.entries()) {
        const syns = p ? (lugn ? 1 : Math.min(1, (nu - p.kom) / TONA_MS)) : 0
        if (p && syns < 1) tonar = true
        lagen.set(p ? [p.x, p.y, syns] : [-1, -1, 0], i * 3)
      }
      gl.uniform1i(u('skarp'), enhet)
      gl.uniform2f(u('skarpantal'), ...antal)
      gl.uniform4f(u('skarpnat'), ...nat.start, ...nat.matt)
      gl.uniform3fv(u('skarpa'), lagen)
      return tonar
    },
    stang() {
      stangd = true
      clearTimeout(klocka)
      for (const avbryt of pagar.values()) avbryt.abort()
      document.removeEventListener('visibilitychange', syns)
      window.removeEventListener('pagehide', lamna)
      lamna()
    },
  }
}
