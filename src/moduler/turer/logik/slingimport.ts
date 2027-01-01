// Väljer ut och namnger de lokala lederna till public/osm/slingor. Används bara av scripts/slingor.mjs och testerna,
// aldrig i webbläsaren. Hur de görs står i docs/kartlager.md.
import { avstandKm, type Punkt } from '@/moduler/turer/logik/karta'
import type { Filplats } from '@/moduler/turer/logik/kartlager'
import type { Hittapost } from '@/moduler/turer/logik/hittaleder'
import type { Stracka } from '@/moduler/turer/logik/ledplan'
import { MAX_FRAN_LEDEN_KM, type Ledvag } from '@/moduler/turer/logik/ledvag'

/** Kortare än så här är en promenad och ingen tur. De korta leder som ska med ändå står i KORTA i scripts/osm/slingor.py. */
export const MINSTA_KM = 3.5

/**
 * De som ska med. En led som består av andra leder går före sina delar: går den att planera behövs inte delarna. Gör den
 * inte det finns den inte i listan, och då är det delarna som blir egna leder. far är alla leder den ingår i.
 */
export function valjSlingor(leder: readonly { id: number; far: readonly number[]; km: number; kort?: boolean }[]): Set<number> {
  const langa = leder.filter((l) => l.kort || l.km >= MINSTA_KM)
  const finns = new Set(langa.map((l) => l.id))
  return new Set(langa.filter((l) => !l.far.some((f) => finns.has(f))).map((l) => l.id))
}

/** Platserna så nära leden att de hör till den. En toalett eller en vattenkran är inget ställe leden heter efter. */
export function platserIntill(linjer: readonly (readonly Punkt[])[], platser: readonly Filplats[]): Filplats[] {
  const punkter = linjer.flat()
  return platser.filter(([sort, lng, lat]) => {
    if (sort === 'toalett' || sort === 'vatten') return false
    const p: Punkt = [lng / 1e5, lat / 1e5]
    return punkter.some((q) => Math.abs(q[1] - p[1]) < 0.01 && avstandKm(p, q) <= MAX_FRAN_LEDEN_KM)
  })
}

export type Ande = [namn: string, lng: number, lat: number]

/** Så långt från en ände får orten ligga som den heter efter. */
const MAX_ORT_KM = 2

const avrunda = (x: number) => Math.round(x * 1e5) / 1e5

/**
 * Namnen på ledens ändar, efter den närmaste orten. En runda har ett ställe, där den går närmast orten eller
 * platsen den heter efter. Punkterna ligger på leden.
 */
export function andarFor(vag: Ledvag, orter: readonly Ande[], plats: string): Ande[] {
  const narmast = (p: Punkt) =>
    orter.map(([namn, lng, lat]) => ({ namn, km: avstandKm(p, [lng, lat]) })).sort((a, b) => a.km - b.km)[0] as { namn: string; km: number } | undefined
  if (!vag.varv) {
    return [vag.linje[0], vag.linje[vag.linje.length - 1]].flatMap((p) => {
      const ort = narmast(p)
      return ort && ort.km <= MAX_ORT_KM ? [[ort.namn, avrunda(p[0]), avrunda(p[1])] satisfies Ande] : []
    })
  }
  let bast = { namn: plats, km: Infinity, punkt: vag.linje[0] }
  for (const punkt of vag.linje) {
    const ort = narmast(punkt)
    if (ort && ort.km <= MAX_ORT_KM && ort.km < bast.km) bast = { ...ort, punkt }
  }
  return [[bast.namn, avrunda(bast.punkt[0]), avrunda(bast.punkt[1])]]
}

/** Så nära varandra ligger ändarna på en led där man börjar och slutar på samma ställe. */
const SAMMA_STALLE_KM = 0.5
/** Norr om Dalarna räknas en led som når så här högt som fjäll. */
const FJALL_M = 650
const FJALL_LAT = 61

const arRunda = (vag: Ledvag) => !!vag.varv || (vag.glapp.length === 0 && avstandKm(vag.linje[0], vag.linje[vag.linje.length - 1]) <= SAMMA_STALLE_KM)

/** En led i listan till Hitta. */
export function hittapost(l: { led: string; vag: Ledvag; stracka: Stracka; hojder: readonly number[]; lan: string[]; vid?: string; kust: boolean }): Hittapost {
  const hogst = Math.max(...l.hojder)
  const runda = arRunda(l.vag)
  const fjall = hogst >= FJALL_M && l.vag.linje.some(([, lat]) => lat >= FJALL_LAT)
  const egen = (ort: string) => !/^Ledens /.test(ort)
  const { start, slut } = l.stracka
  const plats = l.vid && !l.led.includes(l.vid) ? `vid ${l.vid}` : l.vid ? '' : egen(start.ort) ? `från ${start.ort}` : ''
  const vag = runda ? `En runda ${plats}`.trim() : egen(start.ort) && egen(slut.ort) && start.ort !== slut.ort ? `${start.ort} till ${slut.ort}` : plats.replace(/^vid/, 'Vid').replace(/^från/, 'Från')
  return {
    led: l.led,
    landskap: fjall ? 'fjall' : l.kust ? 'kust' : 'skog',
    ...(vag && { vag }),
    km: Math.round(l.vag.varv ?? l.vag.langd),
    hogst,
    ...(runda && { runda }),
    ...(l.vag.varv && { varv: true as const }),
    lan: l.lan,
  }
}
