import { Check, ChevronRight } from 'lucide-react'
import { sakerText } from '@/moduler/packning'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import { KommerSnart } from '@/components/ui/kommerSnart'
import { Sektion } from '@/components/ui/sektion'
import { FORRAD_EXEMPEL } from '@/lib/exempeldata'
import { formateraVikt, type Forradssumma } from '@/moduler/utrustning/logik/forrad'
import { cn } from '@/lib/utils'

/** Vägen till Viktöversikt under listan, som säger skillnaden mellan förrådets vikt och turens startvikt. */
export function TillViktoversikt({ onOppna }: { onOppna: () => void }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onOppna}
      className="flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-yta bg-band px-4 py-3 text-left transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Viktöversikt</span>
        <span className="block text-sm text-muted-foreground">Förrådets vikt gäller allt du äger. Startvikten för en tur ser du i turens packning.</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  )
}

/** Hela förrådet i ett vitt kort: vikten stort, antal saker, hur många som är granskade och hur många som är utan vikt. */
export function HelaForradet({ summa, granskade, className }: { summa: Forradssumma; granskade: number; className?: string }) {
  // Räknas som i toppen: tre likadana kastruller är en sak.
  const saker = summa.grupper.flatMap((g) => g.saker)
  return (
    <section aria-labelledby="hela-forradet" className={cn('rounded-lg border border-border bg-card p-5 sm:p-6', className)}>
      <h2 id="hela-forradet" className="font-sans text-sm font-semibold text-muted-foreground">
        Hela förrådet
      </h2>
      <p className="mt-1 font-heading text-[2.5rem] leading-none font-semibold tracking-[-0.02em] text-primary tabular-nums max-[359px]:text-4xl">
        <Viktsumma saker={saker} utanAntal />
      </p>
      <p className="mt-3 text-sm">Allt du äger, också det du väljer mellan, till exempel två tält. Vad du bär på en tur ser du i turens packning.</p>
      <ul className="mt-3 space-y-0.5 text-sm text-muted-foreground">
        <li>{sakerText(saker.length)}</li>
        {granskade > 0 && (
          <li className="flex items-center gap-1.5">
            <Check className="size-4 shrink-0 text-primary" aria-hidden />
            {granskade} med vikt granskad mot tillverkaren
          </li>
        )}
        {summa.utanVikt > 0 && <li>{summa.utanVikt} utan vikt</li>}
      </ul>
    </section>
  )
}

/** Vikten per kategori som staplar, den tyngsta kategorin först. Stapeln är relativ till den tyngsta. */
export function ViktPerKategori({ summa }: { summa: Forradssumma }) {
  const grupper = [...summa.grupper].filter((g) => g.viktG > 0).sort((a, b) => b.viktG - a.viktG)
  if (grupper.length === 0) return null
  const max = grupper[0].viktG
  return (
    <Sektion rubrik="Vikt per kategori">
      <ul className="space-y-3">
        {grupper.map((g) => (
          <li key={g.kategori.nyckel} className="space-y-1">
            <div className="flex justify-between gap-3 text-sm">
              <span className="min-w-0 break-words">{g.kategori.etikett}</span>
              <span className="shrink-0 font-medium tabular-nums">
                <Viktsumma saker={g.saker} utanAntal />
              </span>
            </div>
            <span aria-hidden className="block h-2 overflow-hidden rounded-full bg-muted">
              <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(3, (g.viktG / max) * 100)}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </Sektion>
  )
}

/** Största vinsten: den tyngsta saken, där det finns mest att vinna. Jämförelsen med lättare produkter kommer senare. */
export function StorstaVinsten({ vinst }: { vinst: { namn: string; viktG: number; kategori: string } | null }) {
  if (!vinst) return null
  return (
    <Sektion rubrik="Största vinsten" variant="hjortron">
      <p className="text-sm">
        <span className="font-semibold">{vinst.namn}</span> är din tyngsta sak, {formateraVikt(vinst.viktG)}. Vill du gå lättare är det här det finns mest att vinna.
      </p>
    </Sektion>
  )
}

/** Önskelistan, som exempel med Kommer snart. Den kräver en ändring i databasen. */
export function Onskelista() {
  return (
    <Sektion rubrik="Önskelista" kommerSnart>
      <KommerSnart text="Saker du vill skaffa, och vad de skulle ändra i vikten.">
        <ul className="divide-y divide-border text-sm">
          {FORRAD_EXEMPEL.onskelista.map((r) => (
            <li key={r.namn} className="flex justify-between gap-3 py-2">
              <span>{r.namn}</span>
              <span className="shrink-0 text-muted-foreground">{r.not}</span>
            </li>
          ))}
        </ul>
      </KommerSnart>
    </Sektion>
  )
}
