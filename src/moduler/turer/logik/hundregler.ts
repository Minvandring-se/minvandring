// Nationalparkerna i fjällen där hund är förbjuden större delen av året, så att appen säger till när en tur med hund går
// där. Reglerna är skrivna för hand från Naturvårdsverkets föreskrifter (NFS 2013:10, ändrad genom NFS 2023:15) och
// deras sida om hundar i naturen, kontrollerade 2027-01-01. Gränserna ligger i public/osm/hundparker.json.
import { avstandKm, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'
import { datumFor } from '@/moduler/turer/logik/stugtider'
import { uppraknade } from '@/lib/texter'

export interface Hundpark {
  namn: string
  /** Gränsen, och hålen i den. */
  ringar: Punkt[][]
}

/** I de här parkerna får en kopplad hund följa med hela året på Kungsleden. */
const KUNGSLEDEN_GAR_BRA = new Set(['Sarek', 'Stora Sjöfallet', 'Pieljekaise'])
/** Så långt måste en dag gå inne i parken. Gränsen är förenklad, så en led precis utanför ska inte räknas. */
const MINST_KM = 1

export const HUNDREGLER = {
  namn: 'Naturvårdsverket',
  adress: 'https://www.naturvardsverket.se/amnesomraden/allemansratten/sa-gor-vi-allemansratt/hundar-i-naturen/',
}

export function arHundparker(v: unknown): v is { parker: Hundpark[] } {
  const p = (v as { parker?: unknown } | null)?.parker
  return Array.isArray(p) && p.every((x: Partial<Hundpark> | null) => typeof x?.namn === 'string' && Array.isArray(x.ringar) && x.ringar.every((r) => Array.isArray(r) && r.length > 3))
}

function iParken([x, y]: Punkt, { ringar }: Hundpark): boolean {
  let inne = false
  for (const r of ringar) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [[ax, ay], [bx, by]] = [r[i], r[j]]
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inne = !inne
    }
  }
  return inne
}

/** Kopplad hund får följa med 1 januari till 30 april. Utan datum vet vi inte, och då säger vi till. */
const pavintern = (datum: string | null) => datum !== null && Number(datum.slice(5, 7)) <= 4

interface Gang {
  dag: number
  linje: readonly Punkt[]
  led: string | null | undefined
}

/** Parkerna där hunden inte får följa med, och vilka dagar ni går där. Tom när turen klarar sig. */
export function hundstopp(parker: readonly Hundpark[], gangar: readonly Gang[], avresa: string | null): { park: string; dagar: number[] }[] {
  return parker.flatMap((park) => {
    const dagar = gangar.filter(({ dag, linje, led }) => {
      if (pavintern(avresa && datumFor(avresa, dag)) || (KUNGSLEDEN_GAR_BRA.has(park.namn) && led?.startsWith('Kungsleden'))) return false
      let km = 0
      for (let i = 1; i < linje.length && km < MINST_KM; i++) if (iParken(linje[i], park)) km += avstandKm(linje[i - 1], linje[i])
      return km >= MINST_KM
    })
    return dagar.length ? [{ park: park.namn, dagar: [...new Set(dagar.map((d) => d.dag))] }] : []
  })
}

/** Turens dagar som hundstopp läser dem. */
export const gangarna = (linjer: readonly Dagslinje[]): Gang[] => linjer.filter((l) => !l.vila).map((l) => ({ dag: l.dag.dag, linje: l.linje, led: l.dag.etapp?.led }))

/** Till exempel "Hund får inte följa med genom Padjelanta (dagarna 4, 5 och 6).". */
export function hundtext(stopp: readonly { park: string; dagar: number[] }[]): string {
  const delar = stopp.map(({ park, dagar }) => `${park} (${dagar.length === 1 ? 'dag' : 'dagarna'} ${uppraknade(dagar.map(String))})`)
  return `Hund får inte följa med genom ${uppraknade(delar)}.`
}
