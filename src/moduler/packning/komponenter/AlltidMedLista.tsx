import { Package, Pencil, Pill, Plus } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { formateraVikt } from '@/moduler/utrustning'
import { sparaAlltidMed, taBortAlltidMed, useAlltidMed } from '@/moduler/packning/hookar/useAlltidMed'
import { ALLTID_MED_MAX, ALLTID_MED_NAMN_MAX, ALLTID_MED_TEXT, ALLTID_MED_TYPER, sakText, tolkaAlltidMedNamn, type AlltidMedSak, type AlltidMedTyp } from '@/moduler/packning/logik/alltidMed'
import { tolkaVikt, visaTolkning } from '@/moduler/packning/logik/viktfalt'

/** Alltid med under Följer med i dina turer: egna saker som står i ens egen packlista i varje tur. */
export function AlltidMedLista() {
  const { lage, laddaOm } = useAlltidMed()
  const [panel, setPanel] = useState<AlltidMedSak | 'ny' | null>(null)

  if (lage.lage === 'fel') return <Laddfel vad="Alltid med" onForsokIgen={() => void laddaOm()} />
  if (lage.lage === 'laddar')
    return (
      <div aria-busy>
        <span className="sr-only">Hämtar Alltid med</span>
        <Skelett className="h-11 w-full" />
      </div>
    )

  const saker = lage.data
  const kanLaggaTill = saker.length < ALLTID_MED_MAX
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-sans text-base font-semibold">Alltid med</h3>
          <p className="text-sm text-muted-foreground">Står i din egen packlista i varje tur. {ALLTID_MED_TEXT}</p>
        </div>
        {saker.length === 0 && (
          <Button variant="outline" onClick={() => setPanel('ny')}>
            <Plus className="size-4 text-hjortron-ikon" aria-hidden />
            Lägg till
          </Button>
        )}
      </div>
      {saker.length === 0 ? (
        <p className="text-muted-foreground">Inget tillagt än</p>
      ) : (
        <ul className="divide-y divide-border rounded-ruta bg-muted/50 px-3">
          {saker.map((s) => {
            const Typikon = s.typ === 'medicin' ? Pill : Package
            return (
              <li key={s.id} className="flex items-center gap-3 py-1.5">
                <Typikon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="break-words">{s.namn}</p>
                  <p className="text-sm text-muted-foreground">{sakText(s, formateraVikt)}</p>
                </div>
                <IkonKnapp etikett={`Ändra ${s.namn}`} onClick={() => setPanel(s)}>
                  <Pencil className="size-4" aria-hidden />
                </IkonKnapp>
              </li>
            )
          })}
          <li className="py-1.5">
            {kanLaggaTill ? (
              <Button variant="ghost" className="-ml-2 text-primary" onClick={() => setPanel('ny')}>
                <Plus className="size-4 text-hjortron-ikon" aria-hidden />
                Lägg till
              </Button>
            ) : (
              <p className="py-2 text-sm text-muted-foreground">Du kan ha högst {ALLTID_MED_MAX} saker i Alltid med.</p>
            )}
          </li>
        </ul>
      )}
      {panel && (
        <SakPanel
          sak={panel === 'ny' ? null : panel}
          onStang={() => setPanel(null)}
          onSparad={async () => {
            await laddaOm()
            setPanel(null)
          }}
        />
      )}
    </div>
  )
}

function SakPanel({ sak, onStang, onSparad }: { sak: AlltidMedSak | null; onStang: () => void; onSparad: () => Promise<void> }) {
  const id = useId()
  const formId = useId()
  const [namn, setNamn] = useState(sak?.namn ?? '')
  const [typ, setTyp] = useState<AlltidMedTyp>(sak?.typ ?? 'medicin')
  const [vikt, setVikt] = useState(sak?.vikt_g === null || sak === null ? '' : String(sak.vikt_g))
  const [fel, setFel] = useState<string | null>(null)
  const [sparar, setSparar] = useState(false)
  const viktsvar = tolkaVikt(vikt)

  async function spara(e: FormEvent) {
    e.preventDefault()
    const n = tolkaAlltidMedNamn(namn)
    if (!n.ok) return setFel(n.fel)
    if (!viktsvar.ok) return setFel(viktsvar.fel)
    setSparar(true)
    setFel(null)
    const ok = await sparaAlltidMed({ id: sak?.id, namn: n.namn, typ, vikt_g: viktsvar.g })
    setSparar(false)
    if (ok) await onSparad()
    else setFel('Det gick inte att spara. Kontrollera uppkopplingen och försök igen.')
  }

  async function taBort() {
    if (!sak) return
    setSparar(true)
    const ok = await taBortAlltidMed(sak.id)
    setSparar(false)
    if (ok) await onSparad()
    else setFel('Det gick inte att ta bort. Kontrollera uppkopplingen och försök igen.')
  }

  return (
    <Panel
      etikett={sak ? 'Ändra i Alltid med' : 'Lägg till i Alltid med'}
      rubrik={<h2 className="text-2xl">{sak ? sak.namn : 'Alltid med'}</h2>}
      onStang={onStang}
      fot={
        <div className="flex flex-wrap gap-2">
          <Button type="submit" form={formId} disabled={sparar}>
            {sparar ? 'Sparar …' : 'Spara'}
          </Button>
          {sak && (
            <Button variant="outline" disabled={sparar} onClick={() => void taBort()}>
              Ta bort
            </Button>
          )}
        </div>
      }
    >
      <form id={formId} onSubmit={spara} className="space-y-5">
        <p className="text-sm text-muted-foreground">{ALLTID_MED_TEXT} Sakerna står i din egen packlista i varje tur, och de andra ser bara den sammanlagda vikten.</p>
        <div className="space-y-1.5">
          <label htmlFor={`${id}-namn`} className="block font-medium">
            Namn
          </label>
          <Input id={`${id}-namn`} data-autofokus value={namn} maxLength={ALLTID_MED_NAMN_MAX} onChange={(e) => setNamn(e.target.value)} placeholder="Till exempel glasögon" />
        </div>
        <fieldset className="space-y-1">
          <legend className="mb-1 font-medium">Typ</legend>
          {ALLTID_MED_TYPER.map((t) => (
            <label key={t.nyckel} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="radio" name={`${id}-typ`} checked={typ === t.nyckel} onChange={() => setTyp(t.nyckel)} className="size-5 shrink-0 accent-primary" />
              {t.namn}
            </label>
          ))}
        </fieldset>
        <div className="space-y-1.5">
          <label htmlFor={`${id}-vikt`} className="block font-medium">
            Vikt (frivillig)
          </label>
          <Input id={`${id}-vikt`} inputMode="decimal" value={vikt} onChange={(e) => setVikt(e.target.value)} aria-describedby={`${id}-vikthjalp`} className="max-w-48" />
          <p id={`${id}-vikthjalp`} className="text-sm text-muted-foreground">
            {(!viktsvar.ok && viktsvar.fel) || visaTolkning(vikt) || 'Gram, eller kilo med kg.'}
          </p>
        </div>
        {fel && (
          <p role="alert" className="text-sm text-destructive">
            {fel}
          </p>
        )}
      </form>
    </Panel>
  )
}
