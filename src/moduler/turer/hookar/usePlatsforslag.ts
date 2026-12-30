import { useEffect, useMemo, useState } from 'react'
import { dagarnasLeder, hamtaNat } from '@/moduler/turer/hookar/useLedplan'
import { hamtaLeder, hamtaPlatser } from '@/moduler/turer/hookar/hamtaKartlager'
import type { Vagval } from '@/moduler/turer/logik/dagval'
import { MAX_DAG_KM } from '@/moduler/turer/logik/bytstuga'
import type { Etappdag } from '@/moduler/turer/logik/etapper'
import { avstandKm, type Dagslinje, type Punkt } from '@/moduler/turer/logik/karta'
import { avstandFran, platsMedNamn, platsVid, vagMellan, type Nat, type Natplats, type Vag } from '@/moduler/turer/logik/lednat'
import { platsSomHeter, sokPlatsnamn, tolkaPlats, type Platsnamn, type Platspost } from '@/moduler/turer/logik/platsnamn'
import { allaOrdFinns } from '@/lib/sok'

/** Så många förslag visas på en gång. */
const FLEST = 6
/** Dagen man helst får förslag på när man inte har skrivit något än, i km. */
const LAGOM_KM = 15

export interface Platsforslag extends Platsnamn {
  /** Vägen dit längs lederna, när det finns en. */
  vag: Vag | null
}

export interface Dagforslag {
  fran: Platsforslag[]
  till: Platsforslag[]
  /** Vägen mellan platserna som står i fälten, eller null när kartan inte har någon. */
  vag: Vag | null
  /** Platserna finns, men vägen letas fortfarande fram. */
  laddar: boolean
  /** Det som behövs för att spara vägen. null när Från inte finns på kartan. */
  val: Vagval | null
}

const lika = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * Förslagen medan man skriver var en dag börjar och slutar. Till visar först det man når längs lederna från Från, med
 * km, och sedan andra platser med namnet. Har man skrivit en egen plats, till exempel en privat stuga, ger den inget
 * förslag och då skriver man kilometrarna själv.
 */
export function usePlatsforslag(dagar: readonly Etappdag[], linjer: readonly Dagslinje[], dag: number, falt: { fran: string; till: string }): Dagforslag {
  const [platser, setPlatser] = useState<readonly Platspost[]>([])
  useEffect(() => {
    let aktuell = true
    hamtaPlatser().then(
      (p) => aktuell && setPlatser(p),
      () => {},
    )
    return () => {
      aktuell = false
    }
  }, [])

  // Ett ställe i turen, för att välja rätt när flera platser heter likadant.
  const nara = useMemo((): Punkt | null => {
    const narmast = [...linjer].sort((a, b) => Math.abs(a.dag.dag - dag) - Math.abs(b.dag.dag - dag))[0]
    return narmast ? (narmast.dag.dag < dag ? narmast.linje[narmast.linje.length - 1] : narmast.linje[0]) : null
  }, [linjer, dag])

  // Där dagen börjar: dagens egen linje, förra dagens slut eller platsen på kartan.
  const fran = useMemo((): Platsnamn | null => {
    if (!falt.fran.trim()) return null
    const egen = linjer.find((l) => l.dag.dag === dag && l.dag.etapp?.fran && lika(l.dag.etapp.fran, falt.fran))
    const forra = linjer.find((l) => l.dag.dag === dag - 1 && l.dag.etapp?.till && lika(l.dag.etapp.till, falt.fran))
    const punkt = egen?.linje[0] ?? forra?.linje[forra.linje.length - 1]
    return punkt ? { ort: falt.fran.trim(), namn: falt.fran.trim(), typ: 'ort', punkt } : platsSomHeter(platser, falt.fran, nara)
  }, [linjer, dag, falt.fran, platser, nara])

  const leder = dagarnasLeder(dagar).join('\n')
  const nyckel = fran ? `${fran.ort}|${fran.punkt.join()}|${leder}` : ''
  const [hamtat, setHamtat] = useState<{ nyckel: string; nat: Nat | null; kanda: ReadonlySet<string> } | null>(null)
  useEffect(() => {
    if (!nyckel || !fran) return
    let aktuell = true
    Promise.all([hamtaNat([fran.punkt], leder ? leder.split('\n') : []), hamtaLeder()]).then(
      ([nat, alla]) => aktuell && setHamtat({ nyckel, nat, kanda: new Set(alla.map((l) => l.namn)) }),
      () => aktuell && setHamtat({ nyckel, nat: null, kanda: new Set() }),
    )
    return () => {
      aktuell = false
    }
    // fran ligger i nyckeln.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [nyckel, leder])
  const nat = hamtat?.nyckel === nyckel ? hamtat.nat : null

  /** Allt man når på en dag, närmast en lagom dag först. */
  const nabara = useMemo(() => {
    if (!nat || !fran) return null
    const start = franI(nat, fran)
    const avstand = avstandFran(nat, start, MAX_DAG_KM + 10)
    const extra = platser
      .map(tolkaPlats)
      .filter((p) => p.typ !== 'stuga' && avstandKm(p.punkt, fran.punkt) <= MAX_DAG_KM && !nat.platser.some((n) => lika(n.ort, p.ort) && avstandKm(n.punkt, p.punkt) < 3))
      .map((p) => ({ typ: p.typ, plats: platsVid(nat, p.ort, p.punkt, p.namn) }))
    const kart = nat.platser.map((plats) => ({ typ: plats.sort === 'ande' ? ('ort' as const) : plats.sort, plats }))
    const ut = [...kart, ...extra].flatMap(({ typ, plats }): Platsforslag[] => {
      if (lika(plats.ort, fran.ort) || avstandKm(plats.punkt, fran.punkt) > MAX_DAG_KM) return []
      const vag = vagMellan(nat, start, plats, avstand)
      return vag && vag.langd >= 1 && vag.langd <= MAX_DAG_KM ? [{ ort: plats.ort, namn: plats.namn, typ, punkt: plats.punkt, vag }] : []
    })
    return { start, avstand, val: ut.sort((a, b) => Math.abs(a.vag!.langd - LAGOM_KM) - Math.abs(b.vag!.langd - LAGOM_KM)) }
  }, [nat, fran, platser])

  const till = useMemo(() => {
    // Har man inte ändrat fältet visas det man kan byta till.
    const text = lika(falt.till, dagar.find((d) => d.dag === dag)?.etapp?.till ?? '') ? '' : falt.till.trim()
    const langs = (nabara?.val ?? []).filter((v) => !text || allaOrdFinns(`${v.ort} ${v.namn}`, text))
    // Utan text föreslås stugor före tältplatser och orter.
    const forst = text ? langs : [...langs.filter((v) => v.typ === 'stuga'), ...langs.filter((v) => v.typ !== 'stuga')]
    const andra = sokPlatsnamn(platser, text, fran?.punkt ?? nara, FLEST).filter((p) => !langs.some((l) => lika(l.ort, p.ort)))
    return [...forst, ...andra.map((p): Platsforslag => ({ ...p, vag: null }))].slice(0, FLEST)
  }, [nabara, falt.till, platser, fran, nara, dagar, dag])

  const franForslag = useMemo(() => sokPlatsnamn(platser, falt.fran, nara, FLEST).map((p): Platsforslag => ({ ...p, vag: null })), [platser, falt.fran, nara])

  const valt = useMemo(() => {
    const text = falt.till.trim()
    if (!nat || !nabara || !fran || !text) return null
    const traff = nabara.val.find((v) => lika(v.ort, text) || lika(v.namn, text))
    if (traff) return { vag: traff.vag, slut: traff.punkt }
    const plats = platsMedNamn(nat, text, fran.punkt)
    return plats && !lika(plats.ort, fran.ort) ? { vag: vagMellan(nat, nabara.start, plats, avstandFran(nat, nabara.start)), slut: plats.punkt } : null
  }, [nat, nabara, fran, falt.till])

  return {
    fran: franForslag,
    till,
    vag: valt?.vag ?? null,
    laddar: !!nyckel && hamtat?.nyckel !== nyckel,
    val: nat && hamtat ? { nat, vag: valt?.vag ?? null, slut: valt?.slut ?? null, kanda: hamtat.kanda } : null,
  }
}

function franI(nat: Nat, fran: Platsnamn): Natplats {
  const plats = platsMedNamn(nat, fran.ort, fran.punkt)
  return plats && avstandKm(plats.punkt, fran.punkt) < 3 ? plats : platsVid(nat, fran.ort, fran.punkt)
}
