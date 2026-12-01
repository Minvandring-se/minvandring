import { Pencil } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Datumfalt } from '@/components/ui/datumfalt'
import { Input } from '@/components/ui/input'
import { Sektion } from '@/components/ui/sektion'
import { dagarMellan } from '@/lib/datum'
import { useLocation, useNavigate } from 'react-router'
import { supabase } from '@/lib/supabase'
import { avbrytMedEscape, useFokusTillbaka } from '@/hooks/useFokusTillbaka'
import { antalFranFalt, INTE_ANGETT } from '@/moduler/turer/logik/turlista'
import { dagvarning, hamnarUtanfor } from '@/moduler/turer/logik/dagandring'
import { medDagnyckel } from '@/moduler/mat'
import type { Tur } from '@/lib/typer'

interface Props {
  tur: Tur
  kanAndra: boolean
  onSparad: (tur: Tur) => void
}

function Rad({ etikett, varde }: { etikett: string; varde: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-border py-2 last:border-0">
      <dt className="text-muted-foreground">{etikett}</dt>
      <dd className={varde && varde !== INTE_ANGETT ? 'min-w-0 text-right font-medium break-words' : 'text-right text-muted-foreground'}>
        {varde || INTE_ANGETT}
      </dd>
    </div>
  )
}

/** Turens grunduppgifter. Ägare och redigerare kan ändra dem, läsare ser dem. */
export function TurUppgifter({ tur, kanAndra, onSparad }: Props) {
  const [redigerar, setRedigerar] = useState(false)
  const [form, setForm] = useState(tur)
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState('')
  const andraKnapp = useRef<HTMLButtonElement>(null)
  // Nästa steg "Välj datum för turen" leder hit (#andra-uppgifter) och öppnar formuläret, en gång per besök på adressen.
  const { hash, key, pathname, search, state } = useLocation()
  const navigate = useNavigate()
  const [oppnadFor, setOppnadFor] = useState<string | null>(null)
  /** Stänger formuläret. Kom man hit med #andra-uppgifter tas den bort, så att formuläret inte öppnas igen vid omladdning. */
  function stang() {
    setRedigerar(false)
    if (hash === '#andra-uppgifter') navigate(`${pathname}${search}`, { replace: true, state })
  }
  if (hash === '#andra-uppgifter' && kanAndra && oppnadFor !== key) {
    setOppnadFor(key)
    setForm(tur)
    setRedigerar(true)
  }
  useFokusTillbaka(redigerar, () => andraKnapp.current)

  const dagarFranDatum = dagarMellan(form.avresa, form.hemkomst)
  const dagar = useDagarIPlanen(tur.id, redigerar)
  const varning = dagar
    ? dagvarning(hamnarUtanfor(tur, { dagar: dagarFranDatum ?? form.dagar, reservdagar: form.reservdagar }, dagar.maltider, dagar.etapper))
    : null

  function andra<K extends keyof Tur>(nyckel: K, varde: Tur[K]) {
    setForm((f) => ({ ...f, [nyckel]: varde }))
    // Ett gammalt fel (till exempel hemkomst före avresa) gäller inte längre när man ändrar något.
    setFel('')
  }

  async function spara(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !form.namn.trim()) return
    if (form.avresa && form.hemkomst && dagarFranDatum === null) {
      setFel('Hemkomsten kan inte vara före avresan.')
      return
    }
    setSparar(true)
    setFel('')
    const andringar = {
      namn: form.namn.trim(),
      destination: form.destination?.trim() || null,
      startpunkt: form.startpunkt?.trim() || null,
      avresa: form.avresa || null,
      hemkomst: form.hemkomst || null,
      dagar: dagarFranDatum ?? form.dagar,
      reservdagar: form.reservdagar,
    }
    const { data, error } = await supabase.from('turer').update(andringar).eq('id', tur.id).select().single()
    setSparar(false)
    if (error || !data) {
      setFel('Det gick inte att spara. Kontrollera uppkopplingen och försök igen.')
      return
    }
    onSparad(data as Tur)
    stang()
  }

  if (!redigerar) {
    return (
      // Namn, destination, datum och vandringsdagar står i turens huvud. Här står resten, och här ändrar man allt.
      <Sektion
        rubrik="Turens uppgifter"
        atgard={
          kanAndra && (
            <Button
              ref={andraKnapp}
              variant="outline"
              className="px-4 whitespace-nowrap"
              onClick={() => {
                setForm(tur)
                setRedigerar(true)
              }}
            >
              <Pencil className="size-4" aria-hidden />
              Ändra uppgifter
            </Button>
          )
        }
      >
        <dl className="text-sm">
          <Rad etikett="Startpunkt" varde={tur.startpunkt ?? ''} />
          <Rad etikett="Reservdagar" varde={String(tur.reservdagar)} />
        </dl>
      </Sektion>
    )
  }

  return (
    <Sektion rubrik="Ändra turen">
      <form onSubmit={spara} onKeyDown={avbrytMedEscape(stang)} className="@container space-y-4">
        <Falt etikett="Namn">
          <Input autoFocus required maxLength={80} value={form.namn} onChange={(e) => andra('namn', e.target.value)} />
        </Falt>
        <Falt etikett="Destination">
          <Input maxLength={80} placeholder="T.ex. Sarek" value={form.destination ?? ''} onChange={(e) => andra('destination', e.target.value)} />
        </Falt>
        <Falt etikett="Startpunkt">
          <Input maxLength={80} placeholder="T.ex. Aktse" value={form.startpunkt ?? ''} onChange={(e) => andra('startpunkt', e.target.value)} />
        </Falt>

        {/* Datumen står under varandra när formuläret är smalt (också i den smala kolumnen på dator), så att datumet inte klipps. */}
        <div className="grid grid-cols-1 gap-3 @md:grid-cols-2">
          <Falt etikett="Avresa">
            <Datumfalt value={form.avresa ?? ''} onChange={(e) => andra('avresa', e.target.value || null)} />
          </Falt>
          <Falt etikett="Hemkomst">
            <Datumfalt value={form.hemkomst ?? ''} onChange={(e) => andra('hemkomst', e.target.value || null)} />
          </Falt>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Falt etikett="Vandringsdagar">
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={30}
              value={dagarFranDatum ?? form.dagar ?? ''}
              disabled={dagarFranDatum !== null}
              onChange={(e) => andra('dagar', antalFranFalt(e.target.value))}
            />
          </Falt>
          <Falt etikett="Reservdagar">
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              max={10}
              value={form.reservdagar}
              onChange={(e) => andra('reservdagar', antalFranFalt(e.target.value) ?? 0)}
            />
          </Falt>
        </div>
        {dagarFranDatum !== null && <p className="text-sm text-muted-foreground">Dagarna räknas från datumen.</p>}
        {varning && (
          <p role="status" className="rounded-md border border-accent/25 bg-accent-soft px-4 py-3 text-sm">
            {varning}
          </p>
        )}

        {fel && (
          <p role="alert" className="text-sm text-destructive">
            {fel}
          </p>
        )}

        <div className="flex gap-2">
          <Button type="submit" className="flex-1" disabled={sparar || !form.namn.trim()}>
            {sparar ? 'Sparar …' : 'Spara'}
          </Button>
          <Button type="button" variant="outline" onClick={stang}>
            Avbryt
          </Button>
        </div>
      </form>
    </Sektion>
  )
}

/** Dagarna som turens måltider och etapper ligger på, för varningen när dagarna ändras. Hämtas när formuläret öppnas. */
function useDagarIPlanen(turId: string, aktiv: boolean) {
  const [dagar, setDagar] = useState<{ maltider: { dag: number }[]; etapper: { dag: number }[] } | null>(null)
  useEffect(() => {
    if (!aktiv || !supabase) return
    let aktuell = true
    Promise.all([
      supabase.from('maltider').select('dag, reservdag').eq('tur_id', turId),
      supabase.from('etapper').select('dag').eq('tur_id', turId),
    ]).then(([maltider, etapper]) => {
      // Går det inte att hämta visas ingen varning. Inget försvinner ändå ur databasen när turen sparas.
      if (!aktuell || maltider.error || etapper.error) return
      setDagar({
        maltider: (maltider.data as { dag: number; reservdag: boolean }[]).map(medDagnyckel),
        etapper: etapper.data as { dag: number }[],
      })
    })
    return () => {
      aktuell = false
    }
  }, [turId, aktiv])
  return aktiv ? dagar : null
}

function Falt({ etikett, children }: { etikett: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{etikett}</span>
      {children}
    </label>
  )
}
