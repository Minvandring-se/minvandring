import { arLagerfil, arLagerindex, type Lagerfil } from '@/moduler/turer/logik/kartlager'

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

/** En ruta, till exempel 18_136, eller översikten. */
export async function hamtaLagerfil(namn: string): Promise<Lagerfil> {
  const fil = await hamta(namn === 'oversikt' ? 'oversikt.json' : `rutor/${namn}.json`)
  if (!arLagerfil(fil)) throw new Error('Kartlagret har fel form')
  return fil
}
