import { useId, type ReactNode } from 'react'
import { Initial } from '@/moduler/mat/komponenter/Initial'
import { ALLA_DELAR } from '@/moduler/mat/logik/mat'
import { cn } from '@/lib/utils'

// Raden får fokusringen när radioknappen eller kryssrutan i den har tangentbordsfokus.
const fokus = 'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring'

export interface Person {
  id: string
  namn: string
}

const val = (vald: boolean) =>
  cn('flex min-h-11 w-full items-center gap-3 rounded-knapp border px-3 py-1.5 text-left', fokus, vald ? 'border-primary bg-primary-soft font-semibold' : 'border-border bg-card hover:bg-muted')

/**
 * Valen Vem äter (kryssrutor) och Vem bär (radioknappar med Ingen än), för en rätt i en måltid. Används när man lägger
 * till en rätt och när man ändrar vem som äter och bär. Med allaDelar finns också Alla delar, där var och en som äter
 * bär sin egen del (barare är då ALLA_DELAR). Den som visar valen sparar dem.
 */
export function VemAterOchBar({
  personer,
  farger,
  atare,
  onAtare,
  barare,
  onBarare,
  aterHjalp,
  allaDelar = false,
}: {
  personer: readonly Person[]
  farger: ReadonlyMap<string, string>
  atare: ReadonlySet<string>
  onAtare: (atare: Set<string>) => void
  barare: string | null
  onBarare: (barare: string | null) => void
  /** Texten under Vem äter, till exempel hur många portioner det blir. */
  aterHjalp?: ReactNode
  /** Visa Alla delar under Vem bär. Bara för det som är i portioner, aldrig för det som är för hela gruppen. */
  allaDelar?: boolean
}) {
  const id = useId()
  return (
    <div className="space-y-6">
      <fieldset className="space-y-2">
        <legend className="mb-1 font-sans text-base font-semibold">Vem äter</legend>
        {aterHjalp && <p className="mb-2 text-sm text-muted-foreground">{aterHjalp}</p>}
        {personer.map((p) => (
          <label key={p.id} className={val(atare.has(p.id))}>
            <input
              type="checkbox"
              checked={atare.has(p.id)}
              onChange={(e) => {
                const ny = new Set(atare)
                if (e.target.checked) ny.add(p.id)
                else ny.delete(p.id)
                onAtare(ny)
              }}
              className="size-5 accent-primary"
            />
            <span className="min-w-0 break-words">{p.namn}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-2 font-sans text-base font-semibold">Vem bär</legend>
        <label className={val(barare === null)}>
          <input type="radio" name={`${id}-bar`} checked={barare === null} onChange={() => onBarare(null)} className="size-5 accent-primary" />
          Ingen än
        </label>
        {personer.map((p) => (
          <label key={p.id} className={val(barare === p.id)}>
            <input type="radio" name={`${id}-bar`} checked={barare === p.id} onChange={() => onBarare(p.id)} className="size-5 accent-primary" />
            <Initial namn={p.namn} farg={farger.get(p.id)} className="size-7 text-sm" />
            <span className="min-w-0 break-words">{p.namn}</span>
          </label>
        ))}
        {allaDelar && personer.length > 1 && (
          <label className={val(barare === ALLA_DELAR)}>
            <input type="radio" name={`${id}-bar`} checked={barare === ALLA_DELAR} onChange={() => onBarare(ALLA_DELAR)} aria-describedby={`${id}-delar`} className="size-5 accent-primary" />
            <span className="flex min-w-0 flex-col">
              <span>Alla delar</span>
              <span id={`${id}-delar`} className="text-sm font-normal text-muted-foreground">
                Var och en som äter bär sin egen del
              </span>
            </span>
          </label>
        )}
      </fieldset>
    </div>
  )
}
