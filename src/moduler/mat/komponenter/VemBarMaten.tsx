import { VemTarMedVad } from '@/moduler/mat/komponenter/VemTarMedVad'
import { sattBarare, slappRader, taRader, type Matplan } from '@/moduler/mat/hookar/useMatplan'
import { matviktPerBarare } from '@/moduler/mat/logik/handlingslista'
import { atareFor, fordela, harReservmat, inkopsadress, rattPerPortion, turportioner, vemBarVad, type Matdag } from '@/moduler/mat/logik/mat'
import { kanAndra as rollKanAndra, useTur } from '@/moduler/turer'
import { personfarger } from '@/lib/personfarg'

/**
 * Vem som bär maten, på fliken Packning. Läser matplanen och sparar bäraren på raderna i den, så att vikten,
 * inköpslistan och matsedeln följer med.
 */
export function VemBarMaten({ plan, dagar, laddaOm }: { plan: Matplan; dagar: readonly Matdag[]; laddaOm: () => Promise<void> }) {
  const { tur, deltagare, minRoll, mittUserId } = useTur()
  // Bara personer bär maten. Hundarna bär sin egen.
  const personer = deltagare.filter((d) => d.typ === 'person').map((d) => ({ id: d.id, namn: d.namn }))
  const personIds = personer.map((p) => p.id)
  const rader = vemBarVad(plan, dagar)
  const vikter = matviktPerBarare(plan, dagar, personIds).perBarare

  /** Hämta om även när bara en del gick igenom, så att det som gick syns. */
  async function ochLaddaOm(ok: boolean): Promise<boolean> {
    await laddaOm()
    return ok
  }

  /** Delar ut raderna som ingen bär till personerna, så att vikten blir så jämn som möjligt. */
  async function fordelaRader(): Promise<boolean> {
    const gram = new Map(plan.ratter.map((r) => [r.id, rattPerPortion(r, plan).gram]))
    // En sak i Hela turen gäller per person och vandringsdag, eller är en mängd för hela gruppen.
    const turen = new Map(plan.turmat.map((m) => [m.id, m]))
    const vandringsdagar = dagar.filter((d) => !d.reserv).length
    const portioner = (id: string) => {
      const atare = atareFor(id, plan.atare, personIds).length
      const t = turen.get(id)
      return t ? turportioner(t.delas, atare, vandringsdagar) : atare
    }
    const lediga = rader.filter((r) => r.barsAv === null).flatMap((r) => r.maltidIds.map((id) => ({ id, gram: (gram.get(r.rattId) ?? 0) * portioner(id) })))
    const perPerson = new Map<string, string[]>()
    for (const [rad, person] of fordela(lediga, personIds, vikter)) perPerson.set(person, [...(perPerson.get(person) ?? []), rad])
    const svar = await Promise.all([...perPerson].map(([person, ids]) => sattBarare(ids, person)))
    return ochLaddaOm(svar.every(Boolean))
  }

  return (
    <VemTarMedVad
      rader={rader}
      personer={personer}
      farger={personfarger(personIds)}
      vikter={vikter}
      reservmat={harReservmat(plan, dagar)}
      inkopslista={inkopsadress(tur.id)}
      mittDeltagareId={deltagare.find((d) => d.user_id === mittUserId)?.id ?? null}
      kanAndra={rollKanAndra(minRoll)}
      onTa={async (r) => ochLaddaOm(await taRader(r.maltidIds))}
      onSlapp={async (r) => ochLaddaOm(await slappRader(r.maltidIds))}
      onFordela={fordelaRader}
      pasFor={(rattId) => {
        const mp = plan.ratter.find((r) => r.id === rattId)?.matprodukt_id
        const p = mp ? plan.pasar.get(mp) : undefined
        return p ? { marke: p.marke, namn: p.namn } : undefined
      }}
    />
  )
}
