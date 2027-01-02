import { arAnslutningsfil, type Anslutningsfil } from '@/moduler/turer/logik/anslutning'
import { arHojdfil, hojdfil, type Hojdfil } from '@/moduler/turer/logik/ledhojd'
import { arHundparker, type Hundpark } from '@/moduler/turer/logik/hundregler'
import { arNatfil, type Natfil } from '@/moduler/turer/logik/lednat'
import { arAndar, arKartnamn, arOrtlista, arPlatslista, type Kartnamn, type Namnpost, type Platspost } from '@/moduler/turer/logik/platsnamn'
import type { Andnamn } from '@/moduler/turer/logik/ledplan'
import { arHittalista, type Hittapost } from '@/moduler/turer/logik/hittaleder'
import { forslagMedEgnaStugor, rutaMedEgnaStugor } from '@/moduler/turer/logik/egnastugor'
import { arEtappfil, type Etappfil } from '@/moduler/turer/logik/ledetapper'
import { arLedstallen, type Ledstallen } from '@/moduler/turer/logik/strackor'
import { rutfil } from '@/moduler/turer/logik/ledvag'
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

async function hamtaLedlista(fil: string): Promise<Ledpost[]> {
  const lista = await hamta(fil)
  if (!arLedlista(lista)) throw new Error('Ledlistan har fel form')
  return lista.leder
}

/** Lederna som går att söka på, de långa först och sedan de lokala. Går de lokala inte att hämta fungerar resten ändå. */
export async function hamtaLeder(): Promise<Ledpost[]> {
  const [langa, lokala] = await Promise.all([hamtaLedlista('leder.json'), hamtaLedlista('slingor.json').catch(() => [])])
  return [...langa, ...lokala]
}

/** Alla svenska leder som visas i Hitta. */
export async function hamtaHittaleder(): Promise<Hittapost[]> {
  const lista = await hamta('hitta.json')
  if (!arHittalista(lista)) throw new Error('Listan till Hitta har fel form')
  return lista.leder
}

/** Ställena längs lederna, för sökningen mellan två stugor. */
export async function hamtaLedstallen(): Promise<Ledstallen> {
  const fil = await hamta('ledstallen.json')
  if (!arLedstallen(fil)) throw new Error('Ställena längs lederna har fel form')
  return fil
}

/** Ledernas egna etapper. */
export async function hamtaLedetapper(): Promise<Etappfil> {
  const fil = await hamta('etapper.json')
  if (!arEtappfil(fil)) throw new Error('Etapperna har fel form')
  return fil
}

/** En ruta, till exempel 18_136, eller filen med en lokal led. */
export async function hamtaRuta(namn: string): Promise<Lagerfil> {
  const fil = await hamta(rutfil(namn))
  if (!arLagerfil(fil)) throw new Error('Kartlagret har fel form')
  return rutaMedEgnaStugor(namn, fil)
}

/** Vägarna, parkeringarna och hållplatserna i en ruta. De små vägarna ligger i <ruta>-sma. */
export async function hamtaAnslutning(namn: string): Promise<Anslutningsfil> {
  const fil = await hamta(`anslutning/${namn}.json`)
  if (!arAnslutningsfil(fil)) throw new Error('Vägarna har fel form')
  return fil
}

/** Höjderna och båtarna för lederna i en ruta. */
export async function hamtaNatfil(namn: string): Promise<Natfil> {
  const fil = await hamta(`nat/${namn}.json`)
  if (!arNatfil(fil)) throw new Error('Höjderna har fel form')
  return fil
}

/** Gränserna för nationalparkerna där hund är förbjuden större delen av året. */
export async function hamtaHundparker(): Promise<Hundpark[]> {
  const fil = await hamta('hundparker.json')
  if (!arHundparker(fil)) throw new Error('Nationalparkerna har fel form')
  return fil.parker
}

/** Höjderna längs en led. Alla leder har inte höjder, och då blir det ett fel. */
export async function hamtaHojder(led: string): Promise<Hojdfil> {
  const fil = await hamta(`hojd/${hojdfil(led)}`)
  if (!arHojdfil(fil) || fil.led !== led) throw new Error('Höjderna har fel form')
  return fil
}

/** Platserna man får förslag på när man skriver var en dag börjar och slutar. */
export async function hamtaPlatser(): Promise<Platspost[]> {
  const lista = await hamta('namn/platser.json')
  if (!arPlatslista(lista)) throw new Error('Platslistan har fel form')
  return forslagMedEgnaStugor(lista.platser)
}

/** Orterna vid en leds ändar. Tomt när ingen ort ligger där. De lokala lederna har sina orter i listan. */
export async function hamtaAndnamn({ namn: led, andar }: Ledpost): Promise<Andnamn[]> {
  if (andar) return andar.map(([namn, lng, lat]) => ({ namn, punkt: [lng, lat] }))
  const fil = await hamta('namn/andar.json')
  if (!arAndar(fil)) throw new Error('Ändarna har fel form')
  return Object.hasOwn(fil.andar, led) ? fil.andar[led].map(([namn, lng, lat]) => ({ namn, punkt: [lng, lat] })) : []
}

/** Städerna och byarna i hela landet, för kartan när man har zoomat ut. */
export async function hamtaOrter(): Promise<Namnpost[]> {
  const fil = await hamta('namn/orter.json')
  if (!arOrtlista(fil)) throw new Error('Orterna har fel form')
  return fil.orter
}

/** Sjöarna, topparna och orterna i en ruta. Rutor i havet har inga namn, och då blir det ett fel. */
export async function hamtaKartnamn(ruta: string): Promise<Kartnamn> {
  const fil = await hamta(`namn/karta/${ruta}.json`)
  if (!arKartnamn(fil)) throw new Error('Kartnamnen har fel form')
  return fil
}
