import { arHojdfil, hojdfil, type Hojdfil } from '@/moduler/turer/logik/ledhojd'
import { arNatfil, type Natfil } from '@/moduler/turer/logik/lednat'
import { arLagerfil, arLagerindex, arLedlista, type Lagerfil, type Ledpost } from '@/moduler/turer/logik/kartlager'

// Filerna i public/osm. Varje fil hämtas en gång per sidladdning. Ett fel sparas inte, så att filen hämtas igen nästa
// gång kartan flyttas. En fil som saknas svarar med appens index.html, som inte går att läsa som JSON och blir ett fel.
const hamtade = new Map<string, Promise<unknown>>()

function hamta(fil: string): Promise<unknown> {
  const finns = hamtade.get(fil)
  if (finns) return finns
  const ny = fetch(`/osm/${fil}`).then((r) => {
    if (!r.ok) throw new Error(`Kartlagret svarade ${r.status}`)
    return r.json() as Promise<unknown>
  })
  hamtade.set(fil, ny)
  ny.catch(() => hamtade.delete(fil))
  return ny
}

/** Rutorna som finns. */
export async function hamtaRutor(): Promise<ReadonlySet<string>> {
  const index = await hamta('index.json')
  if (!arLagerindex(index)) throw new Error('Kartlagrets index har fel form')
  return new Set(index.rutor)
}

/** Lederna som går att söka på. */
export async function hamtaLeder(): Promise<Ledpost[]> {
  const lista = await hamta('leder.json')
  if (!arLedlista(lista)) throw new Error('Ledlistan har fel form')
  return lista.leder
}

/** En ruta, till exempel 18_136. */
export async function hamtaRuta(namn: string): Promise<Lagerfil> {
  const fil = await hamta(`rutor/${namn}.json`)
  if (!arLagerfil(fil)) throw new Error('Kartlagret har fel form')
  return fil
}

/** Höjderna och båtarna för lederna i en ruta. */
export async function hamtaNatfil(namn: string): Promise<Natfil> {
  const fil = await hamta(`nat/${namn}.json`)
  if (!arNatfil(fil)) throw new Error('Höjderna har fel form')
  return fil
}

/** Höjderna längs en led. Alla leder har inte höjder, och då blir det ett fel. */
export async function hamtaHojder(led: string): Promise<Hojdfil> {
  const fil = await hamta(`hojd/${hojdfil(led)}`)
  if (!arHojdfil(fil) || fil.led !== led) throw new Error('Höjderna har fel form')
  return fil
}
