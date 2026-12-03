import { useState } from 'react'
import { SokFalt } from '@/components/ui/sokfalt'
import { sokPlatser, type Plats } from '@/moduler/turer/hookar/sokPlats'

/**
 * Sök en ort eller plats och välj bland träffarna, med länet till höger. Söker när man trycker Enter eller lämnar
 * fältet, aldrig medan man skriver, som OpenStreetMaps villkor för platssöket kräver.
 */
export function OrtSok({ onValj }: { onValj: (plats: Plats) => void }) {
  const [text, setText] = useState('')
  const [sokt, setSokt] = useState('')
  const [lage, setLage] = useState<{ lage: 'tom' } | { lage: 'soker' } | { lage: 'fel' } | { lage: 'klar'; platser: Plats[] }>({ lage: 'tom' })

  async function sok(fraga: string) {
    const t = fraga.trim()
    if (t === sokt) return
    setSokt(t)
    if (t.length < 2) return setLage({ lage: 'tom' })
    setLage({ lage: 'soker' })
    const platser = await sokPlatser(t)
    setLage(platser ? { lage: 'klar', platser } : { lage: 'fel' })
  }

  return (
    <div className="space-y-2">
      <SokFalt
        etikett="Sök ort eller plats"
        varde={text}
        onAndra={(t) => {
          setText(t)
          if (t === '') {
            setSokt('')
            setLage({ lage: 'tom' })
          }
        }}
        onKlar={sok}
        placeholder="Till exempel Nynäshamn"
        hjalp="Tryck Enter för att söka. Platssök från OpenStreetMap."
      />
      {lage.lage === 'soker' && <p className="text-sm text-muted-foreground">Söker …</p>}
      {lage.lage === 'fel' && <p className="text-sm font-semibold text-accent-strong">Det gick inte att söka just nu. Försök igen om en stund.</p>}
      {lage.lage === 'klar' &&
        (lage.platser.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ingen ort eller plats hittades.</p>
        ) : (
          <ul className="divide-y divide-border rounded-ruta border border-border" aria-label="Träffar">
            {lage.platser.map((p) => (
              <li key={`${p.punkt[0]},${p.punkt[1]}`}>
                <button
                  type="button"
                  onClick={() => {
                    onValj(p)
                    setLage({ lage: 'tom' })
                  }}
                  className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="min-w-0 font-medium break-words">{p.namn || 'Namnlös plats'}</span>
                  {p.lan && <span className="shrink-0 text-right text-sm text-muted-foreground">{p.lan}</span>}
                </button>
              </li>
            ))}
          </ul>
        ))}
    </div>
  )
}
