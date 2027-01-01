import { useEffect, useRef, useState } from 'react'
import { SokFalt } from '@/components/ui/sokfalt'

/**
 * Sökningen i Mitt förråd, som filtrerar listan direkt. Texten hålls i fältet medan man skriver, eftersom adressen
 * uppdateras efter fältet. Ändras sökningen utifrån (till exempel Visa hela förrådet) medan fältet inte har fokus
 * följer fältet med.
 */
export function Forradssok({ sok, onSok }: { sok: string; onSok: (sok: string) => void }) {
  const [text, setText] = useState(sok)
  const del = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!del.current?.contains(document.activeElement)) setText(sok)
  }, [sok])
  return (
    <div ref={del} className="min-w-0 flex-1">
      <SokFalt
        etikett="Sök bland dina saker"
        doldEtikett
        varde={text}
        onAndra={(t) => {
          setText(t)
          onSok(t)
        }}
        placeholder="Sök bland dina saker"
      />
    </div>
  )
}
