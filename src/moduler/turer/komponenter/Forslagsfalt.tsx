import { useId, useState, type KeyboardEvent } from 'react'
import { Input } from '@/components/ui/input'
import { MAX_TEXT } from '@/moduler/turer/logik/etapper'
import { cn } from '@/lib/utils'

/** En rad i listan: namnet, en rad under och till exempel hur långt det är till höger. */
export interface Falt {
  nyckel: string
  ort: string
  under?: string
  hoger?: string
}

/**
 * Ett textfält med förslag på platser. Förslagen visas när fältet får fokus. Pilarna flyttar i listan, Enter väljer och
 * Esc stänger. Används av Platsfalt och FranTill.
 */
export function Forslagsfalt<T extends Falt>({
  id,
  varde,
  forslag,
  onAndra,
  onValj,
  placeholder,
  autoFocus = false,
  valjForsta = false,
  ram = 'relative',
  className,
}: {
  id: string
  varde: string
  forslag: readonly T[]
  onAndra: (text: string) => void
  onValj: (plats: T) => void
  placeholder?: string
  autoFocus?: boolean
  /** Man har skrivit något som måste väljas i listan: Enter väljer det första, och hela namnet står också kvar som förslag. */
  valjForsta?: boolean
  /** Klassen på ramen runt fältet. Listan ligger under närmaste relative. */
  ram?: string
  className?: string
}) {
  const listId = useId()
  const [oppen, setOppen] = useState(false)
  const [aktiv, setAktiv] = useState(-1)
  // Har man redan valt platsen behövs inget förslag på samma.
  const alternativ = forslag.filter((f) => valjForsta || f.ort.toLowerCase() !== varde.trim().toLowerCase())
  const visas = oppen && alternativ.length > 0
  const aktivt = visas && aktiv < alternativ.length ? aktiv : -1

  function valj(p: T) {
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
    } else if (e.key === 'Enter' && visas && (aktivt >= 0 || valjForsta)) {
      e.preventDefault()
      valj(alternativ[Math.max(0, aktivt)])
    } else if (e.key === 'Escape' && visas) {
      e.preventDefault()
      e.stopPropagation()
      setOppen(false)
    }
  }

  return (
    <div className={ram}>
      <Input
        className={className}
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
              key={f.nyckel}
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
                {f.under && <span className="block text-sm text-muted-foreground">{f.under}</span>}
              </span>
              {f.hoger && <span className="shrink-0 font-semibold tabular-nums">{f.hoger}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
