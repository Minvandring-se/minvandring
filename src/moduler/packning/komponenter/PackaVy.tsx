import { Check, Lock } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { TomtLage } from '@/components/app/TomtLage'
import { Avbockning } from '@/components/ui/avbockning'
import { Card } from '@/components/ui/card'
import { Framsteg } from '@/components/ui/framsteg'
import { textlankStil } from '@/components/ui/knappStil'
import type { AlltidMedSak } from '@/moduler/packning/logik/alltidMed'
import { attPacka, perKategori, statusnyckel } from '@/moduler/packning/logik/packlista'
import type { PackradRad, PackstatusRad } from '@/lib/typer'
import { hallIhop } from '@/lib/texter'
import { cn } from '@/lib/utils'

interface Sak {
  nyckel: string
  namn: string
  /** Den egna modellen på en rad alla har var sin av. */
  under?: string | null
  packad: boolean
  onBock: (packad: boolean) => void
}

interface Grupp {
  nyckel: string
  etikett: string
  ikon?: ReactNode
  hjalp?: string
  saker: Sak[]
}

/**
 * Packa: bara det jag själv ska packa, med stora rader att bocka av och hur långt jag har kommit. Inget här ändrar eller
 * tar bort en sak. Packade saker står kvar på sin plats, så att man inte trycker fel när raderna flyttar sig.
 */
export function PackaVy({
  rader,
  status,
  mittId,
  egnaSaker,
  packadeEgna,
  onBock,
  onBockEgen,
}: {
  rader: readonly PackradRad[]
  status: ReadonlyMap<string, PackstatusRad>
  mittId: string
  egnaSaker: readonly AlltidMedSak[]
  packadeEgna: ReadonlySet<string>
  onBock: (rad: PackradRad, packad: boolean) => void
  onBockEgen: (sak: AlltidMedSak, packad: boolean) => void
}) {
  // Det som var packat när man tryckte på Visa kvar. Det man bockar av efter det står kvar tills man trycker igen.
  const [dolda, setDolda] = useState<ReadonlySet<string> | null>(null)

  const grupper: Grupp[] = perKategori(attPacka(rader, mittId)).map((k) => ({
    nyckel: k.nyckel,
    etikett: k.etikett,
    saker: k.rader.map((r) => {
      const min = status.get(statusnyckel(r.id, mittId))
      return {
        nyckel: r.id,
        namn: `${r.antal > 1 ? `${r.antal} × ` : ''}${r.namn}`,
        // Raden kan heta som min sak, till exempel när flera av samma sort lades till på en gång.
        under: r.alla && min?.namn !== r.namn ? min?.namn : null,
        packad: !!min?.packad,
        onBock: (packad) => onBock(r, packad),
      }
    }),
  }))
  if (egnaSaker.length > 0)
    grupper.push({
      nyckel: 'alltid-med',
      etikett: 'Alltid med',
      ikon: <Lock className="size-4 text-muted-foreground" aria-hidden />,
      hjalp: 'Bara du ser dem.',
      saker: egnaSaker.map((s) => ({ nyckel: `alltid:${s.id}`, namn: s.namn, packad: packadeEgna.has(s.id), onBock: (packad) => onBockEgen(s, packad) })),
    })

  const alla = grupper.flatMap((g) => g.saker)
  const packade = alla.filter((s) => s.packad)
  const synliga = grupper
    .map((g) => ({ ...g, visas: g.saker.filter((s) => !(s.packad && dolda?.has(s.nyckel))) }))
    .filter((g) => g.visas.length > 0)

  if (alla.length === 0) return <TomtLage text="Du har inget att packa än. Lägg till saker i Planera." />

  return (
    <div className="flex flex-col gap-1">
      {/* Kvar under turens flikar när man skrollar, så att man alltid ser hur långt man har kommit. */}
      <div className="sticky top-[4.25rem] z-10 -mt-2 space-y-1 bg-background pt-1 pb-2">
        {/* Samma höjd med och utan knappen, så att raderna inte flyttar sig när man bockar av. */}
        <div className="flex min-h-11 items-center justify-between gap-3">
          <h2 className="min-w-0 font-sans text-base font-medium">
            <span className="font-heading text-2xl font-semibold tabular-nums">
              {packade.length} av {alla.length}
            </span>{' '}
            packade
          </h2>
          {(dolda || (packade.length > 0 && packade.length < alla.length)) && (
            <button type="button" onClick={() => setDolda(dolda ? null : new Set(packade.map((s) => s.nyckel)))} className={cn(textlankStil, 'shrink-0 text-sm')}>
              {dolda ? 'Visa alla' : 'Visa kvar'}
            </button>
          )}
          {!dolda && packade.length === alla.length && (
            <p role="status" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary">
              <Check className="size-4" aria-hidden />
              Allt är packat
            </p>
          )}
        </div>
        <Framsteg varde={packade.length / alla.length} etikett="Packat" />
      </div>

      {synliga.length === 0 ? (
        <TomtLage text="Allt är packat." />
      ) : (
        <Card className="grid gap-x-10 gap-y-5 xl:grid-cols-2 xl:items-start">
          {synliga.map((g) => (
            <Packgrupp key={g.nyckel} grupp={g} saker={g.visas} />
          ))}
        </Card>
      )}
    </div>
  )
}

function Packgrupp({ grupp, saker }: { grupp: Grupp; saker: readonly Sak[] }) {
  const packade = grupp.saker.filter((s) => s.packad).length
  const klar = packade === grupp.saker.length
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 pb-1">
        <h3 className="flex min-w-0 items-center gap-2 text-base font-semibold">
          {grupp.ikon}
          {grupp.etikett}
        </h3>
        <p className={cn('inline-flex shrink-0 items-center gap-1 text-sm tabular-nums', klar ? 'font-medium text-primary' : 'text-muted-foreground')}>
          {packade} av {grupp.saker.length}
          {klar && <Check className="size-4" aria-hidden />}
        </p>
      </div>
      {grupp.hjalp && <p className="text-sm text-muted-foreground">{grupp.hjalp}</p>}
      <ul className="divide-y divide-border">
        {saker.map((s) => (
          <li key={s.nyckel}>
            <label className="flex min-h-12 cursor-pointer items-center gap-3 py-1.5">
              <Avbockning checked={s.packad} onChange={(e) => s.onBock(e.target.checked)} />
              <span className={cn('min-w-0 flex-1 break-words', s.packad && 'text-muted-foreground')}>
                <span className={cn(s.packad && 'line-through')}>{hallIhop(s.namn.replaceAll('-', '‑'))}</span>
                {s.under && <span className="block text-sm text-muted-foreground">{hallIhop(s.under)}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  )
}
