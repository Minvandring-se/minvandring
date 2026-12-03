import type { useTurensSkafferi } from '@/moduler/mat/hookar/useTurensSkafferi'
import { ValjRatt } from '@/moduler/mat/komponenter/ValjRatt'
import { laggIMaltid, laggTillPase, sparaEgenRatt, taBortEgenRatt, type Matplan } from '@/moduler/mat/hookar/useMatplan'
import { sparaRecept, useRecept } from '@/moduler/mat/hookar/useRecept'
import { laggISkafferi } from '@/moduler/mat/hookar/useSkafferi'
import type { Behov } from '@/moduler/mat/logik/kost'
import { dubblettText, dubbletterPaDagar, platsText, portionerSomBars, type Matdag as Dag, type Naring, type TolkadIngrediens } from '@/moduler/mat/logik/mat'
import { receptbesked, receptMedNamn, receptTillRader, valForRecept } from '@/moduler/mat/logik/recept'
import { receptPerPortion } from '@/moduler/mat/logik/receptkatalog'
import { hemma, jamforDatum, ledigaHemma, taPaseSjalvPaDagar } from '@/moduler/mat/logik/skafferi'
import { rattForHemma } from '@/moduler/mat/logik/skafferiratter'
import { lokaltDatum, useTur } from '@/moduler/turer'
import type { Maltid } from '@/lib/typer'

/**
 * Välj rätt för en måltid, och allt som händer när man väljer: påsar, egna rätter, recept och det man har hemma läggs på
 * en eller flera dagar. onLagd anropas när rätten ligger i planen, med en text om ett recept fick ett nytt namn.
 */
export function LaggTillRatt({
  plan,
  dagar,
  valjer,
  behov,
  perPortion,
  personIds,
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
  personIds: readonly string[]
  mittDeltagareId: string | null
  mittSkafferi: ReturnType<typeof useTurensSkafferi>
  laddaOm: () => Promise<void>
  onLagd: (besked: string | null) => void
  onStang: () => void
}) {
  const { tur } = useTur()
  const { recept, laddaOm: laddaOmRecept } = useRecept()
  const { egnaRader, egnaRatterHemma, bokat, egetSkafferi, laddaOmSkafferi } = mittSkafferi

  /** Nästa plats i måltiden, så att en ny rätt hamnar sist. */
  function sortering(dag: number, maltid: Maltid): number {
    const rader = plan.maltider.filter((m) => m.dag === dag && m.maltid === maltid)
    return rader.reduce((s, m) => Math.max(s, m.sortering + 1), 0)
  }

  /** Efter att en rätt har lagts till: hämta om och stäng väljaren. */
  async function lagdTill(besked: string | null = null) {
    await laddaOm()
    onLagd(besked)
  }

  /**
   * Lägger en rätt på flera dagar i samma måltid, en dag i taget och med samma regler som för en dag. Den första dagen
   * kan skapa rätten (lagg får i = 0), de andra lägger samma rätt. Går en dag inte att spara stannar det där, och
   * planen hämtas om så att det som gick syns.
   */
  async function laggPaDagar(dagnycklar: readonly number[], maltid: Maltid, lagg: (dag: number, plats: number, i: number) => Promise<boolean>, besked: string | null = null): Promise<boolean> {
    for (const [i, dag] of dagnycklar.entries()) {
      if (!(await lagg(dag, sortering(dag, maltid), i))) {
        await laddaOm()
        return false
      }
    }
    await lagdTill(besked)
    return true
  }

  /** Lägger ett recept (kopierat till rader) på de valda dagarna, eller en rätt i turen med samma ingredienser. */
  async function laggReceptPaDagar(namn: string, rader: TolkadIngrediens[], dagnycklar: readonly number[], maltid: Maltid): Promise<boolean> {
    const val = valForRecept(namn, rader, plan.ratter, plan.ingredienser, plan.varor)
    let rattId = val.typ === 'befintlig' ? val.rattId : null
    return laggPaDagar(dagnycklar, maltid, async (dag, plats) => {
      if (rattId) return laggIMaltid(tur.id, rattId, dag, maltid, plats)
      // Kopian och den första måltiden sparas tillsammans, så att ingen kopia blir kvar i turen om måltiden inte går att spara.
      rattId = await sparaEgenRatt(tur.id, null, val.namn, rader, { dag, maltid, sortering: plats })
      return !!rattId
    }, receptbesked(val, namn))
  }

  return (
    <ValjRatt
      rubrik={platsText({ dag: valjer.dag, maltid: valjer.maltid })}
      forstaSok={valjer.sok}
      maltid={valjer.maltid}
      ratter={plan.ratter}
      perPortion={perPortion}
      ingredienser={plan.ingredienser}
      varor={plan.varor}
      behov={behov}
      skafferi={egetSkafferi}
      recept={recept}
      dagar={dagar}
      startdag={valjer.dag.dag}
      finnsRedan={(rattId, valda) => dubblettText(dubbletterPaDagar(plan.maltider, dagar, rattId, valjer.maltid, valda))}
      laggISkafferi={async (pase, antal, bastFore) => {
        const ny = await laggISkafferi(pase.id, egnaRader.find((r) => r.matprodukt_id === pase.id), antal, bastFore)
        if (ny) await laddaOmSkafferi()
        return ny
      }}
      ratterHemma={egnaRatterHemma}
      jamforMed={jamforDatum(tur.avresa, lokaltDatum())}
      onValjHemma={async (r) => {
        // Rätten läggs i turen utan ingredienser, så att inget hamnar i inköpslistan, och man bär den själv.
        const val = rattForHemma(r.namn, plan.ratter, (id) => plan.ingredienser.some((i) => i.ratt_id === id))
        const rattId = val.typ === 'befintlig' ? val.rattId : await sparaEgenRatt(tur.id, null, val.namn, [])
        if (!rattId) return false
        const ok = await laggIMaltid(tur.id, rattId, valjer.dag.dag, valjer.maltid, sortering(valjer.dag.dag, valjer.maltid), mittDeltagareId)
        if (ok) await lagdTill()
        else if (val.typ === 'ny') await laddaOm()
        return ok
      }}
      onValjRecept={(r, valda) => laggReceptPaDagar(r.namn, receptTillRader(r), valda, valjer.maltid)}
      onValjKatalogrecept={(r, valda) => laggReceptPaDagar(r.namn, receptPerPortion(r), valda, valjer.maltid)}
      onSparaSomRecept={async (namn, rader) => {
        const finns = Array.isArray(recept) ? receptMedNamn(recept, namn) : undefined
        const id = await sparaRecept(finns?.id ?? null, finns?.namn ?? namn, rader)
        if (id) await laddaOmRecept()
        return !!id
      }}
      onStang={onStang}
      onValjPase={async (pase, valda) => {
        const befintlig = plan.ratter.find((r) => r.matprodukt_id === pase.id)
        let rattId: string | null = befintlig?.id ?? null
        // Har man en påse hemma som inte redan går till raderna man bär, bär man raden själv, så att påsen hemma
        // är bokad till turen. Bäst före jämförs med turens första dag, som i inköpslistan. På flera dagar gäller
        // samma regel dag för dag, med portionerna man redan har tagit på sig.
        const ledigt = ledigaHemma(hemma(egnaRader, jamforDatum(tur.avresa, lokaltDatum())), bokat).get(pase.id) ?? 0
        const redan = mittDeltagareId && befintlig ? portionerSomBars(plan, dagar, personIds, mittDeltagareId, befintlig.id) : 0
        const sjalv = taPaseSjalvPaDagar(valda.length, ledigt, redan, Math.max(1, personIds.length), pase.portioner)
        return laggPaDagar(valda, valjer.maltid, async (dag, plats, i) => {
          const ansvarig = mittDeltagareId && sjalv[i] ? mittDeltagareId : null
          // Rätten för påsen skapas första gången. Sedan används den, så att det inte blir en ny rätt per dag.
          if (rattId) return laggIMaltid(tur.id, rattId, dag, valjer.maltid, plats, ansvarig)
          rattId = await laggTillPase(tur.id, pase, undefined, dag, valjer.maltid, plats, ansvarig)
          return !!rattId
        })
      }}
      onValjRatt={(rattId, valda) => laggPaDagar(valda, valjer.maltid, (dag, plats) => laggIMaltid(tur.id, rattId, dag, valjer.maltid, plats))}
      onTaBortRatt={async (rattId) => {
        const ok = await taBortEgenRatt(rattId)
        if (ok) await laddaOm()
        return ok
      }}
      onSparaRatt={async (rattId, namn, rader, valda) => {
        // En ändrad rätt ligger redan där den ligger.
        if (rattId) {
          const id = await sparaEgenRatt(tur.id, rattId, namn, rader)
          if (id) await laddaOm()
          return !!id
        }
        // En ny rätt läggs i den första måltiden i samma transaktion, och sedan i de andra valda dagarna.
        let nyId: string | null = null
        return laggPaDagar(valda, valjer.maltid, async (dag, plats) => {
          if (nyId) return laggIMaltid(tur.id, nyId, dag, valjer.maltid, plats)
          nyId = await sparaEgenRatt(tur.id, null, namn, rader, { dag, maltid: valjer.maltid, sortering: plats })
          return !!nyId
        })
      }}
    />
  )
}
