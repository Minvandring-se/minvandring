import { useEffect, useRef, useState } from 'react'
import { SokFalt } from '@/components/ui/sokfalt'
import { Ikon } from '@/components/ikoner/Ikon'
import { hamtaLeder } from '@/moduler/turer/hookar/hamtaKartlager'
import { sokPlatser, type Plats } from '@/moduler/turer/hookar/sokPlats'
import { landText, sokLeder, type Ledpost } from '@/moduler/turer/logik/kartlager'
import { MINSTA_FORSLAG, tolkaFraga } from '@/moduler/turer/logik/platssok'

/** Hur länge appen väntar efter sista tangenttrycket innan den frågar, så att Photon inte får en fråga per bokstav. */
const VANTA_MS = 400

type Lage = { lage: 'tom' } | { lage: 'soker' } | { lage: 'fel' } | { lage: 'klar'; platser: Plats[] }

const forslagsrad =
  'flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'

/**
 * Sök en led, en ort eller en plats och välj bland förslagen medan man skriver, med landet eller länet till höger.
 * Lederna söks i appens egen lista och visas direkt och först. Orterna kommer från Photon.
 */
export function OrtSok({ onValj, onValjLed, doldEtikett = false, lugn = false, placeholder = doldEtikett ? 'Sök led, stuga eller ort' : 'Till exempel Kungsleden' }: { doldEtikett?: boolean; /** Hjälptexten med källan visas först när man har börjat skriva. */ lugn?: boolean; placeholder?: string; onValj: (plats: Plats) => void; onValjLed: (led: Ledpost) => void }) {
  const [text, setText] = useState('')
  const [lage, setLage] = useState<Lage>({ lage: 'tom' })
  const [leder, setLeder] = useState<Ledpost[]>([])
  const senast = useRef('')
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
    senast.current = t
    // Går ledlistan inte att hämta söks bara orterna.
    hamtaLeder().then(
      (alla) => senast.current === t && setLeder(sokLeder(alla, t)),
      () => setLeder([]),
    )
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

  function valj(namn: string) {
    senast.current = ''
    setText(namn)
    setLeder([])
    clearTimeout(timer.current)
    pagaende.current?.abort()
    setLage({ lage: 'tom' })
  }

  const platser = lage.lage === 'klar' ? lage.platser : []

  return (
    <div className="space-y-2">
      <SokFalt
        etikett="Sök led, ort eller plats"
        doldEtikett={doldEtikett}
        varde={text}
        onAndra={andra}
        onKlar={direkt}
        placeholder={placeholder}
        hjalp={lugn && !text ? undefined : 'Förslagen kommer medan du skriver. Från OpenStreetMap, orterna via Photon.'}
      />
      <div aria-live="polite" className="space-y-2">
        {leder.length + platser.length > 0 && (
          <ul className="divide-y divide-border rounded-ruta border border-border bg-background" aria-label="Förslag">
            {leder.map((l) => (
              <li key={`led-${l.namn}`}>
                <button
                  type="button"
                  onClick={() => {
                    onValjLed(l)
                    valj(l.namn)
                  }}
                  className={forslagsrad}
                >
                  <span className="flex min-w-0 items-center gap-2 font-medium">
                    <Ikon namn="ledkryss" storlek={20} className="text-primary" />
                    <span className="min-w-0 break-words">{l.namn}</span>
                  </span>
                  <span className="shrink-0 text-right text-sm text-muted-foreground">Led, {landText(l.land)}</span>
                </button>
              </li>
            ))}
            {platser.map((p) => (
              <li key={`${p.punkt[0]},${p.punkt[1]}`}>
                <button
                  type="button"
                  onClick={() => {
                    onValj(p)
                    valj(p.namn)
                  }}
                  className={forslagsrad}
                >
                  <span className="min-w-0 font-medium break-words">{p.namn}</span>
                  {p.lan && <span className="shrink-0 text-right text-sm text-muted-foreground">{p.lan}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
        {lage.lage === 'soker' && <p className="text-sm text-muted-foreground">Söker orter …</p>}
        {lage.lage === 'fel' && <p className="text-sm font-semibold text-accent-strong">Det gick inte att söka orter just nu. Försök igen om en stund.</p>}
        {lage.lage === 'klar' && leder.length + platser.length === 0 && <p className="text-sm text-muted-foreground">Ingen led, ort eller plats hittades.</p>}
      </div>
    </div>
  )
}
