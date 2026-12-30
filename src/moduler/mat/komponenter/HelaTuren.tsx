import { Plus } from 'lucide-react'
import { Ikon } from '@/components/ikoner/Ikon'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Atare, Barare } from '@/moduler/mat/komponenter/AtareOchBarare'
import { Angra } from '@/moduler/mat/komponenter/Dagvy'
import { Kostkort, Kostvarningar } from '@/moduler/mat/komponenter/Kostvarningar'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { HELA_TUREN_IKON } from '@/moduler/mat/komponenter/maltidsikon'
import { Rattnamn } from '@/moduler/mat/komponenter/Rattnamn'
import { SNABBVAL, SNACKS_OCH_FIKA, SNACKS_TEXT, turmangd, type Snabbval } from '@/moduler/mat/logik/helaTuren'
import { ALLA_DELAR, atareFor, bararText, turlage } from '@/moduler/mat/logik/mat'
import { atarvisning, atesAv, kortnamn, turkost } from '@/moduler/mat/logik/matsedel'
import type { Ingrediens, Turmatrad } from '@/lib/typer'
import { cn } from '@/lib/utils'

/**
 * Hela turen i matsedeln: snacks, fika och basvaror som inte hör till en måltid. Tom visar rutan snabbvalen, och ett
 * tryck öppnar formuläret med saken ifylld. Ifylld står sakerna som rader i samma stil som rutnätets: vilka som äter,
 * namnet med mängden under och bärarens initial. En rad öppnar vem som bär och äter, och därifrån ändrar man och tar
 * bort. Det runda gula plusset lägger till. Hela turen räknas inte på någon dag, så den varnar aldrig för att något saknas,
 * men det som inte passar någon som äter det står under saken.
 */
export function HelaTuren({
  turmat,
  ingredienser,
  data,
  utanRubrik = false,
  borttagen,
  aterstaller,
  onLaggTill,
  onVem,
  onAngra,
}: {
  turmat: readonly Turmatrad[]
  ingredienser: readonly Ingrediens[]
  data: Matsedelsdata
  /** I mobil står rubriken redan ovanför, som dagens namn. */
  utanRubrik?: boolean
  /** Namnet på det som togs bort senast, för Ångra. */
  borttagen: string | null
  aterstaller: boolean
  onLaggTill: (snabbval: Snabbval | null) => void
  onVem: (rad: Turmatrad) => void
  onAngra: () => void
}) {
  const { personer, farger } = data
  const personIds = personer.map((p) => p.id)
  const namnFor = (id: string) => personer.find((p) => p.id === id)?.namn ?? 'En tidigare deltagare'
  const rader = [...turmat].filter((m) => data.uppslag.ratter.has(m.ratt_id)).sort((a, b) => a.sortering - b.sortering)
  const visaAtare = personer.length > 1

  return (
    <section
      data-snacks
      aria-labelledby={utanRubrik ? undefined : 'hela-turen'}
      aria-label={utanRubrik ? SNACKS_OCH_FIKA : undefined}
      className="relative rounded-ruta border border-border bg-card"
    >
      <div className="flex min-w-0 items-center gap-3 px-4 pt-3 pb-2">
        {!utanRubrik && <Ikon namn={HELA_TUREN_IKON} className="shrink-0 text-primary" />}
        <div className="min-w-0">
          {!utanRubrik && (
            <h2 id="hela-turen" className="text-lg">
              {SNACKS_OCH_FIKA}
            </h2>
          )}
          <p className="text-sm text-muted-foreground">{SNACKS_TEXT}</p>
        </div>
      </div>

      {rader.length === 0 ? (
        data.kanAndra ? (
          <div role="group" aria-label="Lägg till något vanligt" className="flex flex-wrap gap-2 px-4 pt-1 pr-14 pb-4">
            {SNABBVAL.map((s) => (
              <Button key={s.namn} variant="outline" onClick={() => onLaggTill(s)}>
                <Plus className="size-4 text-muted-foreground" aria-hidden />
                {s.namn}
              </Button>
            ))}
          </div>
        ) : (
          <p className="px-4 pb-3 text-sm text-muted-foreground">Inget än.</p>
        )
      ) : (
        <ul className={cn('grid gap-x-6 px-4 sm:grid-cols-2 lg:grid-cols-3', data.kanAndra ? 'pb-12 sm:pr-14 sm:pb-2' : 'pb-2')}>
          {rader.map((rad) => {
            const namn = kortnamn(data.uppslag.ratter.get(rad.ratt_id)!, data.uppslag.pasar)
            const atareIds = atareFor(rad.id, data.atare, personIds)
            const mangd = turmangd(rad.ratt_id, turlage(rad), { ingredienser })
            const kost = turkost(rad, data, data.visa)
            const barare = rad.alla_delar ? [ALLA_DELAR] : rad.bars_av ? [rad.bars_av] : []
            const innehall = (
              <>
                {visaAtare && (
                  <span className="flex min-h-[18px] shrink-0 items-center">
                    <Atare visning={atarvisning(atareIds, personIds)} namnFor={namnFor} farger={farger} />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <Rattnamn namn={namn} className="block font-medium line-clamp-2" />
                  {mangd && <span className="block text-xs text-muted-foreground">{mangd}</span>}
                  {data.kanAndra && kost.kort && <Kostkort {...kost.kort} />}
                </span>
                <span className="flex min-h-[18px] shrink-0 items-center">
                  <Barare barare={barare} utanBarare={barare.length === 0} namnFor={namnFor} farger={farger} />
                </span>
                <span className="sr-only">
                  {visaAtare && `, ${atesAv(atareIds, personIds, namnFor)}`}
                  {`, ${bararText(barare, namnFor) ?? 'ingen bär än'}`}
                  {data.kanAndra && '. Välj vem som bär och äter, ändra eller ta bort'}
                </span>
              </>
            )
            const stil = 'flex w-full min-h-11 items-start gap-1.5 py-2 text-left text-sm leading-snug'
            return (
              <li key={rad.id} className="border-t border-border">
                {data.kanAndra ? (
                  <button
                    type="button"
                    onClick={() => onVem(rad)}
                    className={cn(stil, '-mx-2 w-[calc(100%+1rem)] rounded-md px-2 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring')}
                  >
                    {innehall}
                  </button>
                ) : (
                  <>
                    <div className={stil}>{innehall}</div>
                    {/* En läsare kan inte öppna saken, så hela varningen står här i stället för den korta. */}
                    <Kostvarningar varningar={kost.varningar} className="pb-2 text-xs" />
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {data.kanAndra && (
        // Plusset i nedre högra hörnet: gult när listan är tom, annars diskret grått som i måltiderna. Tryckytan är 44 px.
        <IkonKnapp etikett={`Lägg till i ${SNACKS_OCH_FIKA}`} onClick={() => onLaggTill(null)} className="group/plus absolute right-1 bottom-1">
          {rader.length === 0 ? (
            <span className="flex size-8 items-center justify-center rounded-full bg-hjortron text-yta-stark transition-transform group-hover/plus:scale-110">
              <Plus className="size-5" strokeWidth={2.5} aria-hidden />
            </span>
          ) : (
            <span className="flex size-8 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors group-hover/plus:bg-primary-soft group-hover/plus:text-primary group-focus-visible/plus:bg-primary-soft group-focus-visible/plus:text-primary">
              <Plus className="size-4" strokeWidth={2.25} aria-hidden />
            </span>
          )}
        </IkonKnapp>
      )}

      {borttagen && (
        <div data-angra-turen role="status" className={cn('border-t border-border p-3', data.kanAndra && 'pr-14')}>
          <Angra namn={borttagen} onAngra={onAngra} sparar={aterstaller} />
        </div>
      )}
    </section>
  )
}
