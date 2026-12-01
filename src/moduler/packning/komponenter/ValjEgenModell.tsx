import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { formateraVikt } from '@/moduler/utrustning'
import { passarRaden, viktFranFalt } from '@/moduler/packning/logik/packlista'
import type { Forradssak, PackradRad } from '@/lib/typer'

const fokus = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'

/**
 * Välj sin egen modell ur förrådet på en rad som alla ska ha, till exempel sin egen sovsäck, eller på en gemensam rad
 * man tar med, till exempel tältet. Med onVikt kan man i stället skriva vikten.
 */
export function ValjEgenModell({
  rad,
  saker,
  onForsokIgen,
  onValj,
  onVikt,
  onStang,
}: {
  rad: PackradRad
  saker: Forradssak[] | null | 'fel'
  onForsokIgen: () => void
  onValj: (sak: Forradssak) => Promise<boolean>
  onVikt?: (gram: number) => Promise<boolean>
  onStang: () => void
}) {
  const [fel, setFel] = useState(false)
  const [sparar, setSparar] = useState<string | null>(null)
  const [vikt, setVikt] = useState(rad.vikt_g === null ? '' : String(rad.vikt_g))
  const [viktfel, setViktfel] = useState(false)
  const viktId = useId()
  const passar = Array.isArray(saker) ? passarRaden(saker, rad) : []

  async function sparaVikt(e: FormEvent) {
    e.preventDefault()
    if (!onVikt) return
    const gram = viktFranFalt(vikt)
    setViktfel(gram === null)
    if (gram === null) return
    setFel(false)
    setSparar('vikt')
    const ok = await onVikt(gram)
    setSparar(null)
    if (!ok) setFel(true)
  }

  return (
    <Panel etikett={`Välj din modell, ${rad.namn.toLowerCase()}`} onStang={onStang} rubrik={<h2 className="text-2xl break-words">Välj din modell: {rad.namn}</h2>}>
      <div className="space-y-3">
        {saker === null && (
          <Laddar text="Hämtar ditt förråd" className="space-y-2">
            <Skelett className="h-11 rounded-lg" />
            <Skelett className="h-11 rounded-lg" />
          </Laddar>
        )}
        {saker === 'fel' && <Laddfel vad="ditt förråd" onForsokIgen={onForsokIgen} />}
        {Array.isArray(saker) && passar.length === 0 && (
          <TomtLage
            kompakt
            text="Ditt förråd har inget i den här kategorin. Skapa saken i Mitt förråd först."
            knapp={
              <Link to="/forrad" className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-colors hover:text-primary-hover">
                Till Mitt förråd
              </Link>
            }
          />
        )}
        {passar.length > 0 && (
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
            {passar.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  disabled={sparar !== null}
                  onClick={async () => {
                    setFel(false)
                    setSparar(s.id)
                    const ok = await onValj(s)
                    setSparar(null)
                    if (!ok) setFel(true)
                  }}
                  className={`flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-muted ${fokus}`}
                >
                  <span className="min-w-0 break-words">{s.namn}</span>
                  <span className="shrink-0 text-sm tabular-nums">{sparar === s.id ? 'Sparar …' : s.vikt_g === null ? 'Ingen vikt' : formateraVikt(s.vikt_g)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {onVikt && (
          <form onSubmit={sparaVikt} className="space-y-1 pt-2">
            <label htmlFor={viktId} className="text-sm font-medium">
              {passar.length > 0 ? 'Eller skriv vikten i gram' : 'Skriv vikten i gram'}
            </label>
            <div className="flex gap-2">
              <Input
                id={viktId}
                inputMode="numeric"
                value={vikt}
                aria-invalid={viktfel || undefined}
                aria-describedby={viktfel ? `${viktId}-fel` : undefined}
                onChange={(e) => {
                  setVikt(e.target.value)
                  setViktfel(false)
                }}
              />
              <Button type="submit" className="shrink-0 whitespace-nowrap" disabled={sparar !== null || !vikt.trim()}>
                {sparar === 'vikt' ? 'Sparar …' : 'Spara vikten'}
              </Button>
            </div>
            {viktfel && (
              <p id={`${viktId}-fel`} className="text-sm text-destructive">
                Skriv vikten i hela gram, mellan 1 och 100 000.
              </p>
            )}
          </form>
        )}
        {fel && (
          <p role="alert" className="text-sm text-destructive">
            Det gick inte att spara. Kontrollera uppkopplingen och försök igen.
          </p>
        )}
      </div>
    </Panel>
  )
}
