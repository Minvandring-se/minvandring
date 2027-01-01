import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { SokFalt } from '@/components/ui/sokfalt'
import { Ikon } from '@/components/ikoner/Ikon'
import { hamtaLeder, hamtaLedstallen } from '@/moduler/turer/hookar/hamtaKartlager'
import { sokPlatser, type Plats } from '@/moduler/turer/hookar/sokPlats'
import { varLeden, sokLeder, type Ledpost } from '@/moduler/turer/logik/kartlager'
import { kmText } from '@/moduler/turer/logik/etapper'
import { platsnamn } from '@/moduler/turer/logik/nytur'
import { sokFranStalle, sokStrackor, type Ledstracka } from '@/moduler/turer/logik/strackor'
import { MINSTA_FORSLAG, tolkaFraga } from '@/moduler/turer/logik/platssok'

/** Hur länge appen väntar efter sista tangenttrycket innan den frågar, så att Photon inte får en fråga per bokstav. */
const VANTA_MS = 400

type Lage = { lage: 'tom' } | { lage: 'soker' } | { lage: 'fel' } | { lage: 'klar'; platser: Plats[] }

const forslagsrad =
  'flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'

/**
 * Sök en led, en ort eller en plats och välj bland förslagen medan man skriver, med landet eller länet till höger.
 * Lederna söks i appens egen lista och visas direkt och först. Orterna kommer från Photon. Förslagen ligger ovanpå det
 * som står under fältet, så att sidan inte hoppar, och stängs med Esc eller ett tryck utanför. Skriver man två stugor på
 * samma led, "Saltoluokta till Kvikkjokk", går det att välja biten mellan dem.
 */
export function OrtSok({ onValj, onValjLed, onValjStracka, doldEtikett = false, placeholder = doldEtikett ? 'Sök led, stuga eller ort' : 'Till exempel Kungsleden' }: { doldEtikett?: boolean; placeholder?: string; onValj: (plats: Plats) => void; onValjLed: (led: Ledpost) => void; /** En del av en led, mellan två ställen. Utan den söks bara hela leder. */ onValjStracka?: (led: Ledpost, stracka: Ledstracka) => void }) {
  const [text, setText] = useState('')
  const [lage, setLage] = useState<Lage>({ lage: 'tom' })
  const [leder, setLeder] = useState<Ledpost[]>([])
  const [strackor, setStrackor] = useState<{ post: Ledpost; stracka: Ledstracka }[]>([])
  const [oppen, setOppen] = useState(false)
  const ram = useRef<HTMLDivElement>(null)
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

  useEffect(() => {
    if (!oppen) return
    const utanfor = (e: PointerEvent) => {
      if (!ram.current?.contains(e.target as Node)) setOppen(false)
    }
    document.addEventListener('pointerdown', utanfor)
    return () => document.removeEventListener('pointerdown', utanfor)
  }, [oppen])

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

  /** Biten mellan två stugor, eller lederna som går förbi den enda man har skrivit. Går ställena inte att hämta söks bara resten. */
  async function sokLangsLederna(t: string) {
    const [alla, stallen] = await Promise.all([hamtaLeder(), hamtaLedstallen()]).catch(() => [[], { leder: {} }] as const)
    if (senast.current !== t) return
    const poster = new Map(alla.map((l) => [l.namn, l]))
    const mellan = sokStrackor(stallen, t)
    setStrackor(
      (mellan.length > 0 ? mellan : sokFranStalle(stallen, t)).flatMap((stracka) => {
        const post = poster.get(stracka.led)
        return post ? [{ post, stracka }] : []
      }),
    )
  }

  function andra(t: string) {
    setText(t)
    setOppen(true)
    senast.current = t
    // Går ledlistan inte att hämta söks bara orterna.
    hamtaLeder().then(
      (alla) => senast.current === t && setLeder(sokLeder(alla, t)),
      () => setLeder([]),
    )
    if (onValjStracka) void sokLangsLederna(t)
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
    setOppen(false)
    setLeder([])
    setStrackor([])
    clearTimeout(timer.current)
    pagaende.current?.abort()
    setLage({ lage: 'tom' })
  }

  const platser = lage.lage === 'klar' ? lage.platser : []
  const antal = leder.length + strackor.length + platser.length
  const visas = oppen && (antal > 0 || lage.lage !== 'tom')

  function tangent(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !visas) return
    // Esc stänger bara förslagen, inte rutan runt om.
    e.preventDefault()
    ram.current?.querySelector('input')?.focus()
    setOppen(false)
  }

  return (
    <div
      ref={ram}
      className="relative"
      onKeyDown={tangent}
      onFocus={() => setOppen(true)}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOppen(false)
      }}
    >
      <SokFalt
        etikett="Sök led, ort eller plats"
        doldEtikett={doldEtikett}
        varde={text}
        onAndra={andra}
        onKlar={direkt}
        placeholder={placeholder}
      />
      <div aria-live="polite">
        {visas && (
          <div className="tunn-scroll absolute inset-x-0 top-full z-30 mt-2 max-h-[min(24rem,50dvh)] divide-y divide-border overflow-y-auto overscroll-contain rounded-ruta border border-border bg-card shadow-lyft">
            {antal > 0 && (
              <ul className="divide-y divide-border" aria-label="Förslag">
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
                      <span className="shrink-0 text-right text-sm text-muted-foreground">Led, {varLeden(l)}</span>
                    </button>
                  </li>
                ))}
                {strackor.map(({ post, stracka }) => {
                  const namn = platsnamn({ namn: post.namn, fran: stracka.fran, till: stracka.till ?? undefined })
                  return (
                    <li key={`${post.namn}-${stracka.fran}-${stracka.till}`}>
                      <button
                        type="button"
                        onClick={() => {
                          onValjStracka?.(post, stracka)
                          valj(namn)
                        }}
                        className={forslagsrad}
                      >
                        <span className="flex min-w-0 items-center gap-2 font-medium">
                          <Ikon namn="ledkryss" storlek={20} className="text-primary" />
                          <span className="min-w-0 break-words">{namn}</span>
                        </span>
                        <span className="shrink-0 text-right text-sm text-muted-foreground">
                          {stracka.till ? post.namn : 'Del av leden'}
                          {stracka.km !== null && <span className="block tabular-nums">{kmText(Math.round(stracka.km))}</span>}
                        </span>
                      </button>
                    </li>
                  )
                })}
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
            {lage.lage === 'soker' && <p className="p-3 text-sm text-muted-foreground">Söker orter …</p>}
            {lage.lage === 'fel' && <p className="p-3 text-sm font-semibold text-accent-strong">Det gick inte att söka orter just nu. Försök igen om en stund.</p>}
            {lage.lage === 'klar' && antal === 0 && <p className="p-3 text-sm text-muted-foreground">Ingen led, ort eller plats hittades.</p>}
            <p className="px-3 py-2 text-sm text-muted-foreground">Från OpenStreetMap, orterna via Photon.</p>
          </div>
        )}
      </div>
    </div>
  )
}
