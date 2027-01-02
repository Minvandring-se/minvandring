import { useState, type CSSProperties, type ReactNode } from 'react'
import { Delval } from '@/components/ui/delval'
import { FORRADET, INREDNING, VANDRARE, VANDRARE_OVERST } from '@/moduler/utrustning/komponenter/forradsteckning'
import { sakerText } from '@/moduler/packning'
import { BILDPLATSER, bildnyckel, SCENNAMN, type Bildval, type Scen } from '@/moduler/utrustning/logik/zoner'
import { cn } from '@/lib/utils'

/** En ruta i teckningen: vänster, topp, bredd och höjd i teckningens mått. */
type Ruta = readonly [number, number, number, number]

const MATT: Record<Scen, { bredd: number; hojd: number }> = { klader: { bredd: 340, hojd: 440 }, utrustning: { bredd: 560, hojd: 440 } }

const SCENER: readonly { nyckel: Scen; namn: string }[] = [
  { nyckel: 'klader', namn: SCENNAMN.klader },
  { nyckel: 'utrustning', namn: SCENNAMN.utrustning },
]

/**
 * Tryckytorna. Knappen är namnet med antalet, och kropp är det i teckningen som också hör till knappen. Vandrarens namn
 * ligger i en spalt med lika höga rader, så att de går att träffa med tummen också när bilden är liten.
 */
const YTOR: Record<string, { knapp: Ruta; kropp?: readonly Ruta[] }> = {
  huvud: { knapp: [244, 0, 96, 88], kropp: [[116, 8, 128, 88]] },
  overkropp: { knapp: [244, 88, 96, 88], kropp: [[62, 96, 182, 116], [100, 200, 100, 44]] },
  hander: { knapp: [244, 176, 96, 88], kropp: [[52, 210, 50, 56], [198, 210, 46, 56]] },
  ben: { knapp: [244, 264, 96, 88], kropp: [[100, 244, 100, 112], [200, 268, 44, 84]] },
  fotter: { knapp: [244, 352, 96, 88], kropp: [[80, 354, 164, 62]] },
  ryggsackar: { knapp: [22, 40, 186, 306] },
  talt: { knapp: [226, 20, 310, 124] },
  sova: { knapp: [226, 148, 310, 118] },
  kok: { knapp: [226, 270, 184, 118] },
  vatten: { knapp: [410, 270, 126, 118] },
}

const procent = ([x, y, b, h]: Ruta, [x0, y0, b0, h0]: Ruta): CSSProperties => ({
  left: `${((x - x0) / b0) * 100}%`,
  top: `${((y - y0) / h0) * 100}%`,
  width: `${(b / b0) * 100}%`,
  height: `${(h / h0) * 100}%`,
})

/**
 * Bilden överst i Mitt förråd: en klädd vandrare och ett förråd med en krok och en hylla. Ett tryck på jackan visar
 * överdelarna och ett tryck på ryggsäcken ryggsäckarna, precis som i kategorimenyn. Det väljer bara vad man tittar på, och
 * det man tittar på får en kontur. På dator syns båda bilderna i samma rum, i mobil en i taget. liten är läget när man har
 * valt något, så att sakerna får plats.
 */
export function Forradsbild({
  scen,
  onScen,
  markerade,
  antal,
  liten,
  onValj,
}: {
  /** Bilden som visas i mobil. */
  scen: Scen
  onScen: (scen: Scen) => void
  markerade: ReadonlySet<string>
  antal: Record<string, number>
  liten: boolean
  onValj: (val: Bildval) => void
}) {
  const [pekad, setPekad] = useState<string | null>(null)
  return (
    <div className="@container">
      <Delval etikett="Visa i bilden" delar={SCENER} vald={scen} onValj={onScen} className="mb-2 lg:hidden" />
      <div data-rum className="relative flex scroll-mt-2 justify-center overflow-hidden rounded-yta bg-band px-2">
        {/* Golvet, samma i båda bilderna. */}
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-[11%] bg-rum-golv" />
        {SCENER.map(({ nyckel, namn }) => (
          <div
            key={nyckel}
            role="group"
            aria-label={namn}
            style={{ aspectRatio: `${MATT[nyckel].bredd} / ${MATT[nyckel].hojd}` }}
            className={cn(
              'relative shrink-0 motion-safe:transition-[height] motion-safe:duration-300',
              liten ? 'h-58 lg:h-[min(16rem,46cqw)]' : nyckel === 'klader' ? 'h-88 lg:h-[min(27rem,46cqw)]' : 'h-[min(22rem,74cqw)] lg:h-[min(27rem,46cqw)]',
              liten && nyckel === 'utrustning' && 'lg:ml-12',
              nyckel !== scen && 'max-lg:hidden',
            )}
          >
            <Teckning scen={nyckel} markerade={markerade} pekad={pekad} />
            {BILDPLATSER[nyckel].map(({ val, etikett }) => {
              const plats = bildnyckel(val)
              const { knapp, kropp } = YTOR[plats]
              const vald = markerade.has(plats)
              return (
                <button
                  key={plats}
                  type="button"
                  aria-pressed={vald}
                  aria-label={`${etikett}, ${sakerText(antal[plats] ?? 0)}`}
                  style={procent(knapp, [0, 0, MATT[nyckel].bredd, MATT[nyckel].hojd])}
                  onClick={() => onValj(val)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setPekad(plats)}
                  onPointerLeave={() => setPekad(null)}
                  onFocus={(e) => e.currentTarget.matches(':focus-visible') && setPekad(plats)}
                  onBlur={() => setPekad(null)}
                  className={cn(
                    'group absolute flex cursor-pointer rounded-knapp hover:text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                    nyckel === 'klader' ? 'items-center' : 'items-end justify-center',
                  )}
                >
                  {kropp?.map((ruta) => <span key={ruta.join()} aria-hidden className="absolute" style={procent(ruta, knapp)} />)}
                  <Namn etikett={etikett} antal={antal[plats] ?? 0} vald={vald} className={cn(nyckel === 'utrustning' && (plats === 'kok' || plats === 'vatten' ? 'translate-y-[90%]' : 'translate-y-1/2'))} />
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Namnet vid saken, med antalet. */
function Namn({ etikett, antal, vald, className }: { etikett: string; antal: number; vald: boolean; className: string }) {
  return (
    <span
      className={cn(
        'relative rounded-full px-2.5 py-0.5 text-[0.8125rem] leading-snug whitespace-nowrap transition-colors lg:text-[0.9375rem]',
        vald ? 'bg-primary font-bold text-primary-foreground' : 'bg-background font-semibold group-hover:bg-primary-soft',
        className,
      )}
    >
      {etikett} <span className={cn('font-normal tabular-nums', !vald && 'text-muted-foreground')}>{antal}</span>
    </span>
  )
}

/** Allt i gruppen blir en enda form, för konturen bakom teckningen. */
const SILUETT = '[&_*]:fill-current! [&_*]:stroke-current! [&_*]:[stroke-linejoin:round]'

function Teckning({ scen, markerade, pekad }: { scen: Scen; markerade: ReadonlySet<string>; pekad: string | null }) {
  const delar = scen === 'klader' ? VANDRARE : FORRADET
  const { bredd, hojd } = MATT[scen]
  const kontur = (nyckel: string, rita: ReactNode) => (
    <g key={nyckel} className={cn(!markerade.has(nyckel) && 'opacity-50')}>
      <g className={cn(SILUETT, 'text-primary [&_*]:[stroke-width:13]!')}>{rita}</g>
      <g className={cn(SILUETT, 'text-background [&_*]:[stroke-width:8]!')}>{rita}</g>
    </g>
  )
  return (
    <svg viewBox={`0 0 ${bredd} ${hojd}`} aria-hidden focusable="false" className="absolute inset-0 size-full">
      {scen === 'utrustning' && INREDNING}
      {delar.filter((d) => markerade.has(d.nyckel) || d.nyckel === pekad).map((d) => kontur(d.nyckel, d.rita))}
      {delar.map((d) => (
        <g key={d.nyckel}>{d.rita}</g>
      ))}
      {scen === 'klader' && VANDRARE_OVERST}
    </svg>
  )
}
