import { useEffect, useRef, useState } from 'react'
import { SokFalt } from '@/components/ui/sokfalt'
import { sokPlatser, type Plats } from '@/moduler/turer/hookar/sokPlats'
import { MINSTA_FORSLAG, tolkaFraga } from '@/moduler/turer/logik/platssok'

/** Hur länge appen väntar efter sista tangenttrycket innan den frågar, så att Photon inte får en fråga per bokstav. */
const VANTA_MS = 400

type Lage = { lage: 'tom' } | { lage: 'soker' } | { lage: 'fel' } | { lage: 'klar'; platser: Plats[] }

/** Sök en ort eller plats och välj bland förslagen medan man skriver, med länet till höger. */
export function OrtSok({ onValj }: { onValj: (plats: Plats) => void }) {
  const [text, setText] = useState('')
  const [lage, setLage] = useState<Lage>({ lage: 'tom' })
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pagaende = useRef<AbortController | null>(null)

  useEffect(
    () => () => {
      clearTimeout(timer.current)
      pagaende.current?.abort()
    },
    [],
  )

  async function sok(t: string) {
    pagaende.current?.abort()
    const kontroll = new AbortController()
    pagaende.current = kontroll
    setLage({ lage: 'soker' })
    const platser = await sokPlatser(t, kontroll.signal)
    // Ett svar på en äldre text visas inte.
    if (kontroll.signal.aborted) return
    setLage(platser ? { lage: 'klar', platser } : { lage: 'fel' })
  }

  function andra(t: string) {
    setText(t)
    clearTimeout(timer.current)
    pagaende.current?.abort()
    const fraga = tolkaFraga(t)
    if (!fraga || fraga.length < MINSTA_FORSLAG) return setLage({ lage: 'tom' })
    timer.current = setTimeout(() => void sok(fraga), VANTA_MS)
  }

  function direkt(t: string) {
    const fraga = tolkaFraga(t)
    if (!fraga || lage.lage === 'klar' || lage.lage === 'soker') return
    clearTimeout(timer.current)
    void sok(fraga)
  }

  return (
    <div className="space-y-2">
      <SokFalt
        etikett="Sök ort eller plats"
        varde={text}
        onAndra={andra}
        onKlar={direkt}
        placeholder="Till exempel Nynäshamn"
        hjalp="Förslagen kommer medan du skriver. Platssök från OpenStreetMap via Photon."
      />
      <div aria-live="polite">
        {lage.lage === 'soker' && <p className="text-sm text-muted-foreground">Söker …</p>}
        {lage.lage === 'fel' && <p className="text-sm font-semibold text-accent-strong">Det gick inte att söka just nu. Försök igen om en stund.</p>}
        {lage.lage === 'klar' &&
          (lage.platser.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ingen ort eller plats hittades.</p>
          ) : (
            <ul className="divide-y divide-border rounded-ruta border border-border" aria-label="Förslag">
              {lage.platser.map((p) => (
                <li key={`${p.punkt[0]},${p.punkt[1]}`}>
                  <button
                    type="button"
                    onClick={() => {
                      onValj(p)
                      setText(p.namn)
                      setLage({ lage: 'tom' })
                    }}
                    className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                  >
                    <span className="min-w-0 font-medium break-words">{p.namn}</span>
                    {p.lan && <span className="shrink-0 text-right text-sm text-muted-foreground">{p.lan}</span>}
                  </button>
                </li>
              ))}
            </ul>
          ))}
      </div>
    </div>
  )
}
