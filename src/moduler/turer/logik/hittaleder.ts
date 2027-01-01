// Alla leder i Hitta: de handplockade förslagen först och sedan resten ur public/osm/hitta.json, som npm run hitta gör.
// Rena funktioner utan nät.
import { dagarFor, langdFor, LEDFORSLAG, type Landskap, type Langd, type Ledforslag } from '@/moduler/turer/logik/ledforslag'

/** En led i public/osm/hitta.json. */
export interface Hittapost {
  led: string
  landskap: Landskap
  /** Orterna vid ändarna, eller platsen den ligger vid. Saknas när kartan inte har något namn där. */
  vag?: string
  km: number
  hogst: number
  /** Går man runt börjar och slutar man på samma ställe. */
  runda?: true
  /** Höjdfilen har två varv av rundan, och kurvan i listan visar ett. */
  varv?: true
  lan: string[]
}

/** Vad man kan välja på i Hitta. Tomt är allt. */
export interface Hittaval {
  landskap: Landskap | ''
  langd: Langd | ''
  runda: boolean
  lan: string
}

export interface Hittaled extends Ledforslag {
  runda?: true
  varv?: true
  lan: string[]
}

export function arHittalista(v: unknown): v is { leder: Hittapost[] } {
  const l = (v as { leder?: unknown } | null)?.leder
  return Array.isArray(l) && l.every((p: Hittapost) => typeof p?.led === 'string' && typeof p.landskap === 'string' && Number.isFinite(p.km) && Number.isFinite(p.hogst) && Array.isArray(p.lan))
}

/** Förslagen med sina egna texter, kortast först, och sedan de andra lederna, kortast först. */
export function allaHittaleder(poster: readonly Hittapost[]): Hittaled[] {
  const efterNamn = new Map(poster.map((p) => [p.led, p]))
  const egna = new Set(LEDFORSLAG.map((l) => l.led))
  const kortast = (a: Ledforslag, b: Ledforslag) => dagarFor(a) - dagarFor(b)
  return [
    ...LEDFORSLAG.map((l) => {
      const post = efterNamn.get(l.led)
      return { ...l, lan: post?.lan ?? [], ...(post?.runda && { runda: true as const }) }
    }).sort(kortast),
    ...poster.filter((p) => !egna.has(p.led)).map((p) => ({ ...p, vag: p.vag ?? '' })).sort((a, b) => a.km - b.km),
  ]
}

export function filtreraLeder(leder: readonly Hittaled[], val: Hittaval): Hittaled[] {
  return leder.filter((l) => (!val.landskap || l.landskap === val.landskap) && (!val.langd || langdFor(l) === val.langd) && (!val.runda || l.runda) && (!val.lan || l.lan.includes(val.lan)))
}

/** Länen som har leder, i bokstavsordning. */
export const lanMedLeder = (leder: readonly Hittaled[]): string[] => [...new Set(leder.flatMap((l) => l.lan))].sort((a, b) => a.localeCompare(b, 'sv'))
