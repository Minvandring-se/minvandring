import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { Segmentval } from '@/components/ui/segmentval'
import { Select } from '@/components/ui/select'
import { useVanligaIngredienser } from '@/moduler/mat/hookar/useVanligaIngredienser'
import { ENHETER } from '@/moduler/mat/logik/handla'
import { MANGDVAL, MAX_TURNAMN, SNABBVAL, tolkaTurfalt, type Snabbval } from '@/moduler/mat/logik/helaTuren'
import type { TolkadIngrediens } from '@/moduler/mat/logik/mat'
import { vanligMedNamn } from '@/moduler/mat/logik/vanligaIngredienser'

/** Basvarorna delas oftast av gruppen. Snacks räknas oftast per person. */
const DELAS_FRAN_BORJAN = new Set(['Kaffe', 'Te', 'Kryddor'])

/**
 * Lägg till en sak i Hela turen: snabbval för det vanliga, namnet, mängden och om den gäller per person eller för hela
 * gruppen. Saken kopplas till den vanliga ingrediensen med samma namn (eller snabbvalets), så att energin, vikten och
 * avdelningen följer med.
 */
export function LaggTillHelaTuren({
  onSpara,
  onStang,
}: {
  onSpara: (namn: string, rader: TolkadIngrediens[], delas: boolean) => Promise<boolean>
  onStang: () => void
}) {
  const id = useId()
  const vanliga = useVanligaIngredienser(true)
  const [namn, setNamn] = useState('')
  const [mangd, setMangd] = useState('')
  const [enhet, setEnhet] = useState<string>('g')
  const [delas, setDelas] = useState(false)
  const [snabb, setSnabb] = useState<Snabbval | null>(null)
  const [fel, setFel] = useState<string | null>(null)
  const [sparar, setSparar] = useState(false)

  function valj(s: Snabbval) {
    setSnabb(s)
    setNamn(s.namn)
    setEnhet(s.enhet)
    setDelas(DELAS_FRAN_BORJAN.has(s.namn))
    setFel(null)
    requestAnimationFrame(() => document.getElementById(`${id}-mangd`)?.focus())
  }

  async function spara(e: FormEvent) {
    e.preventDefault()
    // Snabbvalet gäller bara så länge namnet är detsamma. Annars kopplas en vanlig ingrediens med samma namn.
    const vanlig = snabb && snabb.namn === namn.trim() ? (snabb.vanlig ? vanligMedNamn(vanliga, snabb.vanlig) : undefined) : vanligMedNamn(vanliga, namn)
    const svar = tolkaTurfalt({ namn, mangd, enhet }, vanlig ?? null)
    if (!svar.ok) return setFel(svar.fel)
    setFel(null)
    setSparar(true)
    const ok = await onSpara(svar.namn, svar.rader, delas)
    setSparar(false)
    if (!ok) setFel('Det gick inte att spara. Kontrollera uppkopplingen och att ingen annan rätt i turen heter likadant.')
  }

  return (
    <Panel
      mitten
      etikett="Lägg till i Hela turen"
      onStang={onStang}
      rubrik={
        <div className="space-y-1">
          <h2 className="text-2xl">Lägg till i Hela turen</h2>
          <p className="text-sm text-muted-foreground">Det som ska räcka hela turen, som snacks, fika och basvaror.</p>
        </div>
      }
      fot={
        <div className="space-y-2">
          {fel && (
            <p role="alert" className="text-sm text-destructive">
              {fel}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" form={`${id}-formular`} disabled={sparar}>
              {sparar ? 'Sparar …' : 'Lägg till'}
            </Button>
            <Button type="button" variant="outline" onClick={onStang}>
              Avbryt
            </Button>
          </div>
        </div>
      }
    >
      <form id={`${id}-formular`} onSubmit={spara} noValidate className="space-y-5">
        <div className="space-y-2">
          <h3 id={`${id}-snabb`} className="font-sans text-sm font-medium">
            Vanligt
          </h3>
          <div role="group" aria-labelledby={`${id}-snabb`} className="flex flex-wrap gap-2">
            {SNABBVAL.map((s) => (
              <Button key={s.namn} type="button" variant="outline" aria-pressed={snabb?.namn === s.namn && namn.trim() === s.namn} onClick={() => valj(s)}>
                {s.namn}
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor={`${id}-namn`} className="text-sm font-medium">
            Vad
          </label>
          <Input id={`${id}-namn`} data-autofokus value={namn} maxLength={MAX_TURNAMN} onChange={(e) => setNamn(e.target.value)} placeholder="Till exempel Torkad mango" />
        </div>

        <div className="space-y-2">
          <h3 id={`${id}-galler`} className="font-sans text-sm font-medium">
            Mängden gäller
          </h3>
          <Segmentval aria-labelledby={`${id}-galler`} segment={MANGDVAL} vald={delas ? 'grupp' : 'person'} onValj={(v) => setDelas(v === 'grupp')} />
        </div>

        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <div className="space-y-1.5">
            <label htmlFor={`${id}-mangd`} className="text-sm font-medium">
              Mängd <span className="font-normal text-muted-foreground">(frivilligt)</span>
            </label>
            <Input id={`${id}-mangd`} inputMode="decimal" value={mangd} onChange={(e) => setMangd(e.target.value)} aria-describedby={`${id}-mangd-hjalp`} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${id}-enhet`} className="text-sm font-medium">
              Enhet
            </label>
            <Select id={`${id}-enhet`} value={enhet} onChange={(e) => setEnhet(e.target.value)}>
              {ENHETER.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <p id={`${id}-mangd-hjalp`} className="text-sm text-muted-foreground">
          {delas ? 'Allt som gruppen behöver under turen.' : 'Det en person behöver under hela turen.'} Den som lägger till bär det, och det hamnar i inköpslistan.
        </p>
      </form>
    </Panel>
  )
}
