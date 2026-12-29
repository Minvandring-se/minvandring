import type { ReactNode } from 'react'
import { Bricka } from '@/components/ui/bricka'
import { Initial } from '@/moduler/mat/komponenter/Initial'
import type { Kostrad } from '@/moduler/mat/logik/kost'

/**
 * En deltagares kostbehov på en rad: initialen i personens färg, namnet och kostbehoven som gröna etiketter, eller en
 * grå text när det inte finns några. Samma rad i matfliken och i utskriften, där färgerna skrivs ut. under och knapp är
 * ens egna val i matfliken.
 */
export function KostbehovRad({ namn, farg, kost, under, knapp }: { namn: string; farg: string | undefined; kost: Kostrad; under?: ReactNode; knapp?: ReactNode }) {
  return (
    <li className="flex items-start gap-3 py-2.5 break-inside-avoid [print-color-adjust:exact]">
      <Initial namn={namn} farg={farg} className="size-8 text-sm" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1.5">
          <p className="min-w-0 font-medium break-words">{namn}</p>
          {kost.etiketter.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5" aria-label={`Kostbehov för ${namn}`}>
              {kost.etiketter.map((e) => (
                <li key={e}>
                  <Bricka ton="gron">{e}</Bricka>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{kost.tom}</p>
          )}
        </div>
        {under}
      </div>
      {knapp}
    </li>
  )
}
