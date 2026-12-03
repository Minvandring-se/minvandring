import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Kortbild } from '@/components/ui/bildkort'
import { Ikon } from '@/components/ikoner/Ikon'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Panel } from '@/components/ui/panel'
import { Maltidsinnehall, type Maltidsatgarder } from '@/moduler/mat/komponenter/Maltidsinnehall'
import { MALTIDSIKON } from '@/moduler/mat/komponenter/maltidsikon'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { Dagsstatus } from '@/moduler/mat/komponenter/Matrutnat'
import { MALTIDER, type Matdag, type Naring } from '@/moduler/mat/logik/mat'
import { etapprubrik, kmFran, kmText, nattText, useEtapper, useTur } from '@/moduler/turer'
import { arstidFor, arstidsbild } from '@/lib/arstid'

/**
 * Hela dagen i den stora vyn, samma skal som recepten: årstidsbilden till vänster från lg, dagens etapp överst om den
 * finns och alla måltider utfällda. Pilarna byter dag, och "Dag 2 av 3" säger var man är. Öppnas med dagens namn i
 * rutnätet (?dagen=2, ?dagen=r1 för Reservdag 1).
 */
export function Dagoversikt({
  dagar,
  dag,
  data,
  datum,
  perPortion,
  ingredienser,
  atgarder,
  onByt,
  onStang,
}: {
  dagar: readonly Matdag[]
  dag: Matdag
  data: Matsedelsdata
  datum: string | null
  perPortion: ReadonlyMap<string, Naring>
  ingredienser: ReadonlyMap<string, readonly string[]>
  atgarder: Maltidsatgarder
  onByt: (dag: Matdag) => void
  onStang: () => void
}) {
  const { tur } = useTur()
  const { lage } = useEtapper(tur.id)
  const i = dagar.findIndex((d) => d.dag === dag.dag)
  const vandring = dagar.filter((d) => !d.reserv)
  const etapp = !dag.reserv && lage.lage === 'klar' ? (lage.etapper.find((e) => e.dag === dag.dag) ?? null) : null
  const rubrik = etapprubrik(etapp)
  const km = kmFran(etapp?.km)
  const natt = nattText(etapp)
  const plats = dag.reserv ? dag.namn : `Dag ${dag.dag} av ${vandring.length}`
  return (
    <Panel
      stor
      etikett={`${dag.namn}, alla måltider`}
      bild={<Kortbild {...arstidsbild(arstidFor(tur.avresa))} forst />}
      onStang={onStang}
      fot={
        <div className="flex items-center justify-between gap-2">
          <IkonKnapp etikett="Föregående dag" disabled={i <= 0} onClick={() => onByt(dagar[i - 1])} className="disabled:opacity-40">
            <ChevronLeft className="size-5" aria-hidden />
          </IkonKnapp>
          <p aria-hidden className="text-sm text-muted-foreground">
            {plats}
          </p>
          <IkonKnapp etikett="Nästa dag" disabled={i >= dagar.length - 1} onClick={() => onByt(dagar[i + 1])} className="disabled:opacity-40">
            <ChevronRight className="size-5" aria-hidden />
          </IkonKnapp>
        </div>
      }
      rubrik={
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {plats}
          </p>
          <h2 className="text-[1.75rem] leading-tight first-letter:uppercase">{datum ?? dag.namn}</h2>
          <Dagsstatus dag={dag} data={data} />
        </div>
      }
    >
      {etapp && (rubrik || km !== null || natt) && (
        <section aria-label="Dagens etapp" className="flex items-start gap-3 rounded-ruta border border-border p-3.5">
          <Ikon namn="etapp" className="mt-0.5 text-primary" />
          <div className="min-w-0 space-y-0.5 text-sm">
            {rubrik && <p className="font-medium break-words">{rubrik}</p>}
            {km !== null && <p className="text-muted-foreground">{kmText(km)}</p>}
            {natt && <p className="text-muted-foreground">{natt}</p>}
          </div>
        </section>
      )}
      <ul className="space-y-6">
        {MALTIDER.map(({ nyckel, etikett }) => (
          <li key={nyckel} className="space-y-2.5">
            <h3 className="flex items-center gap-2 text-lg">
              <Ikon namn={MALTIDSIKON[nyckel]} className="text-primary" />
              {etikett}
            </h3>
            <Maltidsinnehall autofokus={false} dag={dag} maltid={nyckel} data={data} perPortion={perPortion} ingredienser={ingredienser} atgarder={atgarder} />
          </li>
        ))}
      </ul>
    </Panel>
  )
}
