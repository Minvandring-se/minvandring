import { ljusbild, sattIhop, type Rutfil, type Terrang3D, type Yta } from '@/moduler/turer/logik/terrang3d'

/** En del av kartan: filerna den sätts ihop av och dess mått. Går att skicka till en worker. */
export interface Bestallning {
  yta: Yta
  breddKm: number
  hojdKm: number
  hojder: Rutfil[]
  /** skala är bildpunkterna per höjdvärde. */
  bild: { skala: number; filer: Rutfil[] }
}
/** En del av kartan, färdig att läggas på grafikkortet. */
export interface Landskap {
  hojder: Float32Array<ArrayBuffer>
  /** Ljuset och vattnet, fyra byte per höjdvärde. */
  ljus: Uint8Array<ArrayBuffer>
  foto: ImageBitmap
}
/** Området runt turen och omlandet. */
export interface Kartan {
  omrade: Landskap
  omland: Landskap
}
type Fardig = Landskap & Terrang3D & { yta: Yta }

/** Öppet hav i omlandets bild, där det inte finns några rutor. */
const HAV = 'rgb(15 40 48)'

/** Hämtar en fil, och försöker en gång till om nätet hackar. */
export async function hamtaFil(adress: string, signal?: AbortSignal): Promise<Response> {
  const hamta = async () => {
    const svar = await fetch(adress, { signal })
    // En fil som saknas svarar med appens index.html.
    if (!svar.ok || svar.headers.get('content-type')?.includes('text/html')) throw new Error(`Kartrutan svarade ${svar.status}`)
    return svar
  }
  return hamta().catch((fel: unknown) => {
    if (signal?.aborted) throw fel
    return hamta()
  })
}

/** Packar upp gzip. Har servern redan packat upp filen används den som den är. */
export async function packaUpp(data: ArrayBuffer): Promise<Uint8Array> {
  const bytes = new Uint8Array(data)
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}

/** Hämtar rutorna till en yta och sätter ihop dem. grov ligger under, där det inte finns några rutor. */
async function byggYta({ yta, breddKm, hojdKm, hojder, bild }: Bestallning, signal?: AbortSignal, grov?: Promise<Fardig>): Promise<Fardig> {
  const { bredd, hojd } = yta
  const duk = new OffscreenCanvas(bredd * bild.skala, hojd * bild.skala)
  const rita = duk.getContext('2d', { alpha: false })
  if (!rita) throw new Error('Kartbilden gick inte att rita')
  const [rutor, bilder, under] = await Promise.all([
    Promise.all(hojder.map(async (r) => ({ ...r, bytes: await packaUpp(await (await hamtaFil(r.adress, signal)).arrayBuffer()) }))),
    Promise.all(bild.filer.map(async (r) => ({ ...r, ruta: await createImageBitmap(await (await hamtaFil(r.adress, signal)).blob()) }))),
    grov,
  ])
  rita.fillStyle = HAV
  rita.fillRect(0, 0, duk.width, duk.height)
  if (under) {
    const [a, b] = [yta.ram, under.yta.ram]
    const [px, py] = [under.foto.width / (b[2] - b[0]), under.foto.height / (b[3] - b[1])]
    rita.drawImage(under.foto, (a[0] - b[0]) * px, (b[3] - a[3]) * py, (a[2] - a[0]) * px, (a[3] - a[1]) * py, 0, 0, duk.width, duk.height)
  }
  for (const r of bilder) {
    rita.drawImage(r.ruta, r.x, r.y, r.bredd, r.hojd)
    r.ruta.close()
  }
  const terrang = sattIhop(yta, rutor, under && { ...under.yta, ...under })
  return { yta, ...terrang, ljus: ljusbild(terrang, bredd, hojd, breddKm, hojdKm), foto: duk.transferToImageBitmap() }
}

/** Området och omlandet. Körs i en worker, så att sidan går att använda under tiden. */
export async function byggKartan({ omrade, omland }: { omrade: Bestallning; omland: Bestallning }, signal?: AbortSignal): Promise<Kartan> {
  const ute = byggYta(omland, signal)
  const [inne, runt] = await Promise.all([byggYta(omrade, signal, ute), ute])
  const utan = ({ hojder, ljus, foto }: Fardig): Landskap => ({ hojder, ljus, foto })
  return { omrade: utan(inne), omland: utan(runt) }
}
