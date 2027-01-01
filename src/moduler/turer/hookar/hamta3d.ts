import { arNamn3D, OMLAND_RUTOR, packaUppTerrang, type Namn3D, type Omrade3D, type Terrang3D } from '@/moduler/turer/logik/kart3d'

/** Ett kartpaket, uppackat. */
export interface Paket3D extends Terrang3D, Namn3D {
  foto: ImageBitmap
  /** Landskapet utanför, grövre. */
  omland: Terrang3D & { foto: ImageBitmap }
}

async function hamta(nyckel: string, fil: string, signal: AbortSignal): Promise<Response> {
  const svar = await fetch(`/3d/${nyckel}/${fil}`, { signal })
  // En fil som saknas svarar med appens index.html.
  if (!svar.ok || svar.headers.get('content-type')?.includes('text/html')) throw new Error(`Kartpaketet svarade ${svar.status}`)
  return svar
}

/** Packar upp gzip. Har servern redan packat upp filen används den som den är. */
async function packaUpp(data: ArrayBuffer): Promise<Uint8Array> {
  const bytes = new Uint8Array(data)
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}

/** Hämtar höjderna, bilden och namnen för ett område. stor ger den skarpare bilden, för stora skärmar. */
export async function hamta3d(omrade: Omrade3D, stor: boolean, signal: AbortSignal): Promise<Paket3D> {
  const { nyckel, bredd, hojd } = omrade
  const hojder = (fil: string, b: number, h: number) =>
    hamta(nyckel, fil, signal)
      .then((r) => r.arrayBuffer())
      .then(packaUpp)
      .then((bytes) => packaUppTerrang(bytes, b, h))
  const bild = (fil: string) =>
    hamta(nyckel, fil, signal)
      .then((r) => r.blob())
      .then((b) => createImageBitmap(b))
  const [terrang, foto, utanfor, omlandsfoto, namn] = await Promise.all([
    hojder('hojder.bin', bredd, hojd),
    bild(stor ? 'mark-stor.webp' : 'mark.webp'),
    hojder('omland.bin', OMLAND_RUTOR, OMLAND_RUTOR),
    bild('omland.webp'),
    hamta(nyckel, 'namn.json', signal).then((r) => r.json() as Promise<unknown>),
  ])
  if (!arNamn3D(namn)) throw new Error('Namnen i kartpaketet har fel form')
  const { toppar, sjoar, broar, batar } = namn
  return { ...terrang, foto, omland: { ...utanfor, foto: omlandsfoto }, toppar, sjoar, broar, batar }
}
