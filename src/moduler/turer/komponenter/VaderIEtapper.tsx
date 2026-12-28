import { useState } from 'react'
import { Sektion } from '@/components/ui/sektion'
import { platsnyckel, useVader } from '@/moduler/turer/hookar/useVader'
import type { Etappdag } from '@/moduler/turer/logik/etapper'
import type { Dagslinje } from '@/moduler/turer/logik/karta'
import { dagsvader, svenskTid, symbolText, vaderdagar, type Dagsvader } from '@/moduler/turer/logik/vader'
import { dagensDatum } from '@/lib/datum'
import { textlankStil } from '@/components/ui/knappStil'

function vaderText(v: Dagsvader): string {
  const temp = v.min === v.max ? `${v.max} °C` : `${v.min} till ${v.max} °C`
  const delar = [temp, symbolText(v.symbol), `${v.nederbord.toLocaleString('sv-SE')} mm nederbörd`, v.vind !== null ? `vind upp till ${v.vind} m/s` : null]
  return `${delar.filter(Boolean).join('. ')}.`
}

/**
 * Vädret för turens dagar inom prognosen, för platsen där ni sover (sista punkten på dagens linje). Visas bara när
 * någon dag ligger inom METs prognos, från idag och nio dagar fram.
 */
export function VaderIEtapper({ avresa, dagar, linjer }: { avresa: string | null; dagar: readonly Etappdag[]; linjer: readonly Dagslinje[] }) {
  const [idag] = useState(() => svenskTid(new Date().toISOString())[0])
  const vdagar = vaderdagar(avresa, dagar, linjer, idag)
  const lagen = useVader(vdagar.flatMap((d) => (d.plats ? [d.plats] : [])))
  if (vdagar.length === 0) return null

  return (
    <Sektion rubrik="Väder">
      <ol className="divide-y divide-border">
        {vdagar.map((d) => {
          const lage = d.plats ? lagen.get(platsnyckel(d.plats)) : undefined
          const v = lage?.lage === 'klar' ? dagsvader(lage.punkter, d.datum) : null
          return (
            <li key={d.dag} className="space-y-0.5 py-2.5">
              <p className="text-sm text-muted-foreground">
                Dag {d.dag}, {dagensDatum(avresa, d.dag)}
                {d.platsnamn && `, ${d.platsnamn}`}
              </p>
              <p>
                {!d.plats
                  ? 'Rita dagen på kartan, så visas vädret där ni sover.'
                  : !lage
                    ? 'Hämtar prognosen …'
                    : lage.lage === 'fel'
                      ? 'Prognosen går inte att hämta just nu.'
                      : v
                        ? vaderText(v)
                        : 'Prognosen når inte den här dagen än.'}
              </p>
            </li>
          )
        })}
      </ol>
      <p className="mt-2 text-sm text-muted-foreground">
        Prognos för platsen där ni sover, från{' '}
        <a href="https://www.met.no/en" className={textlankStil} target="_blank" rel="noreferrer">
          MET Norway
        </a>{' '}
        (
        <a href="https://creativecommons.org/licenses/by/4.0/deed.sv" className={textlankStil} target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>
        ). Kolla alltid prognosen igen innan ni går.
      </p>
    </Sektion>
  )
}
