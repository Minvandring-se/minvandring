import { Check, Lock } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { TomtLage } from '@/components/app/TomtLage'
import { Avbockning } from '@/components/ui/avbockning'
import { Card } from '@/components/ui/card'
import { Framsteg } from '@/components/ui/framsteg'
import { textlankStil } from '@/components/ui/knappStil'
import { Kategoriband } from '@/moduler/packning/komponenter/Kategoriband'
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
  baraKvar,
  onBaraKvar,
  onBock,
  onBockEgen,
}: {
  rader: readonly PackradRad[]
  status: ReadonlyMap<string, PackstatusRad>
  mittId: string
  egnaSaker: readonly AlltidMedSak[]
  packadeEgna: ReadonlySet<string>
  /** Visa bara det som är kvar. Läget ligger i TurPackning, eftersom knappen i mobil står vid valet av läge. */
  baraKvar: boolean
  onBaraKvar: (baraKvar: boolean) => void
  onBock: (rad: PackradRad, packad: boolean) => void
  onBockEgen: (sak: AlltidMedSak, packad: boolean) => void
}) {
  // Det som var packat när man tryckte på Visa kvar. Det man bockar av efter det står kvar tills man trycker igen.
  const [dolda, setDolda] = useState<ReadonlySet<string> | null>(null)

  // Siffran och Allt är packat rör sig bara när man bockar av, inte när sidan öppnas.
  const [bockat, setBockat] = useState(false)

  const grupper: Grupp[] = perKategori(attPacka(rader, mittId, status)).map((k) => ({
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
      etikett: 'Alltid med, bara du ser dem',
      ikon: <Lock className="size-4 shrink-0" aria-hidden />,
      saker: egnaSaker.map((s) => ({ nyckel: `alltid:${s.id}`, namn: s.namn, packad: packadeEgna.has(s.id), onBock: (packad) => onBockEgen(s, packad) })),
    })

  const alla = grupper.flatMap((g) => g.saker)
  const packade = alla.filter((s) => s.packad)
  if (baraKvar !== (dolda !== null)) setDolda(baraKvar ? new Set(packade.map((s) => s.nyckel)) : null)
  const synliga = grupper
    .map((g) => ({ ...g, visas: g.saker.filter((s) => !(s.packad && dolda?.has(s.nyckel))) }))
    .filter((g) => g.visas.length > 0)

  if (alla.length === 0) return <TomtLage text="Du har inget att packa än. Lägg till saker i Planera." />

  return (
    <div className="flex flex-col gap-1">
      {/* Kvar under turens flikar när man skrollar, så att man alltid ser hur långt man har kommit. I mobil står antalet
          och stapeln vid valet av läge i stället (TurPackning), så att listan börjar högre upp. */}
      <div className="sticky top-[4.25rem] z-10 -mt-2 space-y-1 bg-background pt-1 pb-2 max-sm:hidden">
        {/* Samma höjd med och utan knappen, så att raderna inte flyttar sig när man bockar av. */}
        <div className="flex min-h-11 items-center justify-between gap-3">
          <h2 className="min-w-0 font-sans text-base font-medium">
            <span className="font-heading text-2xl font-semibold tabular-nums">
              <span key={packade.length} className={cn('inline-block', bockat && 'motion-safe:animate-siffra-in')}>
                {packade.length}
              </span>{' '}
              av {alla.length}
            </span>{' '}
            packade
          </h2>
          {(dolda || (packade.length > 0 && packade.length < alla.length)) && (
            <button type="button" onClick={() => onBaraKvar(!dolda)} className={cn(textlankStil, 'shrink-0 text-sm')}>
              {dolda ? 'Visa alla' : 'Visa kvar'}
            </button>
          )}
          {!dolda && packade.length === alla.length && (
            <p role="status" className={cn('inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary', bockat && 'motion-safe:animate-klart-in')}>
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
        <Card className="overflow-hidden p-0 xl:columns-2 xl:gap-0 xl:[column-rule:1px_solid_var(--color-border)]">
          {synliga.map((g) => (
            <Packgrupp key={g.nyckel} grupp={g} saker={g.visas} onBockat={() => setBockat(true)} />
          ))}
        </Card>
      )}
    </div>
  )
}

function Packgrupp({ grupp, saker, onBockat }: { grupp: Grupp; saker: readonly Sak[]; onBockat: () => void }) {
  const packade = grupp.saker.filter((s) => s.packad).length
  const klar = packade === grupp.saker.length
  return (
    <div className="break-inside-avoid">
      <Kategoriband
        kategori={grupp.nyckel}
        ikon={grupp.ikon}
        hoger={
          <span className={cn('inline-flex items-center gap-1', klar && 'font-medium text-primary')}>
            {packade} av {grupp.saker.length}
            {klar && <Check className="size-4" aria-hidden />}
          </span>
        }
      >
        {grupp.etikett}
      </Kategoriband>
      <ul className="mx-4 divide-y divide-border sm:mx-6">
        {saker.map((s) => (
          <li key={s.nyckel}>
            <label className="flex min-h-12 cursor-pointer items-center gap-3 py-1.5">
              <Avbockning
                checked={s.packad}
                onChange={(e) => {
                  onBockat()
                  s.onBock(e.target.checked)
                }}
              />
              <span className={cn('min-w-0 flex-1 break-words transition-colors duration-300', s.packad && 'text-muted-foreground')}>
                <span className="stryks" data-struken={s.packad || undefined}>{hallIhop(s.namn.replaceAll('-', '‑'))}</span>
                {s.under && <span className="block text-sm text-muted-foreground">{hallIhop(s.under)}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  )
}
