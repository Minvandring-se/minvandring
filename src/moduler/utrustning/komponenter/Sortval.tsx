import type { ReactNode, Ref } from 'react'
import { Select } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { Kategoriikon } from '@/moduler/utrustning/komponenter/Kategoriikon'
import { KATEGORIER, arKategori, kategoriFor, medKategori, medUnderkategori, type Sortfalt } from '@/moduler/utrustning/logik/forrad'
import { sortnamn } from '@/moduler/utrustning/logik/egenProdukt'

/** Ett val som ser ut som en knapp men är en radioknapp, så att det går att nå med tangentbord och skärmläsare. */
// Valt alternativ syns med mer än färg: en tjockare kant (ring inåt, så att inget flyttar sig).
const valbarKlass =
  'flex min-h-11 cursor-pointer items-center rounded-full border border-border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted has-checked:border-primary has-checked:bg-primary-soft has-checked:text-primary has-checked:ring-1 has-checked:ring-primary has-checked:ring-inset has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring'

/**
 * Vilken sort saken är: en rad med sorten och Byt, som fäller ut kategorin och underkategorierna i den. Valet fälls
 * ihop när en underkategori är vald.
 */
export function Sortval<T extends Sortfalt>({
  id,
  falt,
  oppet,
  foreslagen,
  knapp,
  onOppna,
  onValj,
}: {
  id: string
  falt: T
  oppet: boolean
  /** Sorten kommer från namnet och är inte vald av en själv. */
  foreslagen: boolean
  knapp: Ref<HTMLButtonElement>
  onOppna: (oppet: boolean) => void
  /** klar är sant när valet är färdigt och listan ska fällas ihop. */
  onValj: (falt: T, klar: boolean) => void
}) {
  const kategori = falt.kategori ? kategoriFor(falt.kategori) : null
  const under = sortnamn(falt)
  const undernamn: ReactNode = under && kategori && under !== kategori.etikett ? kategori.etikett : null

  return (
    <div className="space-y-2">
      <p id={`${id}-sort`} className="text-sm font-medium">
        Sort
      </p>
      <button
        ref={knapp}
        type="button"
        aria-expanded={oppet}
        aria-controls={`${id}-sortlista`}
        aria-describedby={`${id}-sort`}
        onClick={() => onOppna(!oppet)}
        className="flex min-h-14 w-full items-center gap-3 rounded-knapp border border-muted-foreground/70 bg-card px-3 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {arKategori(falt.kategori) && <Kategoriikon kategori={falt.kategori} storlek={24} />}
        <span className="min-w-0 flex-1">
          <span className={cn('block break-words', kategori ? 'font-medium' : 'text-muted-foreground')}>{under ?? kategori?.etikett ?? 'Välj vad det är'}</span>
          {undernamn && <span className="block text-sm text-muted-foreground">{undernamn}</span>}
        </span>
        <span className="shrink-0 text-sm font-medium text-primary underline underline-offset-4">{oppet ? 'Stäng' : kategori ? 'Byt' : 'Välj'}</span>
      </button>
      {foreslagen && kategori && !oppet && <p className="text-sm text-muted-foreground">Föreslås från namnet.</p>}

      <div id={`${id}-sortlista`} hidden={!oppet} className="space-y-4 rounded-md bg-muted p-3">
        <div className="space-y-1">
          <label htmlFor={`${id}-kategori`} className="block text-sm font-medium">
            Kategori
          </label>
          <Select id={`${id}-kategori`} value={falt.kategori} onChange={(e) => onValj(medKategori(falt, e.target.value), false)}>
            {!kategori && <option value="">Välj kategori</option>}
            {KATEGORIER.map(({ nyckel, etikett }) => (
              <option key={nyckel} value={nyckel}>
                {etikett}
              </option>
            ))}
          </Select>
        </div>
        {/* Visas först när en huvudkategori är vald. */}
        {kategori && (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Vad i {kategori.etikett}?</legend>
            <div className="flex flex-wrap gap-2">
              {kategori.under.map((u) => (
                <label
                  key={u.nyckel}
                  className={valbarKlass}
                  // Ett tryck på knappen är klart. Piltangenterna flyttar bara valet, och deras klick kommer från radioknappen.
                  onClick={(e) => {
                    if (e.target !== e.currentTarget.control) onValj(medUnderkategori(falt, u.nyckel), true)
                  }}
                >
                  <input
                    type="radio"
                    name={`${id}-underkategori`}
                    className="sr-only"
                    checked={falt.underkategori === u.nyckel}
                    onChange={() => onValj(medUnderkategori(falt, u.nyckel), false)}
                  />
                  {u.etikett}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </div>
    </div>
  )
}
