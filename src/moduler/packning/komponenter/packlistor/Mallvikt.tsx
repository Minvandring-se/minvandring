import { Sektion } from '@/components/ui/sektion'
import { formateraVikt, kategoriFor } from '@/moduler/utrustning'
import { sakerText, type Mallvikter } from '@/moduler/packning/logik/packmallar'
import { cn } from '@/lib/utils'

/**
 * Vikten för en mall: din basvikt, det gemensamma, förbrukning och på kroppen på var sin rad, med ≈ när en vikt är
 * uppskattad, och basvikten per kategori.
 */
export function Mallvikt({ vikter, saker, utanVikt }: { vikter: Mallvikter; saker: number; utanVikt: number }) {
  const tyngst = vikter.perKategori[0]?.vikt ?? 0
  return (
    <Sektion rubrik="Vikt">
      {/* Det du bär själv och det gemensamma står för sig, så att det syns vad som räknas in i din basvikt. */}
      <dl className="divide-y divide-border">
        <Viktrad
          etikett="Din basvikt"
          forklaring="Det du bär själv och det alla har var sin av"
          vikt={vikter.bas_g}
          ungefar={vikter.bas_ungefar}
          stor
        />
        {vikter.gemensamt_g > 0 && (
          <Viktrad etikett="Gemensamt" forklaring="En person bär det åt gruppen, räknas inte i din basvikt" vikt={vikter.gemensamt_g} ungefar={vikter.gemensamt_ungefar} />
        )}
        {vikter.forbrukas_g > 0 && <Viktrad etikett="Förbrukning" forklaring="Till exempel bränsle och solkräm" vikt={vikter.forbrukas_g} />}
        {vikter.kropp_g > 0 && <Viktrad etikett="På kroppen" forklaring="Det du har på dig" vikt={vikter.kropp_g} />}
      </dl>
      <p className="text-sm text-muted-foreground">
        {sakerText(saker)}
        {utanVikt > 0 && `, ${utanVikt === 1 ? '1 saknar' : `${utanVikt} saknar`} vikt`}
        {(vikter.bas_ungefar || vikter.gemensamt_ungefar) && '. ≈ betyder att någon vikt är uppskattad'}.
      </p>
      {vikter.perKategori.length > 0 && (
        <ul className="space-y-2">
          {vikter.perKategori.map((k) => (
            <li key={k.kategori} className="space-y-1 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 break-words">{kategoriFor(k.kategori).etikett}</span>
                <span className="shrink-0 tabular-nums">{formateraVikt(k.vikt)}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                <div className="h-full rounded-full bg-primary" style={{ width: `${tyngst > 0 ? Math.max(2, (k.vikt / tyngst) * 100) : 0}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Sektion>
  )
}

/** En rad i viktkortet: namnet med en kort förklaring och vikten, med ≈ när den innehåller en uppskattad vikt. */
function Viktrad({ etikett, forklaring, vikt, ungefar = false, stor = false }: { etikett: string; forklaring: string; vikt: number; ungefar?: boolean; stor?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2 first:pt-0">
      <dt className="min-w-0">
        <span className="block font-medium">{etikett}</span>
        <span className="block text-xs text-muted-foreground">{forklaring}</span>
      </dt>
      <dd className={cn('shrink-0 tabular-nums', stor ? 'font-heading text-2xl font-semibold' : 'font-semibold')}>
        {ungefar && (
          <>
            <span aria-hidden>≈ </span>
            <span className="sr-only">ungefär </span>
          </>
        )}
        {formateraVikt(vikt)}
      </dd>
    </div>
  )
}
