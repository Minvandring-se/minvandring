import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { Bricka } from '@/components/ui/bricka'
import { Input } from '@/components/ui/input'
import { useLivsmedelForslag, type Livsmedelsforslag } from '@/moduler/mat/hookar/useLivsmedelForslag'
import { useVarukatalogForslag } from '@/moduler/mat/hookar/useVarukatalogForslag'
import { KATEGORIETIKETT, varuniva } from '@/moduler/mat/logik/varukatalog'
import { blandaForslag, MAX_INGREDIENSFORSLAG } from '@/moduler/mat/logik/ingrediensforslag'
import { sokniva } from '@/lib/sok'
import type { Katalogforslag } from '@/moduler/mat/logik/varukatalog'
import { allergenetikett, type Allergen } from '@/moduler/mat/logik/kost'
import { TILLSTAND_ETIKETT } from '@/moduler/mat/logik/livsmedel'
import type { Vara } from '@/lib/typer'
import { cn } from '@/lib/utils'
import { uppraknade } from '@/lib/texter'

/** En vara som redan finns i turen eller i ens recept. */
export type Varuforslag = Pick<Vara, 'namn' | 'kcal_per_100g' | 'protein_per_100g'>

type Alternativ = { typ: 'vara'; vara: Varuforslag } | { typ: 'katalog'; katalog: Katalogforslag } | { typ: 'livsmedel'; livsmedel: Livsmedelsforslag }

/**
 * Fältet för en ingrediens med förslag medan man skriver, i sökordningen (sokniva): varor som redan finns i turen
 * eller i ens recept, baslivsmedel från Livsmedelsverket med tillstånd (torr, rå eller tillagad) och kcal per 100 g,
 * och butiksvaror. Pilarna
 * flyttar i listan, Enter väljer och Esc stänger. Man kan alltid skriva en egen vara utan att välja något.
 */
export function IngrediensSok({
  id,
  varde,
  varor,
  onAndra,
  onValjVara,
  onValjLivsmedel,
  onValjKatalogvara,
  varuetikett = 'I turen',
}: {
  id: string
  varde: string
  varor: readonly Varuforslag[]
  onAndra: (text: string) => void
  onValjVara: (vara: Varuforslag) => void
  onValjLivsmedel: (livsmedel: Livsmedelsforslag) => void
  /** En märkesvara ur varukatalogen, med kända allergener. */
  onValjKatalogvara: (vara: Katalogforslag) => void
  /** Brickan på varuförslagen: "I turen", eller "I dina recept" i receptformuläret. */
  varuetikett?: string
}) {
  const listId = useId()
  const [oppen, setOppen] = useState(false)
  const [aktiv, setAktiv] = useState(-1)
  const livsmedel = useLivsmedelForslag(oppen ? varde : '', MAX_INGREDIENSFORSLAG)
  const katalog = useVarukatalogForslag(oppen ? varde : '', MAX_INGREDIENSFORSLAG)
  const sok = varde.trim().toLowerCase()
  const varuforslag = sok ? varor.filter((v) => v.namn.toLowerCase() !== sok) : []
  // En gemensam sökordning: på samma nivå först turens varor, sedan livsmedel och sist butiksvaror.
  const alternativ = blandaForslag<Alternativ>([
    ...varuforslag.flatMap((vara) => {
      const niva = sokniva(vara.namn, varde)
      return niva === null ? [] : [{ sak: { typ: 'vara' as const, vara }, niva, kalla: 1 }]
    }),
    ...livsmedel.map((l) => ({ sak: { typ: 'livsmedel' as const, livsmedel: l }, niva: sokniva(l.namn, varde) ?? 4, kalla: 2 })),
    ...katalog.map((k) => ({ sak: { typ: 'katalog' as const, katalog: k }, niva: varuniva(k, varde) ?? 4, kalla: 3 })),
  ])
  const visas = oppen && alternativ.length > 0
  const aktivt = visas && aktiv >= 0 && aktiv < alternativ.length ? aktiv : -1

  function valj(a: Alternativ) {
    if (a.typ === 'vara') onValjVara(a.vara)
    else if (a.typ === 'katalog') onValjKatalogvara(a.katalog)
    else onValjLivsmedel(a.livsmedel)
    setOppen(false)
    setAktiv(-1)
  }

  function tangent(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!visas) return setOppen(true)
      e.preventDefault()
      const n = alternativ.length
      setAktiv((a) => (e.key === 'ArrowDown' ? (a + 1) % n : a <= 0 ? n - 1 : a - 1))
    } else if (e.key === 'Enter' && aktivt >= 0) {
      // Enter väljer förslaget i stället för att skicka formuläret.
      e.preventDefault()
      valj(alternativ[aktivt])
    } else if (e.key === 'Escape' && visas) {
      e.preventDefault()
      setOppen(false)
    }
  }

  const altId = (i: number) => `${listId}-${i}`

  // Det aktiva förslaget skrollas fram, så att det syns även längst ner i en panel som skrollar.
  useEffect(() => {
    if (aktivt >= 0) document.getElementById(altId(aktivt))?.scrollIntoView({ block: 'nearest' })
  })

  return (
    <div className="space-y-1.5">
      <Input
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visas}
        aria-controls={listId}
        aria-activedescendant={aktivt >= 0 ? altId(aktivt) : undefined}
        autoComplete="off"
        value={varde}
        onChange={(e) => {
          onAndra(e.target.value)
          setOppen(true)
          setAktiv(-1)
        }}
        onFocus={() => setOppen(true)}
        onBlur={() => setOppen(false)}
        onKeyDown={tangent}
      />
      <div hidden={!visas} className="overflow-hidden rounded-knapp border border-border bg-card">
        <ul id={listId} role="listbox" aria-label="Förslag" className="divide-y divide-border">
          {alternativ.map((a, i) => (
            <li
              key={a.typ === 'vara' ? `v-${a.vara.namn}` : a.typ === 'katalog' ? `k-${a.katalog.id}` : `l-${a.livsmedel.nummer}`}
              id={altId(i)}
              role="option"
              aria-selected={i === aktivt}
              // mousedown i stället för click, så att fältet inte hinner tappa fokus och stänga listan först.
              onMouseDown={(e) => {
                e.preventDefault()
                valj(a)
              }}
              onMouseEnter={() => setAktiv(i)}
              className={cn('flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 text-sm', i === aktivt && 'bg-primary-soft ring-2 ring-primary ring-inset')}
            >
              {a.typ === 'vara' ? (
                <Rad namn={a.vara.namn} kcal={a.vara.kcal_per_100g} etikett={varuetikett} />
              ) : a.typ === 'katalog' ? (
                <Rad namn={`${a.katalog.marke} ${a.katalog.namn}`} kcal={a.katalog.kcal_per_100g} etikett={KATEGORIETIKETT[a.katalog.kategori]} allergener={a.katalog.allergener} visaOkanda />
              ) : <Rad namn={a.livsmedel.namn} kcal={a.livsmedel.kcal_per_100g} etikett={a.livsmedel.tillstand ? TILLSTAND_ETIKETT[a.livsmedel.tillstand] : null} allergener={a.livsmedel.allergener} visaOkanda />}
            </li>
          ))}
        </ul>
        {alternativ.some((a) => a.typ === 'livsmedel') && <p className="border-t border-border px-3 py-1.5 text-xs text-muted-foreground">Näringsvärden från Livsmedelsverket</p>}
      </div>
      {/* Antalet förslag läses upp när listan öppnas eller ändras, eftersom förslagen kommer efter en kort paus. */}
      <p className="sr-only" aria-live="polite">
        {visas ? `${alternativ.length} förslag` : ''}
      </p>
    </div>
  )
}

/** Ett förslag: namnet, tillståndet och kcal per 100 g, och för baslivsmedel de allergener som är kända. */
function Rad({ namn, kcal, etikett, allergener = null, visaOkanda = false }: { namn: string; kcal: number | null; etikett: string | null; allergener?: readonly Allergen[] | null; visaOkanda?: boolean }) {
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="break-words">{namn}</span>
        {etikett && <Bricka>{etikett}</Bricka>}
        {allergener && allergener.length > 0 && (
          <span className="block w-full text-xs text-muted-foreground">Innehåller {uppraknade(allergener.map((a) => allergenetikett(a).toLowerCase()))}</span>
        )}
        {visaOkanda && allergener === null && <span className="block w-full text-xs text-muted-foreground">Allergener okända</span>}
      </span>
      {kcal !== null && (
        <span className="shrink-0 text-muted-foreground tabular-nums">
          {kcal} kcal per 100 g
        </span>
      )}
    </>
  )
}
