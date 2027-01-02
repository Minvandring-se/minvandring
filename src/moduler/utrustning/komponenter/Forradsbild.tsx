import { useState, type CSSProperties } from 'react'
import { Delval } from '@/components/ui/delval'
import { KONTURER } from '@/moduler/utrustning/komponenter/forradskonturer'
import { sakerText } from '@/moduler/packning'
import type { Hundval } from '@/moduler/utrustning/logik/forradshund'
import { BILDPLATSER, bildnyckel, SCENNAMN, type Bildval, type Scen } from '@/moduler/utrustning/logik/zoner'
import { cn } from '@/lib/utils'

/** Bildens mått, som allt annat här räknas i. */
const BREDD = 998
const HOJD = 481

const SCENER: readonly { nyckel: Scen; namn: string }[] = [
  { nyckel: 'klader', namn: SCENNAMN.klader },
  { nyckel: 'utrustning', namn: SCENNAMN.utrustning },
]

type Punkt = readonly [number, number]

/** Mitten av namnlappen. På vandraren sitter den tätt intill plagget, i mobil alltid till höger, så att det inte behövs några streck. */
const LAPPAR: Record<string, { lapp: Punkt; mobil?: Punkt }> = {
  huvud: { lapp: [288, 40], mobil: [428, 44] },
  overkropp: { lapp: [234, 116], mobil: [474, 132] },
  hander: { lapp: [256, 226], mobil: [460, 220] },
  ben: { lapp: [428, 300], mobil: [426, 310] },
  fotter: { lapp: [420, 436], mobil: [430, 436] },
  hund: { lapp: [110, 440], mobil: [100, 440] },
  // På hyllan sitter lapparna på hyllkanterna, så att sakerna syns.
  ryggsackar: { lapp: [555, 235] },
  packpasar: { lapp: [905, 154] },
  talt: { lapp: [775, 154] },
  sova: { lapp: [770, 269] },
  kok: { lapp: [775, 372] },
  vatten: { lapp: [908, 372] },
  prylar: { lapp: [632, 142] },
  sakerhet: { lapp: [905, 269] },
  verktyg: { lapp: [745, 458] },
  medicin: { lapp: [878, 458] },
  vinter: { lapp: [655, 330] },
  hygien: { lapp: [508, 138] },
  ovrigt: { lapp: [545, 444] },
}

const procent = (del: number, av: number) => `${(del / av) * 100}%`

/**
 * Bilden överst i Mitt förråd: en klädd vandrare, krokar och en hylla, med en sak för varje kategori i menyn. Ett tryck på jackan visar
 * överdelarna och ett tryck på ryggsäcken ryggsäckarna, precis som i kategorimenyn. Det väljer bara vad man tittar på, och
 * det man tittar på får en kontur. På dator syns hela rummet, i mobil ena halvan i taget. liten är läget på dator när man
 * har valt något, så att sakerna får plats. Namnlapparna är knapparna, och sakerna i bilden är en genväg för mus och finger.
 */
export function Forradsbild({
  scen,
  onScen,
  markerade,
  antal,
  liten,
  hund,
  onValj,
}: {
  /** Halvan som visas i mobil. */
  scen: Scen
  onScen: (scen: Scen) => void
  markerade: ReadonlySet<string>
  antal: Record<string, number>
  liten: boolean
  /** Vad hunden har på sig, eller null när den inte är med i bilden. */
  hund: Hundval | null
  onValj: (val: Bildval) => void
}) {
  const [pekad, setPekad] = useState<string | null>(null)
  const platser = SCENER.flatMap(({ nyckel }) => BILDPLATSER[nyckel].map((p) => ({ ...p, scen: nyckel, plats: bildnyckel(p.val) }))).filter((p) => p.plats !== 'hund' || hund !== null)
  const skuggad = 'mork:brightness-[0.68] mork:saturate-[0.85]'
  return (
    <div className="@container">
      <Delval etikett="Visa i bilden" delar={SCENER} vald={scen} onValj={onScen} className="mb-2 lg:hidden" />
      <div
        data-rum
        className={cn(
          'relative mx-auto scroll-mt-2 overflow-hidden rounded-yta bg-band motion-safe:transition-[height] motion-safe:duration-300 max-sm:w-full max-lg:max-w-[34rem]',
          scen === 'klader' ? 'h-[clamp(14rem,72.6cqw,24.7rem)]' : 'h-[clamp(14rem,86cqw,29.2rem)]',
          liten ? 'lg:h-[min(22rem,48.19cqw)]' : 'lg:h-[48.19cqw]',
        )}
      >
        <div
          style={{ aspectRatio: `${BREDD} / ${HOJD}` }}
          className={cn(
            'absolute inset-y-0 h-full max-w-none',
            // I mobil ligger rummets högra kant, eller väggen till höger om vandraren, mot bildens högra kant.
            scen === 'klader' ? 'left-full -translate-x-[66.33%]' : 'left-full -translate-x-full',
            'lg:left-1/2 lg:-translate-x-1/2',
            liten && 'lg:@min-[46rem]:[mask-image:linear-gradient(to_right,transparent,black_5%,black_95%,transparent)]',
          )}
        >
          <img src="/illustrationer/forrad-rum.webp" alt="" draggable={false} className={cn('absolute inset-0 size-full', skuggad, scen === 'klader' && 'max-lg:hidden')} />
          {/* Väggen är tom bakom namnlapparna i mobil. */}
          {scen === 'klader' && <img src="/illustrationer/forrad-vandrare.webp" alt="" draggable={false} className={cn('absolute inset-y-0 left-0 h-full w-[66.33%] max-w-none lg:hidden', skuggad)} />}
          {hund && <img src={`/illustrationer/forrad-hund-${hund}.webp`} alt="" draggable={false} className={cn('absolute top-[58.8%] left-[13.43%] w-[13.73%] max-w-none', skuggad, scen !== 'klader' && 'max-lg:hidden')} />}
          <svg viewBox={`0 0 ${BREDD} ${HOJD}`} aria-hidden focusable="false" className="absolute inset-0 size-full">
            {platser.map(({ plats, val, scen: del }) => (
              <g key={plats} className={cn('group cursor-pointer', del !== scen && 'max-lg:hidden')} onClick={() => onValj(val)} onPointerEnter={(e) => e.pointerType === 'mouse' && setPekad(plats)} onPointerLeave={() => setPekad(null)}>
                {/* En osynlig kant gör det lättare att träffa med fingret. */}
                <path d={KONTURER[plats]} className="fill-transparent stroke-transparent stroke-[14]" />
                {markerade.has(plats) && <path d={KONTURER[plats]} className="fill-none stroke-accent-strong stroke-[4.5] mork:stroke-accent" strokeLinejoin="round" />}
                {(markerade.has(plats) || pekad === plats) && <path d={KONTURER[plats]} className="fill-none stroke-pa-bild stroke-[2]" strokeLinejoin="round" />}
              </g>
            ))}
          </svg>
          {SCENER.map(({ nyckel, namn }) => (
            <div key={nyckel} role="group" aria-label={namn} data-scen={nyckel} className={cn(nyckel !== scen && 'max-lg:hidden')}>
              {platser.filter((p) => p.scen === nyckel).map(({ val, etikett, plats }) => {
                const { lapp, mobil = lapp } = LAPPAR[plats]
                const vald = markerade.has(plats)
                return (
                  <button
                    key={plats}
                    type="button"
                    aria-pressed={vald}
                    aria-label={`${etikett}, ${sakerText(antal[plats] ?? 0)}`}
                    style={{ '--x': procent(lapp[0], BREDD), '--y': procent(lapp[1], HOJD), '--mx': procent(mobil[0], BREDD), '--my': procent(mobil[1], HOJD) } as CSSProperties}
                    onClick={() => onValj(val)}
                    onPointerEnter={(e) => e.pointerType === 'mouse' && setPekad(plats)}
                    onPointerLeave={() => setPekad(null)}
                    onFocus={(e) => e.currentTarget.matches(':focus-visible') && setPekad(plats)}
                    onBlur={() => setPekad(null)}
                    className="group absolute top-(--my) left-(--mx) flex h-11 min-w-13 -translate-1/2 cursor-pointer items-center justify-center rounded-knapp hover:text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring lg:top-(--y) lg:left-(--x)"
                  >
                    <span
                      className={cn(
                        // Lapparna är små och genomskinliga, så att bilden syns. Tryckytan runt dem är 44 px.
                        'rounded-lg px-1.5 py-px text-[0.625rem] leading-snug whitespace-nowrap transition-colors lg:px-1.5 lg:text-xs',
                        vald ? 'bg-accent-strong font-semibold text-background ring-2 ring-pa-bild' : 'bg-background/65 font-medium group-hover:bg-primary-soft group-focus-visible:bg-background',
                      )}
                    >
                      {etikett}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
