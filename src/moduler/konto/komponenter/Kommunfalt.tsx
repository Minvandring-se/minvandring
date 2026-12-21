import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { X } from 'lucide-react'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { kommunMedKod, lanFor, sokKommuner, type Kommun } from '@/moduler/konto/logik/kommuner'

/**
 * Hemkommun med förslag medan man skriver ("Um" ger Umeå), som fältet för ingredienser: pilarna flyttar i listan,
 * Enter väljer och Esc stänger. Bara en kommun i listan går att spara. Krysset i fältet tar bort valet.
 */
export function Kommunfalt({ kod, onValj, upptagen }: { kod: string | null; onValj: (kod: string | null) => void; upptagen: boolean }) {
  const id = useId()
  const listId = useId()
  const vald = kommunMedKod(kod)
  const [text, setText] = useState(vald?.namn ?? '')
  const [oppen, setOppen] = useState(false)
  const [aktiv, setAktiv] = useState(-1)
  const forslag = oppen && text.trim() !== (vald?.namn ?? '') ? sokKommuner(text) : []
  const visas = forslag.length > 0
  const aktivt = visas && aktiv < forslag.length ? aktiv : -1
  const altId = (i: number) => `${listId}-${i}`

  function valj(k: Kommun) {
    setText(k.namn)
    setOppen(false)
    setAktiv(-1)
    onValj(k.kod)
  }

  function tangent(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!visas) return setOppen(true)
      e.preventDefault()
      const n = forslag.length
      setAktiv((a) => (e.key === 'ArrowDown' ? (a + 1) % n : a <= 0 ? n - 1 : a - 1))
    } else if (e.key === 'Enter' && visas) {
      e.preventDefault()
      valj(forslag[Math.max(aktivt, 0)])
    } else if (e.key === 'Escape' && visas) {
      e.preventDefault()
      setOppen(false)
    }
  }

  useEffect(() => {
    if (aktivt >= 0) document.getElementById(altId(aktivt))?.scrollIntoView({ block: 'nearest' })
  })

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block font-medium">
        Hemkommun
      </label>
      <div className="relative">
        <Input
          id={id}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={visas}
          aria-controls={listId}
          aria-activedescendant={aktivt >= 0 ? altId(aktivt) : undefined}
          aria-describedby={`${id}-hjalp`}
          autoComplete="off"
          placeholder="Skriv början på kommunen"
          value={text}
          disabled={upptagen}
          onChange={(e) => {
            setText(e.target.value)
            setOppen(true)
            setAktiv(-1)
          }}
          onFocus={() => setOppen(true)}
          // Lämnar man fältet utan att välja står den sparade kommunen kvar.
          onBlur={() => {
            setOppen(false)
            setText(vald?.namn ?? '')
          }}
          onKeyDown={tangent}
          className={vald ? 'pr-12' : undefined}
        />
        {vald && (
          <IkonKnapp
            etikett="Töm hemkommun"
            disabled={upptagen}
            className="absolute top-1/2 right-0.5 -translate-y-1/2"
            onClick={() => {
              setText('')
              onValj(null)
            }}
          >
            <X className="size-4" aria-hidden />
          </IkonKnapp>
        )}
      </div>
      <p id={`${id}-hjalp`} className="text-sm text-muted-foreground">
        {vald ? lanFor(vald) : 'Välj bland förslagen.'}
      </p>
      <div hidden={!visas} className="overflow-hidden rounded-knapp border border-border bg-card">
        <ul id={listId} role="listbox" aria-label="Kommuner" className="divide-y divide-border">
          {forslag.map((k, i) => (
            <li
              key={k.kod}
              id={altId(i)}
              role="option"
              aria-selected={i === aktivt}
              // mousedown, så att fältet inte hinner tappa fokus och stänga listan först.
              onMouseDown={(e) => {
                e.preventDefault()
                valj(k)
              }}
              onMouseEnter={() => setAktiv(i)}
              className={cn('flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-3 px-3 py-2 text-sm', i === aktivt && 'bg-primary-soft ring-2 ring-primary ring-inset')}
            >
              <span className="font-medium">{k.namn}</span>
              <span className="text-muted-foreground">{lanFor(k)}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="sr-only" aria-live="polite">
        {visas ? `${forslag.length} förslag` : ''}
      </p>
    </div>
  )
}
