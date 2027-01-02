import { byggKartan, hamtaFil, type Bestallning, type Kartan, type Landskap } from '@/moduler/turer/hookar/bygg3d'
import { arNamn3D, slaIhopNamn, type Namn3D } from '@/moduler/turer/logik/kart3d'
import { bildfiler, hojdfiler, mattKm, namnfiler, vattenfiler, type Fonster, type Omrade3D } from '@/moduler/turer/logik/rutor3d'
import { tolkaVattendrag, type Vattendrag } from '@/moduler/turer/logik/vattendrag3d'

/** Kartan runt en tur, färdig att ritas. */
export interface Paket3D extends Landskap, Namn3D {
  /** Landskapet utanför, grövre. */
  omland: Landskap
  vattendrag: Vattendrag[]
}

/** Sätter ihop kartan i en worker. Går den inte att starta görs det på sidan i stället. */
function bygg(delar: Parameters<typeof byggKartan>[0], signal: AbortSignal): Promise<Kartan> {
  let arbetare: Worker
  try {
    arbetare = new Worker(new URL('./bygg3d.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    return byggKartan(delar, signal)
  }
  return new Promise<Kartan>((klar, fel) => {
    signal.addEventListener('abort', () => fel(signal.reason as Error), { once: true })
    arbetare.onmessage = ({ data }: MessageEvent<{ kartan?: Kartan; fel?: string }>) => (data.kartan ? klar(data.kartan) : fel(new Error(data.fel)))
    arbetare.onerror = () => byggKartan(delar, signal).then(klar, fel)
    arbetare.postMessage(delar)
  }).finally(() => arbetare.terminate())
}

/** Topparna, broarna och båtarna runt en tur, till kartan i 2D. */
export async function hamtaNamn3d(omrade: Omrade3D, signal: AbortSignal): Promise<Namn3D> {
  const namn = await Promise.all(namnfiler(omrade).map((adress) => hamtaFil(adress, signal).then((r) => r.json() as Promise<unknown>)))
  if (!namn.every(arNamn3D)) throw new Error('Namnen på kartan har fel form')
  return slaIhopNamn(namn, omrade.ram)
}

/** Hämtar rutorna och namnen runt en tur. skarp ger den skarpare bilden, för stora skärmar. */
export async function hamta3d(omrade: Omrade3D, skarp: boolean, signal: AbortSignal): Promise<Paket3D> {
  const bestall = (f: Fonster): Bestallning => {
    const { bredd, hojd } = mattKm(f, omrade)
    return { yta: { bredd: f.bredd, hojd: f.hojd, ram: f.ram }, breddKm: bredd, hojdKm: hojd, hojder: hojdfiler(f), bild: bildfiler(f, skarp) }
  }
  const [kartan, namn, vatten] = await Promise.all([
    bygg({ omrade: bestall(omrade), omland: bestall(omrade.omland) }, signal),
    hamtaNamn3d(omrade, signal),
    // Utan vattendragen går kartan fortfarande att använda.
    Promise.all(vattenfiler(omrade).map((adress) => hamtaFil(adress, signal).then(async (r) => tolkaVattendrag(await r.json())))).catch(() => []),
  ])
  return { ...kartan.omrade, omland: kartan.omland, vattendrag: vatten.flat(), ...namn }
}
