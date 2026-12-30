import type { useTurensSkafferi } from '@/moduler/mat/hookar/useTurensSkafferi'
import { LaggTill, type Vem } from '@/moduler/mat/komponenter/LaggTill'
import type { Person } from '@/moduler/mat/komponenter/VemAterOchBar'
import { laggIMaltid, radForNyRatt, rattForPase, sattAtare, sattBarare, sparaEgenRatt, taBortEgenRatt, type Matplan } from '@/moduler/mat/hookar/useMatplan'
import { sparaRecept, useRecept } from '@/moduler/mat/hookar/useRecept'
import type { Behov } from '@/moduler/mat/logik/kost'
import type { Forslag } from '@/moduler/mat/logik/laggtill'
import { atsAnnanstans, dubblettText, HUVUDMALTIDER, dubbletterPaDagar, maltidsord, type Matdag as Dag, type Naring, type TolkadIngrediens } from '@/moduler/mat/logik/mat'
import { kortDatum } from '@/moduler/mat/logik/matsedel'
import { receptbesked, receptMedNamn, receptTillRader, valForRecept } from '@/moduler/mat/logik/recept'
import { receptPerPortion } from '@/moduler/mat/logik/receptkatalog'
import { jamforDatum } from '@/moduler/mat/logik/skafferi'
import { rattForHemma } from '@/moduler/mat/logik/skafferiratter'
import { varunamnFor } from '@/moduler/mat/logik/varukatalog'
import { lokaltDatum, useTur } from '@/moduler/turer'
import { dagensDatum } from '@/lib/datum'
import type { Maltid } from '@/lib/typer'

/** Texterna när rätten är tillagd men bäraren eller ätarna inte gick att spara (två anrop tills satt_atare finns). */
const FEL_BARARE = 'Rätten är tillagd, men det gick inte att spara vem som bär den. Ändra det i måltiden.'
const FEL_ATARE = 'Rätten är tillagd, men det gick inte att spara vem som äter. Nu äter alla den. Ändra det i måltiden.'

/**
 * Lägg till i en måltid, och allt som händer när man väljer: en ny egen rätt, en rätt i turen, en påse, ett recept
 * eller en rätt hemma läggs på en eller flera dagar, med bäraren och ätarna. onLagd anropas när rätten ligger i
 * planen, med en text om ett recept fick ett nytt namn och ett fel om bäraren eller ätarna inte gick att spara.
 */
export function LaggTillRatt({
  plan,
  dagar,
  valjer,
  behov,
  perPortion,
  personer,
  farger,
  mittDeltagareId,
  mittSkafferi,
  laddaOm,
  onLagd,
  onStang,
}: {
  plan: Matplan
  dagar: Dag[]
  valjer: { dag: Dag; maltid: Maltid; sok?: string }
  behov: readonly Behov[]
  perPortion: ReadonlyMap<string, Naring>
  personer: readonly Person[]
  farger: ReadonlyMap<string, string>
  mittDeltagareId: string | null
  mittSkafferi: ReturnType<typeof useTurensSkafferi>
  laddaOm: () => Promise<void>
  onLagd: (besked: string | null, fel: string | null) => void
  onStang: () => void
}) {
  const { tur } = useTur()
  const { recept, laddaOm: laddaOmRecept } = useRecept()
  const { egnaRatterHemma, egetSkafferi } = mittSkafferi
  const maltid = valjer.maltid
  const datum = valjer.dag.reserv ? null : dagensDatum(tur.avresa, valjer.dag.dag)

  /** Nästa plats i måltiden, så att en ny rätt hamnar sist. */
  function sortering(dag: number): number {
    const rader = plan.maltider.filter((m) => m.dag === dag && m.maltid === maltid)
    return rader.reduce((s, m) => Math.max(s, m.sortering + 1), 0)
  }

  const harIngredienser = (id: string) => plan.ingredienser.some((i) => i.ratt_id === id)
  const receptrader = (f: Extract<Forslag, { typ: 'recept' | 'katalogrecept' }>) => (f.typ === 'recept' ? receptTillRader(f.recept) : receptPerPortion(f.recept))

  /** Rätten i turen som det valda blir, när den redan finns. null: en ny rätt skapas. */
  function befintligRatt(f: Forslag): string | null {
    switch (f.typ) {
      case 'egen':
        return f.ratt.id
      case 'pase':
        return plan.ratter.find((r) => r.matprodukt_id === f.pase.id)?.id ?? null
      case 'hemma': {
        const v = rattForHemma(f.ratt.namn, plan.ratter, harIngredienser)
        return v.typ === 'befintlig' ? v.rattId : null
      }
      case 'recept':
      case 'katalogrecept': {
        const v = valForRecept(f.recept.namn, receptrader(f), plan.ratter, plan.ingredienser, plan.varor)
        return v.typ === 'befintlig' ? v.rattId : null
      }
      case 'fritext':
        // Äter hemma och Äter ute är samma rätt i hela turen.
        return atsAnnanstans({ namn: f.namn, matprodukt_id: null }) ? (plan.ratter.find((r) => atsAnnanstans(r) && r.namn.toLowerCase() === f.namn.toLowerCase())?.id ?? null) : null
      case 'butik':
        // En butiksvara jämförs med turens rätter när mängden är känd, i laggTill.
        return null
    }
  }

  async function laggTill(f: Forslag, valdaVem: Vem, valda: readonly number[], rader: TolkadIngrediens[]): Promise<boolean> {
    // Det som äts hemma eller ute har ingen bärare.
    const vem = f.typ === 'fritext' && atsAnnanstans({ namn: f.namn, matprodukt_id: null }) ? { ...valdaVem, barsAv: null } : valdaVem
    let besked: string | null = null
    // Rader vars bärare inte kunde sättas direkt, för att spara_egen_ratt skapade dem.
    const utanBarare: string[] = []
    let rattId = befintligRatt(f)
    // En ny egen rätt sparas med den första måltiden i samma transaktion. Den raden får bäraren efteråt.
    let ny: { namn: string; rader: TolkadIngrediens[] } | null = null

    if (!rattId) {
      if (f.typ === 'pase') rattId = await rattForPase(tur.id, f.pase, undefined)
      else if (f.typ === 'hemma') {
        // Rätten hemma läggs i turen utan ingredienser, så att inget hamnar i inköpslistan.
        const v = rattForHemma(f.ratt.namn, plan.ratter, harIngredienser)
        rattId = await sparaEgenRatt(tur.id, null, v.typ === 'ny' ? v.namn : f.ratt.namn, [])
      } else if (f.typ === 'recept' || f.typ === 'katalogrecept') {
        const v = valForRecept(f.recept.namn, receptrader(f), plan.ratter, plan.ingredienser, plan.varor)
        besked = receptbesked(v, f.recept.namn)
        if (v.typ !== 'befintlig') ny = { namn: v.namn, rader: receptrader(f) }
      } else if (f.typ === 'fritext') ny = { namn: f.namn, rader }
      else if (f.typ === 'butik') {
        // Som ett recept: en egen rätt med samma namn och samma mängd används, annars en ny.
        const v = valForRecept(varunamnFor(f.vara), rader, plan.ratter, plan.ingredienser, plan.varor)
        if (v.typ === 'befintlig') rattId = v.rattId
        else ny = { namn: v.namn, rader }
      }
      if (!rattId && !ny) {
        await laddaOm()
        return false
      }
    }

    const ids: string[] = []
    for (const dag of valda) {
      let rad: string | null
      if (rattId) rad = await laggIMaltid(tur.id, rattId, dag, maltid, sortering(dag), vem.barsAv)
      else {
        rattId = await sparaEgenRatt(tur.id, null, ny!.namn, ny!.rader, { dag, maltid, sortering: sortering(dag) })
        rad = rattId ? await radForNyRatt(rattId) : null
        if (rad) utanBarare.push(rad)
      }
      if (!rad) {
        await laddaOm()
        return false
      }
      ids.push(rad)
    }

    let fel: string | null = null
    if (vem.barsAv && utanBarare.length > 0 && !(await sattBarare(utanBarare, vem.barsAv))) fel = FEL_BARARE
    if (vem.atare.length > 0 && !(await sattAtare(tur.id, ids, vem.atare))) fel = FEL_ATARE
    await laddaOm()
    onLagd(besked, fel)
    return true
  }

  return (
    <LaggTill
      maltid={maltid}
      maltidsnamn={maltidsord(maltid)}
      plats={[valjer.dag.namn, datum && kortDatum(datum)].filter(Boolean).join(', ')}
      forstaSok={valjer.sok}
      ratter={plan.ratter}
      perPortion={perPortion}
      ingredienser={plan.ingredienser}
      varor={plan.varor}
      behov={behov}
      skafferi={egetSkafferi}
      recept={recept}
      ratterHemma={egnaRatterHemma}
      jamforMed={jamforDatum(tur.avresa, lokaltDatum())}
      dagar={dagar}
      startdag={valjer.dag.dag}
      personer={personer}
      farger={farger}
      jag={mittDeltagareId}
      finnsRedan={(f, valda) => {
        const id = befintligRatt(f)
        return id ? dubblettText(dubbletterPaDagar(plan.maltider, dagar, id, maltid, valda)) : null
      }}
      onLaggTill={laggTill}
      onAnnanstans={
        HUVUDMALTIDER.includes(maltid) && !valjer.dag.reserv && !plan.maltider.some((m) => m.dag === valjer.dag.dag && m.maltid === maltid)
          ? (namn) => laggTill({ typ: 'fritext', nyckel: 'fritext', namn }, { barsAv: null, atare: [] }, [valjer.dag.dag], [])
          : undefined
      }
      onSparaRatt={async (rattId, namn, rader) => {
        const id = await sparaEgenRatt(tur.id, rattId, namn, rader)
        if (id) await laddaOm()
        return !!id
      }}
      onTaBortRatt={async (rattId) => {
        const ok = await taBortEgenRatt(rattId)
        if (ok) await laddaOm()
        return ok
      }}
      onSparaSomRecept={async (namn, rader) => {
        const finns = Array.isArray(recept) ? receptMedNamn(recept, namn) : undefined
        const id = await sparaRecept(finns?.id ?? null, finns?.namn ?? namn, rader)
        if (id) await laddaOmRecept()
        return !!id
      }}
      onStang={onStang}
    />
  )
}
