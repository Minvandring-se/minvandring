import { raknaTerrang, type Terranguppdrag } from '@/moduler/turer/hookar/raknaTerrang'

interface Jobb {
  uppdrag: Terranguppdrag
  klar: (bild: ImageData | null) => void
  fel: (fel: Error) => void
  avbrutet: boolean
}

/** Så många rutor räknas samtidigt, så att datorn eller telefonen har kraft kvar till resten. */
const FLEST = 3
const ko: Jobb[] = []
const lediga: Worker[] = []
let startade = 0
/** Falskt när webbläsaren inte kan räkna i bakgrunden. Då görs det på sidan. */
let kan = typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined'

const paSidan = (j: Jobb) => void raknaTerrang(j.uppdrag).then(j.klar, j.fel)

function ny(): Worker | null {
  if (startade >= Math.min(FLEST, Math.max(1, (navigator.hardwareConcurrency || 2) - 1))) return null
  const w = new Worker(new URL('./terrang.worker.ts', import.meta.url), { type: 'module' })
  startade++
  return w
}

function nasta() {
  while (ko.length > 0) {
    if (ko[0].avbrutet) {
      ko.shift()!.klar(null)
      continue
    }
    let w: Worker | null | undefined
    try {
      w = kan ? (lediga.pop() ?? ny()) : undefined
    } catch {
      kan = false
      continue
    }
    if (w === null) return
    const j = ko.shift()!
    if (!w) {
      paSidan(j)
      continue
    }
    const arbetare = w
    arbetare.onmessage = ({ data }: MessageEvent<{ bild?: ImageData; fel?: string }>) => {
      lediga.push(arbetare)
      if (data.bild) j.klar(data.bild)
      else j.fel(new Error(data.fel))
      nasta()
    }
    arbetare.onerror = () => {
      kan = false
      arbetare.terminate()
      paSidan(j)
      nasta()
    }
    arbetare.postMessage(j.uppdrag)
  }
}

/** Räknar ut en ruta i bakgrunden, i tur och ordning. bild blir null när rutan avbryts innan den har börjat. */
export function raknaIBakgrunden(uppdrag: Terranguppdrag): { bild: Promise<ImageData | null>; avbryt: () => void } {
  let jobb: Jobb
  const bild = new Promise<ImageData | null>((klar, fel) => {
    jobb = { uppdrag, klar, fel, avbrutet: false }
    ko.push(jobb)
  })
  nasta()
  return { bild, avbryt: () => (jobb.avbrutet = true) }
}
