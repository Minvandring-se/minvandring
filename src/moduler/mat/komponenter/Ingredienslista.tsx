import { Plus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { textknappStil } from '@/components/ui/knappStil'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { IngrediensSok } from '@/moduler/mat/komponenter/IngrediensSok'
import { ENHETER } from '@/moduler/mat/logik/handla'
import { faltFranLivsmedel } from '@/moduler/mat/logik/livsmedel'
import { formateraKcal, mangdrubrik, naringForRader, naringstext, orimligPortion, TOM_INGREDIENS, tolkaRattformular, type Ingrediensfalt } from '@/moduler/mat/logik/mat'
import { varunamnFor, type Katalogforslag } from '@/moduler/mat/logik/varukatalog'
import { gramPerEnhet, viktFor } from '@/moduler/mat/logik/vanligaIngredienser'
import type { VanligMedNaring } from '@/moduler/mat/hookar/useVanligaIngredienser'
import type { Vara } from '@/lib/typer'
import { formateraVikt } from '@/lib/viktformat'
import { cn } from '@/lib/utils'

/** Vikten skrivs för sig bara när enheten inte är en vikt. */
const behoverVikt = (enhet: string) => enhet !== 'g' && enhet !== 'kg'

/** En vara som föreslås, med kcal och protein som fylls i när man väljer den. */
export type Varuforslag = Pick<Vara, 'namn' | 'kcal_per_100g' | 'protein_per_100g' | 'varukatalog_id'>

/** Fälten för en vara som föreslås, så att kcal och protein fylls i när man väljer den. */
function faltForVara(vara: Varuforslag): Pick<Ingrediensfalt, 'vara' | 'kcal' | 'protein' | 'varukatalogId'> {
  return {
    vara: vara.namn,
    kcal: vara.kcal_per_100g?.toString() ?? '',
    protein: vara.protein_per_100g?.toString().replace('.', ',') ?? '',
    varukatalogId: vara.varukatalog_id ?? null,
  }
}

/** Fälten för en vara ur varukatalogen: namnet, kcal och protein, och kopplingen som ger allergenerna. */
function faltForKatalogvara(v: Katalogforslag): Pick<Ingrediensfalt, 'vara' | 'kcal' | 'protein' | 'varukatalogId'> {
  return {
    vara: varunamnFor(v),
    kcal: String(v.kcal_per_100g),
    protein: v.protein_per_100g === null ? '' : String(Math.round(v.protein_per_100g * 10) / 10).replace('.', ','),
    varukatalogId: v.id,
  }
}

/** Fälten för en vanlig ingrediens: namnet, den förvalda enheten, kcal och protein, och vikten per st och dl. */
function faltForVanlig(v: VanligMedNaring): Pick<Ingrediensfalt, 'vara' | 'enhet' | 'kcal' | 'protein' | 'varukatalogId' | 'vikter'> {
  return {
    ...faltFranLivsmedel(v),
    vara: v.namn,
    enhet: v.enhet,
    varukatalogId: null,
    vikter: { gPerSt: v.gPerSt, gPerDl: v.gPerDl },
  }
}

/**
 * Ingredienserna i en egen rätt eller ett recept, en rad per ingrediens: sökfältet (livsmedel, butiksvaror och de
 * varor som finns) med mängd och enhet bredvid när listan är minst 640 px bred, och under annars. Under raden står näringen från valet,
 * eller "Ange näring själv". Mängderna skrivs för portioner portioner (null: per portion). Summan per portion står sist.
 */
export function Ingredienslista({
  id,
  falt,
  onAndra,
  varor,
  varuetikett,
  portioner,
}: {
  id: string
  falt: readonly Ingrediensfalt[]
  onAndra: (falt: Ingrediensfalt[]) => void
  varor: readonly Varuforslag[]
  /** Etiketten på varorna som redan finns, till exempel "I turen". */
  varuetikett: string
  /** Hur många portioner mängderna gäller. null: per portion. */
  portioner: number | null
}) {
  // Raderna där fälten för kcal och protein är utfällda.
  const [naringOppen, setNaringOppen] = useState<ReadonlySet<number>>(new Set())
  // Raden som just lades till, så att den får fokus.
  const [ny, setNy] = useState<number | null>(null)
  useEffect(() => {
    if (ny !== null) document.getElementById(`${id}-vara-${ny}`)?.focus()
  }, [ny, id])

  function andra(i: number, del: Partial<Ingrediensfalt>) {
    onAndra(
      falt.map((rad, j) => {
        if (j !== i) return rad
        const nyRad = { ...rad, ...del }
        // Skriver man ett annat namn gäller inte kopplingen till varukatalogen längre.
        if (del.vara !== undefined && !('varukatalogId' in del) && del.vara.trim().toLowerCase() !== rad.vara.trim().toLowerCase()) nyRad.varukatalogId = null
        // Detsamma gäller vikterna från en vanlig ingrediens. Med dem räknas vikten från mängden och enheten.
        if (del.vara !== undefined && !('vikter' in del) && del.vara.trim().toLowerCase() !== rad.vara.trim().toLowerCase()) nyRad.vikter = null
        if (nyRad.vikter && behoverVikt(nyRad.enhet) && gramPerEnhet(nyRad.vikter, nyRad.enhet) !== null) nyRad.gram = viktFor(nyRad.vikter, nyRad.mangd, nyRad.enhet)
        // Väljer man en vara som finns fylls kcal och protein i, om de är tomma.
        const finns = del.vara !== undefined ? varor.find((v) => v.namn.toLowerCase() === del.vara!.trim().toLowerCase()) : undefined
        if (finns) {
          const kand = faltForVara(finns)
          return { ...nyRad, kcal: nyRad.kcal || kand.kcal, protein: nyRad.protein || kand.protein, varukatalogId: nyRad.varukatalogId ?? kand.varukatalogId }
        }
        return nyRad
      }),
    )
  }

  function taBort(i: number) {
    onAndra(falt.filter((_, j) => j !== i))
    setNaringOppen((o) => new Set([...o].filter((j) => j !== i).map((j) => (j > i ? j - 1 : j))))
  }

  const tolkat = tolkaRattformular('namn', falt, portioner ?? 1)
  const portion = tolkat.ok && tolkat.rader.length > 0 ? naringForRader(tolkat.rader) : null

  return (
    <fieldset className="@container min-w-0 space-y-3">
      <legend className="text-sm font-medium">{mangdrubrik(portioner)}</legend>
      {falt.map((rad, i) => {
        const naring = naringstext(rad)
        const oppen = naringOppen.has(i)
        return (
          <div key={i} className="space-y-2 rounded-ruta border border-border p-3">
            {/* Namnet på egen rad, och mängd och enhet under. På en rad när listan är minst 640 px bred. */}
            <div className="flex flex-col gap-2 @[40rem]:flex-row @[40rem]:items-end">
              <div className="min-w-0 flex-1 space-y-1">
                <label htmlFor={`${id}-vara-${i}`} className="block text-xs leading-tight text-muted-foreground">
                  Ingrediens {i + 1}
                </label>
                <IngrediensSok
                  id={`${id}-vara-${i}`}
                  varde={rad.vara}
                  varor={varor}
                  onAndra={(text) => andra(i, { vara: text })}
                  onValjVanlig={(v) => andra(i, faltForVanlig(v))}
                  onValjVara={(v) => andra(i, faltForVara(v))}
                  // Värdena kopieras och går att ändra. Raden pekar inte på livsmedlet efteråt.
                  onValjLivsmedel={(l) => andra(i, { vara: l.namn, ...faltFranLivsmedel(l), varukatalogId: null })}
                  onValjKatalogvara={(v) => andra(i, faltForKatalogvara(v))}
                  varuetikett={varuetikett}
                />
              </div>
              <div className="flex items-end gap-2">
                <Tal id={`${id}-mangd-${i}`} etikett="Mängd" varde={rad.mangd} onAndra={(v) => andra(i, { mangd: v })} className="w-24" />
                <div className="w-24 space-y-1">
                  <label htmlFor={`${id}-enhet-${i}`} className="block text-xs leading-tight text-muted-foreground">
                    Enhet
                  </label>
                  <Select id={`${id}-enhet-${i}`} value={rad.enhet} onChange={(e) => andra(i, { enhet: e.target.value })}>
                    {ENHETER.map((e) => (
                      <option key={e} value={e}>
                        {e}
                      </option>
                    ))}
                  </Select>
                </div>
                <Button type="button" variant="ghost" size="ikon" className="ml-auto @[40rem]:ml-0" aria-label={`Ta bort ingrediens ${i + 1}`} onClick={() => taBort(i)}>
                  <X className="size-4" aria-hidden />
                </Button>
              </div>
            </div>
            {behoverVikt(rad.enhet) && rad.vikter && gramPerEnhet(rad.vikter, rad.enhet) !== null ? (
              <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                <span className="tabular-nums">
                  {rad.gram ? `Väger ca ${rad.gram} g` : `1 ${rad.enhet} väger ca ${formateraGram(gramPerEnhet(rad.vikter, rad.enhet)!)}`}
                </span>
                <button type="button" className={cn(textknappStil, 'min-h-11 text-xs')} onClick={() => {
                    andra(i, { vikter: null })
                    // Fältet för vikten tar knappens plats, så fokus flyttas dit.
                    requestAnimationFrame(() => document.getElementById(`${id}-gram-${i}`)?.focus())
                  }}>
                  Ändra vikt
                  <span className="sr-only"> för ingrediens {i + 1}</span>
                </button>
              </p>
            ) : behoverVikt(rad.enhet) && (
              <div className="space-y-1">
                <Tal id={`${id}-gram-${i}`} etikett="Väger, i gram" varde={rad.gram} onAndra={(v) => andra(i, { gram: v })} className="w-32" />
                {rad.mangd.trim() !== '' && rad.gram.trim() === '' && <p className="text-xs text-muted-foreground">Skriv vikten om energin ska räknas med.</p>}
              </div>
            )}
            {oppen ? (
              <div className="grid grid-cols-2 gap-2">
                <Tal id={`${id}-kcal-${i}`} etikett="Kcal per 100 g" varde={rad.kcal} onAndra={(v) => andra(i, { kcal: v })} />
                <Tal id={`${id}-protein-${i}`} etikett="Protein per 100 g" varde={rad.protein} onAndra={(v) => andra(i, { protein: v })} />
              </div>
            ) : (
              <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                {naring && <span className="tabular-nums">{naring}</span>}
                {(naring || rad.vara.trim()) && (
                  <button type="button" className={cn(textknappStil, 'min-h-11 text-xs')} onClick={() => setNaringOppen((o) => new Set(o).add(i))}>
                    {naring ? 'Ändra näringen' : 'Ange näring själv'}
                    <span className="sr-only"> för ingrediens {i + 1}</span>
                  </button>
                )}
              </p>
            )}
          </div>
        )
      })}
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          onAndra([...falt, { ...TOM_INGREDIENS }])
          setNy(falt.length)
        }}
      >
        <Plus className="size-4" aria-hidden />
        Lägg till ingrediens
      </Button>
      <p aria-live="polite" className="text-sm tabular-nums">
        {portion && (
          <>
            Per portion: {portion.ofullstandig ? 'minst ' : ''}
            {formateraKcal(portion.kcal)}, {Math.round(portion.proteinG)} g protein och {formateraVikt(portion.gram)}.
            {portion.ofullstandig && <span className="text-muted-foreground"> Några varor saknar vikt, kcal eller protein.</span>}
            {orimligPortion(portion) && <span className="font-medium text-accent-strong"> Ovanligt stor portion. Kontrollera mängderna.</span>}
          </>
        )}
      </p>
    </fieldset>
  )
}

/** Gram med en decimal under 10 g ("0,6 g"), annars hela gram. */
function formateraGram(g: number): string {
  return `${g < 10 ? String(Math.round(g * 10) / 10).replace('.', ',') : Math.round(g)} g`
}

/** Ett fält för ett tal i en ingrediensrad, med etiketten ovanför. */
function Tal({ id, etikett, varde, onAndra, className }: { id: string; etikett: string; varde: string; onAndra: (v: string) => void; className?: string }) {
  return (
    <div className={cn('min-w-0 space-y-1', className)}>
      <label htmlFor={id} className="block text-xs leading-tight text-muted-foreground">
        {etikett}
      </label>
      <Input id={id} inputMode="decimal" className="px-3 tabular-nums" value={varde} onChange={(e) => onAndra(e.target.value)} />
    </div>
  )
}
