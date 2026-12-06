import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { Segmentval } from '@/components/ui/segmentval'
import { Select } from '@/components/ui/select'
import type { Person } from '@/moduler/mat/komponenter/RadPanel'
import { AVDELNINGAR } from '@/moduler/mat/logik/handla'
import type { Handlarad } from '@/moduler/mat/logik/handlingslista'

/** Det som sparas från varans panel. hand finns bara för en vara för hand som ägare och redigerare ändrar. */
export interface Varuandring {
  /** Personen som tar med varan hemifrån, eller null när den köps. */
  hemifran: string | null
  hand?: { namn: string; mangd: string | null; kopare: string | null; avdelning: string }
}

/**
 * En rad i inköpslistan öppnad: köps den eller tar någon med den hemifrån, och vem. För en vara för hand väljer ägare
 * och redigerare också namn, mängd, vem som köper och butiksavdelning, och kan ta bort den. För en vara ur en rätt
 * köper den som bär, och det väljs i matsedeln.
 */
export function Varupanel({
  rad,
  rubrik,
  personer,
  mittDeltagareId,
  kanAndra,
  onSpara,
  onTaBort,
  onStang,
}: {
  rad: Handlarad
  rubrik: string
  personer: readonly Person[]
  mittDeltagareId: string | null
  kanAndra: boolean
  onSpara: (andring: Varuandring) => Promise<boolean>
  onTaBort?: () => Promise<boolean>
  onStang: () => void
}) {
  const id = useId()
  const hand = rad.typ === 'hand' && kanAndra
  const [kalla, setKalla] = useState<'kops' | 'hemifran'>(rad.hemifranAv ? 'hemifran' : 'kops')
  // Förvalt: den som redan tar med den, annars den som köper, annars jag.
  const [vem, setVem] = useState(rad.hemifranAv ?? rad.kopare ?? mittDeltagareId ?? personer[0]?.id ?? '')
  const [namn, setNamn] = useState(rad.namn)
  const [mangd, setMangd] = useState(rad.mangd)
  const [kopare, setKopare] = useState(rad.kopare ?? '')
  const [avdelning, setAvdelning] = useState<string>(rad.avdelning)
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState<string | null>(null)
  const namnFor = (p: Person) => (p.id === mittDeltagareId ? `${p.namn} (du)` : p.namn)

  async function gor(fn: () => Promise<boolean>) {
    setSparar(true)
    const ok = await fn()
    setSparar(false)
    if (ok) onStang()
    else setFel('Det gick inte att spara. Kontrollera uppkopplingen och försök igen.')
  }

  function spara(e: FormEvent) {
    e.preventDefault()
    if (hand && !namn.trim()) return setFel('Skriv vad som ska köpas.')
    const hemifran = kalla === 'hemifran' && vem ? vem : null
    void gor(() =>
      onSpara({
        hemifran,
        hand: hand ? { namn: namn.trim().slice(0, 80), mangd: mangd.trim().slice(0, 40) || null, kopare: kopare || null, avdelning } : undefined,
      }),
    )
  }

  return (
    <Panel
      etikett={rubrik}
      onStang={onStang}
      mitten
      liten
      rubrik={<h2 className="text-2xl break-words">{rubrik}</h2>}
      fot={
        <div className="flex flex-wrap gap-2">
          <Button type="submit" form={`${id}-form`} disabled={sparar}>
            {sparar ? 'Sparar …' : 'Spara'}
          </Button>
          {onTaBort && (
            <Button variant="outline" disabled={sparar} onClick={() => gor(onTaBort)} className="ml-auto text-destructive">
              Ta bort varan
            </Button>
          )}
        </div>
      }
    >
      <form id={`${id}-form`} onSubmit={spara} noValidate className="space-y-5">
        {hand && (
          <div className="space-y-4">
            <div className="space-y-1">
              <label htmlFor={`${id}-namn`} className="block text-sm font-medium">
                Vara
              </label>
              <Input id={`${id}-namn`} value={namn} maxLength={80} onChange={(e) => setNamn(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label htmlFor={`${id}-mangd`} className="block text-sm font-medium">
                Mängd
              </label>
              <Input id={`${id}-mangd`} value={mangd} maxLength={40} placeholder="Till exempel 4 st" onChange={(e) => setMangd(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label htmlFor={`${id}-kopare`} className="block text-sm font-medium">
                Vem köper?
              </label>
              <Select id={`${id}-kopare`} value={kopare} onChange={(e) => setKopare(e.target.value)}>
                <option value="">Ingen än</option>
                {personer.map((p) => (
                  <option key={p.id} value={p.id}>
                    {namnFor(p)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor={`${id}-avdelning`} className="block text-sm font-medium">
                Butiksavdelning
              </label>
              <Select id={`${id}-avdelning`} value={avdelning} onChange={(e) => setAvdelning(e.target.value)}>
                {AVDELNINGAR.map((a) => (
                  <option key={a.nyckel} value={a.nyckel}>
                    {a.etikett}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        )}
        {!hand && rad.typ !== 'hand' && <p className="text-sm text-muted-foreground">Den som bär köper. Vem som bär väljer ni i rätten i matsedeln.</p>}
        <div className="space-y-2">
          <p id={`${id}-kalla`} className="text-sm font-medium">
            Köps den, eller tar någon med den hemifrån?
          </p>
          <Segmentval
            aria-labelledby={`${id}-kalla`}
            segment={[
              { varde: 'kops', namn: 'Köps' },
              { varde: 'hemifran', namn: 'Tas med hemifrån' },
            ]}
            vald={kalla}
            onValj={setKalla}
          />
        </div>
        {kalla === 'hemifran' && (
          <div className="space-y-1">
            <label htmlFor={`${id}-vem`} className="block text-sm font-medium">
              Vem tar med den?
            </label>
            <Select id={`${id}-vem`} value={vem} onChange={(e) => setVem(e.target.value)}>
              {personer.map((p) => (
                <option key={p.id} value={p.id}>
                  {namnFor(p)}
                </option>
              ))}
            </Select>
            <p className="text-sm text-muted-foreground">Den räknas då som klar och hamnar under Köpt och hemifrån.</p>
          </div>
        )}
        {fel && (
          <p role="alert" className="text-sm text-destructive">
            {fel}
          </p>
        )}
      </form>
    </Panel>
  )
}
