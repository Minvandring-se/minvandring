import { RattPanel } from '@/moduler/mat/komponenter/RattPanel'
import { sparaEgenRatt, taBortEgenRatt, type Matplan } from '@/moduler/mat/hookar/useMatplan'
import { sparaRecept, useRecept } from '@/moduler/mat/hookar/useRecept'
import { receptMedNamn, rattTillRader } from '@/moduler/mat/logik/recept'
import { useTur } from '@/moduler/turer'

/**
 * Ändra en egen rätt från dagvyn eller mobilens blad: namnet och ingredienserna, med mängderna för dem som äter raden
 * man öppnade från. Sparas för hela turen, per portion.
 */
export function AndraRatt({
  plan,
  rattId,
  portioner,
  sammanhang,
  aterfokus,
  laddaOm,
  onStang,
}: {
  plan: Matplan
  rattId: string
  portioner: number
  /** Till exempel "Lunch, lördag 5 dec, äts av 4". */
  sammanhang: string
  aterfokus?: () => HTMLElement | null
  laddaOm: () => Promise<void>
  onStang: () => void
}) {
  const { tur } = useTur()
  const { recept, laddaOm: laddaOmRecept } = useRecept()
  const ratt = plan.ratter.find((r) => r.id === rattId)
  if (!ratt) return null
  return (
    <RattPanel
      namn={ratt.namn}
      rader={rattTillRader(ratt.id, plan.ingredienser, plan.varor)}
      varor={plan.varor}
      portioner={portioner}
      sammanhang={sammanhang}
      recept={recept}
      aterfokus={aterfokus}
      onStang={onStang}
      onSpara={async (namn, rader) => {
        const id = await sparaEgenRatt(tur.id, ratt.id, namn, rader)
        if (!id) return false
        await laddaOm()
        onStang()
        return true
      }}
      onTaBort={async () => {
        const ok = await taBortEgenRatt(ratt.id)
        if (!ok) return false
        await laddaOm()
        onStang()
        return true
      }}
      onSparaSomRecept={async (namn, rader) => {
        const finns = Array.isArray(recept) ? receptMedNamn(recept, namn) : undefined
        const id = await sparaRecept(finns?.id ?? null, finns?.namn ?? namn, rader)
        if (id) await laddaOmRecept()
        return !!id
      }}
    />
  )
}
