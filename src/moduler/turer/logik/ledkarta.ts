// Hela leden på kartan innan turen finns, i Ny tur: linjerna och namnen på ändarna. Rena funktioner utan karta och nät.
import type { Dagslinje, Punkt } from '@/moduler/turer/logik/karta'
import { LEDFORSLAG } from '@/moduler/turer/logik/ledforslag'
import { bitAvPlan, strackKm, type Ledplan, type Stracka } from '@/moduler/turer/logik/ledplan'

/** En ände på leden. text saknas när orten inte har något namn. */
export interface Ledande {
  punkt: Punkt
  text: string | null
}

export interface Ledkarta {
  linjer: Dagslinje[]
  andar: Ledande[]
  /** Hur långt man går. Saknas när leden har flera vägar. */
  km: number | null
}

/** Linjerna som de dagar kartan ritar, utan någon etapp. */
const somLinjer = (delar: readonly Punkt[][]): Dagslinje[] => delar.map((linje, i) => ({ dag: { dag: i + 1, etapp: null, efterTuren: false }, linje, efterLed: true }))

/** Ändarnas namn ur ledförslaget ("Skatås till Hindås"), som är kortare än namnen i kartan. Samma håll som kartdatan. */
function namnUrForslaget(led: string): string[] | null {
  const namn = LEDFORSLAG.find((l) => l.led === led)?.vag.split(' till ')
  return namn?.length === 2 ? namn : null
}

/** En led med en väg från ände till ände, eller ett varv av en runda. */
export function kartaUrPlan(plan: Ledplan): Ledkarta {
  const { varv } = plan
  if (varv) {
    const start = plan.stallen.find((s) => s.sort === 'ande')
    const i = start ? plan.pos.findIndex((p) => p >= start.pos) : -1
    return {
      linjer: somLinjer([plan.linje.slice(0, Math.ceil(plan.linje.length / 2))]),
      andar: start && i >= 0 ? [{ punkt: plan.linje[i], text: start.ort }] : [],
      km: varv,
    }
  }
  const forslag = namnUrForslaget(plan.led)
  const egna = plan.stallen.filter((s) => s.sort === 'ande').map((s) => (/^Ledens .+ ände$/.test(s.ort) ? null : s.ort))
  const [borjan, slut] = forslag ? (plan.vand ? forslag.toReversed() : forslag) : egna
  return {
    linjer: somLinjer([plan.linje]),
    andar: [
      { punkt: plan.linje[0], text: borjan ?? null },
      { punkt: plan.linje[plan.linje.length - 1], text: slut ?? null },
    ],
    km: plan.gangKm(plan.slut),
  }
}

/** En del av en led, från ett ställe till ett annat. */
export function kartaForDel(plan: Ledplan, stracka: Stracka): Ledkarta {
  const { linje } = bitAvPlan(plan, stracka.start.pos, stracka.slut.pos)
  return {
    linjer: somLinjer([linje]),
    andar: [
      { punkt: linje[0], text: stracka.start.ort },
      { punkt: linje[linje.length - 1], text: stracka.slut.ort },
    ],
    km: strackKm(stracka),
  }
}

/** En led med flera vägar visas som den ligger i kartan, utan ändar. */
export const kartaUrDelar = (delar: readonly Punkt[][]): Ledkarta => ({ linjer: somLinjer(delar.filter((d) => d.length > 1)), andar: [], km: null })
