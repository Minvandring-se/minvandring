import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { BANDLUFT } from '@/components/ui/band'
import { Flikrad } from '@/components/ui/flikrad'
import { Valchips } from '@/components/ui/valchips'
import { useSidtitel } from '@/hooks/useSidtitel'
import { Landskapsfoto } from '@/moduler/start/komponenter/Landskapsbild'
import { SokTillNyTur } from '@/moduler/start/komponenter/SokTillNyTur'
import { dagarFor, LANDSKAP, LANGDER, lederFor, langdFor, Ledkurva, tillPlats, useNyTur, type Landskap, type Langd, type Ledforslag } from '@/moduler/turer'
import { cn } from '@/lib/utils'

/** Skalan i höjdkurvorna är aldrig mindre än så här, så att en led vid havet inte ser ut som ett fjäll. */
const MINSTA_TOPP = 400

/**
 * Hitta: lederna i ett landskap (?landskap=fjall, kust eller skog, annars alla), och hur länge man vill vara ute. Ett
 * tryck på en led öppnar Ny tur med leden ifylld.
 */
export function HittaVandring() {
  const [parametrar] = useSearchParams()
  const vald = LANDSKAP.find((l) => l.nyckel === parametrar.get('landskap'))
  const landskap: Landskap | '' = vald?.nyckel ?? ''
  const [langd, setLangd] = useState<Langd | ''>('')
  const rubrik = vald?.namn ?? 'Alla leder'
  useSidtitel(`Hitta, ${rubrik}`)

  const alla = lederFor(landskap, '')
  const langder = LANGDER.filter((l) => alla.some((led) => langdFor(led) === l.nyckel))
  // Ett val som inte finns i det här landskapet räknas inte, men kommer tillbaka när man byter landskap igen.
  const valdLangd = langder.some((l) => l.nyckel === langd) ? langd : ''
  const leder = lederFor(landskap, valdLangd)
  const topp = Math.max(MINSTA_TOPP, ...leder.map((l) => l.hogst ?? 0))
  const nyTur = useNyTur()

  return (
    <div data-hel-bredd>
      <div className={cn('relative flex h-65 items-end overflow-hidden pb-5 text-pa-bild lg:h-90 lg:pb-9', BANDLUFT)}>
        <Landskapsfoto key={landskap} landskap={landskap || 'fjall'} sizes="100vw" direkt />
        <h1 className="relative mx-auto w-full max-w-[75rem] text-[4rem] leading-none tracking-[-0.045em] text-pa-bild lg:text-8xl">{rubrik}</h1>
      </div>
      <div className={cn('pt-3 pb-12 lg:pt-6 lg:pb-18', BANDLUFT)}>
        <div className="mx-auto w-full max-w-[75rem] space-y-9 lg:space-y-13">
          <div className="space-y-5">
            <Flikrad
              etikett="Landskap"
              aktiv={landskap || 'alla'}
              flikar={[...LANDSKAP.map((l) => ({ nyckel: l.nyckel as string, namn: l.namn, till: `/hitta-vandring?landskap=${l.nyckel}` })), { nyckel: 'alla', namn: 'Alla', till: '/hitta-vandring' }]}
              lank={{ replace: true }}
            />
            {langder.length > 1 && (
              <div className="space-y-3">
                <p className="text-xl font-bold">Hur länge vill ni vara ute?</p>
                <Valchips etikett="Hur länge vill ni vara ute?" alla="Alla" val={langder} vald={valdLangd} onValj={(v) => setLangd(v as Langd | '')} />
              </div>
            )}
          </div>
          <ul className="space-y-10 lg:space-y-13">
            {leder.map((l) => (
              <Led key={l.led} led={l} topp={topp} lank={nyTur.lankTill(tillPlats(l))} />
            ))}
          </ul>
          <section aria-labelledby="annan-led" className="grid gap-4 border-t border-border pt-9 lg:grid-cols-2 lg:items-end lg:gap-12">
            <h2 id="annan-led" className="text-[1.5625rem] leading-tight lg:text-3xl">
              Hittar ni inte rätt led?
            </h2>
            <SokTillNyTur />
          </section>
          <p className="text-sm text-muted-foreground">Lederna och längderna kommer från OpenStreetMap. Dagarna är räknade på 15 km om dagen.</p>
        </div>
      </div>
    </div>
  )
}

function Led({ led, topp, lank }: { led: Ledforslag; topp: number; lank: ReturnType<ReturnType<typeof useNyTur>['lankTill']> }) {
  return (
    <li>
      <Link
        to={lank.to}
        state={lank.state}
        className="group grid gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring lg:grid-cols-[1fr_1.3fr] lg:items-end lg:gap-12"
      >
        <span className="block min-w-0">
          <span className="block text-[1.75rem] leading-[1.08] font-bold tracking-[-0.025em] break-words group-hover:underline group-hover:underline-offset-4 lg:text-[2.125rem]">{led.led}</span>
          <span className="mt-1.5 block">
            {led.km && <b>{led.km} km. </b>}
            <span className="text-muted-foreground">
              {led.vag}
              {led.land && `, ${led.land}`}
              <br />
              Ungefär {dagarFor(led)} dagar
            </span>
          </span>
        </span>
        {led.km && <Ledkurva led={led.led} max={topp} className="h-17 lg:h-21" />}
      </Link>
    </li>
  )
}
