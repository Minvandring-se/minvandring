import { useId, useState, type KeyboardEvent } from 'react'
import { Input } from '@/components/ui/input'
import type { Platsforslag } from '@/moduler/turer/hookar/usePlatsforslag'
import { kmText, MAX_TEXT } from '@/moduler/turer/logik/etapper'
import { hojdText } from '@/moduler/turer/logik/ledhojd'
import { PLATSTYPER } from '@/moduler/turer/logik/platsnamn'
import { cn } from '@/lib/utils'

/**
 * Fältet för en plats i en dag, med stugor och platser som förslag. Förslagen visas när fältet får fokus, med hur
 * långt det är dit och hur mycket det går uppför. Pilarna flyttar i listan, Enter väljer och Esc stänger. Man kan
 * alltid skriva en egen plats.
 */
export function Platsfalt({
  id,
  varde,
  forslag,
  onAndra,
  onValj,
  placeholder,
  autoFocus = false,
}: {
  id: string
  varde: string
  forslag: readonly Platsforslag[]
  onAndra: (text: string) => void
  onValj: (plats: Platsforslag) => void
  placeholder?: string
  autoFocus?: boolean
}) {
  const listId = useId()
  const [oppen, setOppen] = useState(false)
  const [aktiv, setAktiv] = useState(-1)
  // Har man redan valt platsen behövs inget förslag på samma.
  const alternativ = forslag.filter((f) => f.ort.toLowerCase() !== varde.trim().toLowerCase())
  const visas = oppen && alternativ.length > 0
  const aktivt = visas && aktiv < alternativ.length ? aktiv : -1

  function valj(p: Platsforslag) {
    onValj(p)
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
      e.preventDefault()
      valj(alternativ[aktivt])
    } else if (e.key === 'Escape' && visas) {
      e.preventDefault()
      e.stopPropagation()
      setOppen(false)
    }
  }

  return (
    <div className="relative">
      <Input
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visas}
        aria-controls={listId}
        aria-activedescendant={aktivt >= 0 ? `${listId}-${aktivt}` : undefined}
        autoComplete="off"
        autoFocus={autoFocus}
        maxLength={MAX_TEXT}
        value={varde}
        placeholder={placeholder}
        onFocus={(e) => {
          // Med platsen markerad skriver man över den direkt.
          e.target.select()
          setOppen(!autoFocus || varde === '')
        }}
        onClick={() => setOppen(true)}
        onBlur={() => setOppen(false)}
        onChange={(e) => {
          onAndra(e.target.value)
          setOppen(true)
          setAktiv(-1)
        }}
        onKeyDown={tangent}
      />
      {visas && (
        <ul id={listId} role="listbox" aria-label="Förslag" className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-ruta border border-border bg-card py-1 shadow-soft">
          {alternativ.map((f, i) => (
            <li
              key={`${f.ort} ${f.punkt.join()}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === aktivt}
              // Fältet behåller fokus, annars stängs listan innan trycket räknas.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => valj(f)}
              className={cn('flex min-h-12 cursor-pointer items-center justify-between gap-3 px-3 py-1.5 transition-colors hover:bg-muted', i === aktivt && 'bg-muted')}
            >
              <span className="min-w-0">
                <span className="block font-medium break-words">{f.ort}</span>
                <span className="block text-sm text-muted-foreground">
                  {PLATSTYPER[f.typ]}
                  {f.vag?.profil && `, ${hojdText(f.vag.profil.upp)} upp`}
                </span>
              </span>
              {f.vag && <span className="shrink-0 font-semibold tabular-nums">{kmText(Math.round(f.vag.langd * 10) / 10)}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
