import { ChevronDown } from 'lucide-react'
import { Nyckeltal } from '@/components/ui/nyckeltal'
import { formateraVikt } from '@/lib/viktformat'
import { formateraKcal, platsText, saknasMeningar, type Matsummering as Summering, type Plats, type Saknade } from '@/moduler/mat/logik/mat'
import { uppraknade } from '@/lib/texter'
import { SNACKS_OCH_FIKA } from '@/moduler/mat/logik/helaTuren'

/**
 * Siffrorna i matplanen: energi och protein per person och dag, den person och dag som får minst, matvikten för turen
 * och per person, hur många huvudmåltider som saknas, och vilka rätter som saknar vikt, energi eller protein.
 * Energin räknas efter vem som äter, och vikten efter vem som bär, i hela påsar. Ihopfälld, med
 * energin i raden man öppnar. Hela turen räknas inte på någon dag och står för sig under energin.
 */
export function Matsummering({
  summering,
  saknade,
  saknasPerson = [],
  totaltG,
  perPerson,
  inteFordelat = 0,
  namnFor = () => undefined,
  helaTuren = null,
}: {
  summering: Summering
  /** Rätterna som saknar vikt, energi eller protein, så att summorna kan bli för låga. */
  saknade: Saknade
  /** Huvudmåltider som bara vissa personer saknar, för att de inte äter någon av måltidens rätter. */
  saknasPerson?: readonly { namn: string; platser: readonly Plats[] }[]
  totaltG: number
  /** Namn och matvikt i gram för varje deltagare som bär mat. */
  perPerson: readonly { id: string; namn: string; g: number }[]
  /** Maten som ingen bär än, i gram. */
  inteFordelat?: number
  /** Namnet på personen som får minst energi. undefined när namnet inte ska visas, till exempel när turen har en person. */
  namnFor?: (id: string) => string | undefined
  /** Energin i Hela turen per person och vandringsdag, eller null när Hela turen är tom. */
  helaTuren?: { kcal: number; minst: boolean } | null
}) {
  const turtext = helaTuren && `plus snacks och basvaror, ${helaTuren.minst ? 'minst' : 'ca'} ${formateraKcal(helaTuren.kcal)} per person och dag`
  const { snittKcal, lagsta, snittProteinG, saknadeMaltider } = summering
  const meningar = saknasMeningar(saknade)
  const lagstaNamn = lagsta?.olika ? namnFor(lagsta.person) : undefined
  return (
    <details className="group min-w-0 rounded-ruta border border-border bg-card">
      <summary className="flex min-h-14 cursor-pointer items-center gap-3 rounded-ruta px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="shrink-0 text-base font-semibold">Summering</span>
        <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
          {snittKcal > 0 ? `${summering.ofullstandig || summering.helaDagar === 0 ? 'minst ' : ''}${formateraKcal(snittKcal)} per person och dag` : 'Ingen energi än'}
        </span>
        <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-4 border-t border-border p-4 sm:p-5">
      <Nyckeltal
        tvaKolumnerIMobil
        varden={[
          { etikett: 'Energi per person och dag', varde: `${summering.ofullstandig || summering.helaDagar === 0 ? 'minst ' : ''}${formateraKcal(snittKcal)}` },
          {
            etikett: 'Minst energi en dag',
            varde: (
              <>
                {formateraKcal(lagsta?.kcal ?? 0)}
                {lagsta && (
                  <span className="block text-xs font-normal text-muted-foreground first-letter:uppercase">
                    {lagstaNamn ? `${lagstaNamn}, ${lagsta.dag.namn.toLowerCase()}` : lagsta.dag.namn}
                  </span>
                )}
              </>
            ),
          },
          { etikett: 'Protein per person och dag', varde: `${Math.round(snittProteinG)} g` },
          { etikett: 'Matvikt', varde: formateraVikt(totaltG) },
        ]}
      />
      {snittKcal > 0 && (
        <p className="text-sm text-muted-foreground">
          {summering.helaDagar > 0
            ? `Energi och protein räknas på ${summering.helaDagar === 1 ? 'den dag' : `de ${summering.helaDagar} dagar`} som har både frukost, lunch och middag.`
            : 'Ingen dag har både frukost, lunch och middag än, så siffrorna är låga.'}
        </p>
      )}
      {turtext && <p className="text-sm text-muted-foreground first-letter:uppercase">{turtext}. {SNACKS_OCH_FIKA} räknas inte på någon dag.</p>}
      {saknadeMaltider > 0 && (
        <p className="font-medium text-accent-strong">
          {saknadeMaltider === 1 ? 'En måltid saknas.' : `${saknadeMaltider} måltider saknas.`} Frukost, lunch och middag räknas, inte mellanmål och reservdagar.
        </p>
      )}
      {saknasPerson.map((p) => (
        <p key={p.namn} className="font-medium text-accent-strong">
          {p.namn} saknar {uppraknade(p.platser.map((x) => platsText(x).toLowerCase()))}.
        </p>
      ))}
      {meningar.length > 0 && <p className="text-sm text-muted-foreground">{meningar.join(' ')} Det som saknas räknas inte med, så summorna kan bli för låga.</p>}
      {(perPerson.length > 0 || inteFordelat > 0) && totaltG > 0 && (
        <div className="space-y-2">
          <h3 className="text-base">Matvikt per person vid start</h3>
          <p className="text-sm text-muted-foreground">Räknat i hela påsar, som i inköpslistan.</p>
          <ul className="divide-y divide-border">
            {perPerson.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 break-words">{p.namn}</span>
                <span className="font-semibold tabular-nums">{formateraVikt(p.g)}</span>
              </li>
            ))}
            {inteFordelat > 0 && (
              <li className="flex items-center justify-between gap-3 py-2 text-accent-strong">
                <span className="min-w-0 break-words">Inte fördelat</span>
                <span className="font-semibold tabular-nums">{formateraVikt(inteFordelat)}</span>
              </li>
            )}
          </ul>
          {inteFordelat > 0 && <p className="text-sm text-muted-foreground">Välj vem som bär rätterna i ”Vem bär maten” under Packning.</p>}
        </div>
      )}
      </div>
    </details>
  )
}
