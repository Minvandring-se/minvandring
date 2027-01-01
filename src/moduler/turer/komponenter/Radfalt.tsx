import { Plus, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Input } from '@/components/ui/input'
import { textlankStil } from '@/components/ui/knappStil'

/**
 * Flera korta svar, ett per rad. Enter i den sista ifyllda raden ger en ny rad, och krysset tar bort en. Det finns alltid
 * minst en rad. etikett läses upp med radens nummer.
 */
export function Radfalt({ etikett, rader, exempel, max, maxTecken, onAndra }: { etikett: string; rader: readonly string[]; exempel: string; max: number; maxTecken: number; onAndra: (rader: string[]) => void }) {
  const lista = useRef<HTMLUListElement>(null)
  const falt = (i: number) => lista.current?.querySelectorAll('input')[i]
  /** Raden som ska få fokus när listan har ritats om. */
  const fokus = useRef<number | null>(null)
  useEffect(() => {
    if (fokus.current === null) return
    lista.current?.querySelectorAll('input')[fokus.current]?.focus()
    fokus.current = null
  }, [rader.length])

  function ny() {
    // Finns en tom rad redan används den.
    const tom = rader.findIndex((r) => !r.trim())
    if (tom >= 0) return falt(tom)?.focus()
    fokus.current = rader.length
    onAndra([...rader, ''])
  }

  return (
    <div>
      <ul ref={lista} className="space-y-2">
        {rader.map((rad, i) => (
          <li key={i} className="flex gap-1">
            <Input
              aria-label={`${etikett} Rad ${i + 1}`}
              value={rad}
              maxLength={maxTecken}
              placeholder={i === 0 ? exempel : undefined}
              enterKeyHint={rader.length < max ? 'next' : undefined}
              onChange={(e) => onAndra(rader.map((r, j) => (j === i ? e.target.value : r)))}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing || !rad.trim() || rader.length >= max) return
                e.preventDefault()
                ny()
              }}
            />
            {rader.length > 1 && (
              <IkonKnapp
                etikett={`Ta bort rad ${i + 1}`}
                onClick={() => {
                  fokus.current = Math.max(0, i - 1)
                  onAndra(rader.filter((_, j) => j !== i))
                }}
              >
                <X className="size-5" aria-hidden />
              </IkonKnapp>
            )}
          </li>
        ))}
      </ul>
      {rader.length < max && (
        <button type="button" onClick={ny} className={textlankStil}>
          <Plus className="size-4" aria-hidden />
          Lägg till en rad
        </button>
      )}
    </div>
  )
}
