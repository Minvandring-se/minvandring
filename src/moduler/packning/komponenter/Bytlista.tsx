import { useState } from 'react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { Button } from '@/components/ui/button'
import { formateraVikt, kategoriFor, listnamn, patrontext, versionUtanGas } from '@/moduler/utrustning'
import { bytesval, harSak, skillnadstext, type Bytesval } from '@/moduler/packning/logik/byt'
import { vikterSaknas, type Startvikt } from '@/moduler/packning/logik/vikt'
import type { Forradssak, PackradRad, PackstatusRad } from '@/lib/typer'
import { hallIhop } from '@/lib/texter'
import { cn } from '@/lib/utils'

/** Så många visas innan resten av samma sort fälls ihop, så att antal och vikt syns i panelen utan att skrolla långt. */
const FORST = 4

/**
 * Mina andra saker av samma sort, lättast först, med skillnaden i gram och startvikten efter bytet. Ett tryck byter
 * direkt. På en gemensam rad som ingen tar med visas i stället vem och hur många innan något sparas (TaMedSak). Resten
 * av kategorin ligger bakom en knapp, och en rad utan sak har också en väg till katalogen.
 */
export function Bytlista({
  rad,
  min,
  saker,
  start,
  sparar,
  onForsokIgen,
  onByt,
  onKatalog,
}: {
  rad: PackradRad
  min: PackstatusRad | undefined
  saker: Forradssak[] | null | 'fel'
  /** Min startvikt nu, eller null när den inte säger något, som på en rad som ingen tar med än. */
  start: Startvikt | null
  sparar: boolean
  onForsokIgen: () => void
  onByt: (val: Bytesval) => void
  /** Öppnar katalogen i radens kategori, för den som inte har saken i förrådet. */
  onKatalog: () => void
}) {
  const [visaAlla, setVisaAlla] = useState(false)
  const [visaOvriga, setVisaOvriga] = useState(false)
  const har = harSak(rad, min)

  if (saker === null)
    return (
      <Laddar text="Hämtar ditt förråd" className="space-y-2">
        <Skelett className="h-11 rounded-lg" />
        <Skelett className="h-11 rounded-lg" />
      </Laddar>
    )
  if (saker === 'fel') return <Laddfel vad="ditt förråd" onForsokIgen={onForsokIgen} />

  const { sammaSort, ovriga } = bytesval(saker, rad, min, start)
  if (sammaSort.length === 0 && ovriga.length === 0) {
    // Har raden redan en sak finns inget att säga. Ett behov utan sak behöver en väg vidare.
    if (har) return null
    return (
      <TomtLage
        kompakt
        text="Ditt förråd har inget i den här kategorin. Hitta saken i katalogen eller skriv in den själv."
        knapp={
          <Button type="button" disabled={sparar} onClick={onKatalog}>
            Lägg till en ny
          </Button>
        }
      />
    )
  }

  const synliga = visaAlla ? sammaSort : sammaSort.slice(0, FORST)
  const kategori = kategoriFor(rad.kategori).etikett
  return (
    <div>
      <h3 className="text-base font-semibold">{har ? 'Byt till' : 'Välj ur ditt förråd'}</h3>
      {sammaSort.length === 0 && <p className="text-sm text-muted-foreground">Du har inget annat av samma sort.</p>}
      <ul className="divide-y divide-border">
        {synliga.map((v) => (
          <Val key={v.sak.id} val={v} har={har} sparar={sparar} onByt={onByt} />
        ))}
        {visaOvriga && ovriga.map((v) => <Val key={v.sak.id} val={v} har={har} sparar={sparar} onByt={onByt} />)}
      </ul>
      <div className="-ml-3 flex flex-wrap">
        {synliga.length < sammaSort.length && (
          <Button type="button" variant="ghost" className="px-3 text-primary" onClick={() => setVisaAlla(true)}>
            Visa {sammaSort.length - synliga.length} till
          </Button>
        )}
        {ovriga.length > 0 && !visaOvriga && synliga.length === sammaSort.length && (
          <Button type="button" variant="ghost" className="px-3 text-primary" onClick={() => setVisaOvriga(true)}>
            Visa allt i {kategori}
          </Button>
        )}
        {!har && (
          <Button type="button" variant="ghost" className="px-3 text-primary" disabled={sparar} onClick={onKatalog}>
            Lägg till en ny
          </Button>
        )}
      </div>
    </div>
  )
}

function Val({ val, har, sparar, onByt }: { val: Bytesval; /** Raden har redan en sak, som byts ut. */ har: boolean; sparar: boolean; onByt: (val: Bytesval) => void }) {
  const { sak, skillnad, startvikt } = val
  const under = [
    versionUtanGas(sak),
    patrontext(sak) ?? (sak.vikt_g === null ? 'Vikt saknas' : formateraVikt(sak.vikt_g)),
    startvikt && `startvikt ${startvikt.saknas > 0 ? 'minst ' : ''}${formateraVikt(startvikt.gram)}`,
  ].filter(Boolean)
  return (
    <li>
      <button
        type="button"
        disabled={sparar}
        onClick={() => onByt(val)}
        className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
      >
        <span className="min-w-0">
          <span className="sr-only">{har ? 'Byt till' : 'Välj'} </span>
          <span className="block break-words">{hallIhop(listnamn(sak).replaceAll('-', '‑'))}</span>
          <span className="block text-sm text-muted-foreground" title={startvikt && startvikt.saknas > 0 ? vikterSaknas(startvikt.saknas) : undefined}>
            {hallIhop(under.join(' · '))}
          </span>
        </span>
        {skillnad !== null && (
          <span className={cn('shrink-0 text-sm font-medium tabular-nums', skillnad < 0 ? 'text-primary' : skillnad > 0 ? 'text-accent-strong' : 'text-muted-foreground')}>{skillnadstext(skillnad)}</span>
        )}
      </button>
    </li>
  )
}
