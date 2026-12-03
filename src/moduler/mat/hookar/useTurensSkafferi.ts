import { useMemo } from 'react'
import { useAndraTurer, useSkafferi } from '@/moduler/mat/hookar/useSkafferi'
import type { Matplan } from '@/moduler/mat/hookar/useMatplan'
import { bokade, hemma, jamforDatum, ledigaHemma, senastAnvanda, turerFore, utgangPerPase } from '@/moduler/mat/logik/skafferi'
import { ratterHemma } from '@/moduler/mat/logik/skafferiratter'
import { lokaltDatum } from '@/moduler/turer'
import type { Tur } from '@/lib/typer'

/** Ens eget skafferi sett från en tur: det som är hemma, det som är bokat till turer före den här och det som går ut. */
export function useTurensSkafferi(tur: Tur, plan: Matplan, mittUserId: string) {
  // Ens eget skafferi. Om det inte går att hämta visas matplanen ändå, utan uppgifterna om vad man har hemma.
  const { skafferi, laddaOm: laddaOmSkafferi } = useSkafferi()
  const egnaRader = useMemo(() => (skafferi && skafferi !== 'fel' ? skafferi.rader : []), [skafferi])
  // Ens egna rätter hemma, utan dem vars bäst före har passerat vid turens första dag.
  const egnaRatterHemma = useMemo(() => (skafferi && skafferi !== 'fel' ? ratterHemma(skafferi.ratter, jamforDatum(tur.avresa, lokaltDatum())) : []), [skafferi, tur.avresa])
  // Påsarna i ens andra turer: det man har hemma och som går till en tur som börjar före den här är bokat.
  const andra = useAndraTurer(tur.id, mittUserId)
  const bokat = useMemo(() => bokade(andra.bokningar, turerFore(andra.turer, tur.id, lokaltDatum())), [andra, tur.id])
  const egetSkafferi = useMemo(() => {
    const denna = plan.ratter.flatMap((r) => (r.matprodukt_id ? [{ turId: tur.id, matproduktId: r.matprodukt_id }] : []))
    return {
      favoriter: skafferi && skafferi !== 'fel' ? skafferi.favoriter : new Set<string>(),
      hemma: ledigaHemma(hemma(egnaRader, lokaltDatum()), bokat),
      // Påsar hemma som har gått ut eller går ut före turens första dag går att välja, men märks.
      utgang: utgangPerPase(egnaRader, tur.avresa, lokaltDatum()),
      bokade: bokat,
      senast: senastAnvanda([...denna, ...andra.pasar], andra.turer, tur.id),
    }
  }, [skafferi, egnaRader, bokat, plan.ratter, andra, tur.id, tur.avresa])
  return { egnaRader, egnaRatterHemma, bokat, egetSkafferi, laddaOmSkafferi }
}
