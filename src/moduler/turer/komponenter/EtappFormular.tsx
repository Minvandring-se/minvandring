import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { avbrytMedEscape } from '@/hooks/useFokusTillbaka'
import { useFoljMed } from '@/hooks/useFoljMed'
import { usePlatsforslag, type Platsforslag } from '@/moduler/turer/hookar/usePlatsforslag'
import { Platsfalt } from '@/moduler/turer/komponenter/Platsfalt'
import { etappkm } from '@/moduler/turer/logik/bytstuga'
import { nattVid, type Vagval } from '@/moduler/turer/logik/dagval'
import { BOENDEN, etappfalt, kanBokas, kmFran, kmText, MAX_NOTERING, MAX_TEXT, tolkaEtapp, type Etappdag, type Etappfalt, type Etappvarden } from '@/moduler/turer/logik/etapper'
import type { Dagslinje } from '@/moduler/turer/logik/karta'
import { hojdText } from '@/moduler/turer/logik/ledhojd'
import { utanBokning } from '@/moduler/turer/logik/ledfakta'
import type { Boende } from '@/lib/typer'

const TOMFEL = 'Det gick inte att tömma dagen. Kontrollera uppkopplingen och försök igen.'

/**
 * Formuläret för en dag: från, till, sträcka, var ni sover och anteckningen. Från och Till föreslår stugor och platser,
 * och väljer man en fylls sträckan och var man sover i.
 */
export function EtappFormular({
  dag,
  dagar,
  linjer,
  start,
  onSpara,
  onTaBort,
  onAvbryt,
}: {
  dag: Etappdag
  /** Hela turen, för förslagen och för att nästa dag ska följa med. */
  dagar: readonly Etappdag[]
  linjer: readonly Dagslinje[]
  /** Turens startpunkt, på dag 1. */
  start: string | null
  /** Svarar med ett fel att visa, eller null när det gick. */
  onSpara: (varden: Etappvarden, val: Vagval | null) => Promise<string | null>
  onTaBort: (id: string) => Promise<boolean>
  onAvbryt: () => void
}) {
  const id = useId()
  const igar = dagar[dagar.findIndex((d) => d.dag === dag.dag) - 1]?.etapp ?? null
  // Ändrar någon annan samma dag medan formuläret är öppet står det man har skrivit kvar, och resten följer med.
  const fyllt = etappfalt(dag.etapp, igar, start)
  // En tom dag mitt i turen slutar troligen där nästa dag börjar.
  const imorgon = dag.etapp ? null : dagar.find((d) => d.dag === dag.dag + 1)?.etapp?.fran
  const [falt, setFalt] = useFoljMed<Etappfalt>({ ...fyllt, till: fyllt.till || (imorgon && imorgon !== fyllt.fran ? imorgon : '') })
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState('')
  const [tomFraga, setTomFraga] = useState(false)
  const forslag = usePlatsforslag(dagar, linjer, dag.dag, falt)
  const ritad = !!dag.etapp?.linje
  const kmfalt = useRef<HTMLInputElement>(null)
  const vagKm = ritad ? null : etappkm(forslag.vag)
  const skrivnaKm = kmFran(falt.km.trim().replace(',', '.'))
  // Det som står stämmer nästan alltid inte på hundra meter när, så bara en tydlig skillnad är värd att säga till om.
  const skiljer = vagKm !== null && (skrivnaKm === null || Math.abs(skrivnaKm - vagKm) > Math.max(1, vagKm * 0.1))
  const kmSom = (km: number | null) => (km === null ? '' : km.toLocaleString('sv-SE', { maximumFractionDigits: 1 }))
  const vila = !!falt.till.trim() && falt.fran.trim().toLowerCase() === falt.till.trim().toLowerCase()

  function valjTill(p: Platsforslag) {
    setFalt((f) => {
      const { natt, boende } = nattVid(p)
      return {
        ...f,
        till: p.ort,
        ...(!ritad && { km: kmSom(etappkm(p.vag)) }),
        ...(f.boende !== 'ingen' && { natt: natt ?? '', boende: boende ?? ('' as const) }),
        bokad: false,
      }
    })
    // Utan en väg på kartan skriver man sträckan själv.
    if (!p.vag && !ritad) kmfalt.current?.focus()
  }

  const andra = <K extends keyof Etappfalt>(k: K, v: Etappfalt[K]) => setFalt((f) => ({ ...f, [k]: v }))

  async function spara(e: FormEvent) {
    e.preventDefault()
    const tolkat = tolkaEtapp(falt)
    if (!tolkat.ok) {
      setFel(tolkat.fel)
      return
    }
    setSparar(true)
    setFel('')
    const svar = await onSpara(tolkat.varden, forslag.val)
    setSparar(false)
    if (svar !== null) setFel(svar)
  }

  async function tom() {
    if (!dag.etapp) return
    setSparar(true)
    setFel('')
    const ok = await onTaBort(dag.etapp.id)
    setSparar(false)
    if (!ok) setFel(TOMFEL)
  }

  return (
    <form onSubmit={spara} onKeyDown={avbrytMedEscape(onAvbryt)} aria-label={`Dag ${dag.dag}`} className="scroll-mt-32 space-y-4 rounded-lg border border-border bg-card p-4">
      <div className="grid grid-cols-1 gap-3 min-[28rem]:grid-cols-2">
        <Falt id={`${id}-fran`} etikett="Från">
          <Platsfalt id={`${id}-fran`} autoFocus varde={falt.fran} forslag={forslag.fran} onAndra={(t) => andra('fran', t)} onValj={(p) => andra('fran', p.ort)} placeholder="T.ex. Abisko" />
        </Falt>
        <Falt id={`${id}-till`} etikett="Till">
          <Platsfalt id={`${id}-till`} varde={falt.till} forslag={forslag.till} onAndra={(t) => andra('till', t)} onValj={valjTill} placeholder="T.ex. Abiskojaure" />
        </Falt>
      </div>
      <Falt id={`${id}-km`} etikett="Sträcka i km">
        <Input ref={kmfalt} id={`${id}-km`} inputMode="decimal" className="max-w-32" value={falt.km} onChange={(e) => andra('km', e.target.value)} placeholder={vila ? '' : '15'} />
        {vila && skrivnaKm === null && <p className="text-sm text-muted-foreground">Ni stannar på samma ställe hela dagen. Går ni en dagstur, skriv hur långt.</p>}
        {vagKm !== null && (
          <div className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground" aria-live="polite">
            <p>
              Ungefär {kmText(vagKm)} längs lederna på kartan{forslag.vag?.profil && `, ${hojdText(forslag.vag.profil.upp)} upp och ${hojdText(forslag.vag.profil.ner)} ner`}.
            </p>
            {skiljer && (
              <Button type="button" variant="ghost" className="-ml-3 text-primary sm:ml-0" onClick={() => andra('km', kmSom(vagKm))}>
                Använd {kmText(vagKm)}
              </Button>
            )}
          </div>
        )}
      </Falt>
      <div className="grid grid-cols-1 gap-3 min-[28rem]:grid-cols-2">
        {/* Med Ingen övernattning finns ingen plats att sova på. */}
        {falt.boende !== 'ingen' && (
          <Falt id={`${id}-natt`} etikett="Var ni sover">
            <Input id={`${id}-natt`} maxLength={MAX_TEXT} value={falt.natt} onChange={(e) => andra('natt', e.target.value)} placeholder="T.ex. Abiskojaure fjällstuga" />
          </Falt>
        )}
        <Falt id={`${id}-boende`} etikett="Boende">
          <Select id={`${id}-boende`} value={falt.boende} onChange={(e) => andra('boende', e.target.value as Boende | '')}>
            <option value="">Inget valt</option>
            {BOENDEN.map((b) => (
              <option key={b.nyckel} value={b.nyckel}>
                {b.etikett}
              </option>
            ))}
          </Select>
        </Falt>
      </div>
      {kanBokas(falt.boende || null) && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" checked={falt.bokad} onChange={(e) => andra('bokad', e.target.checked)} className="size-5 shrink-0 accent-primary" />
          Bokad
        </label>
      )}
      {falt.boende === 'stuga' && utanBokning(falt.natt || falt.till) && <p className="text-sm text-muted-foreground">Den här stugan går inte att boka i förväg.</p>}
      <Falt id={`${id}-notering`} etikett="Anteckning">
        <Input id={`${id}-notering`} maxLength={MAX_NOTERING} value={falt.notering} onChange={(e) => andra('notering', e.target.value)} placeholder="T.ex. vadställe efter 8 km" />
      </Falt>
      {fel && (
        <p role="alert" className="text-sm text-destructive">
          {fel}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={sparar}>
          {sparar ? 'Sparar …' : 'Spara'}
        </Button>
        <Button type="button" variant="outline" onClick={onAvbryt}>
          Avbryt
        </Button>
        {dag.etapp &&
          (tomFraga ? (
            <Button type="button" variant="ghost" className="text-destructive" disabled={sparar} onClick={tom}>
              Ja, töm dagen
            </Button>
          ) : (
            <Button type="button" variant="ghost" className="text-destructive" onClick={() => setTomFraga(true)}>
              Töm dagen
            </Button>
          ))}
      </div>
    </form>
  )
}

function Falt({ id, etikett, children }: { id: string; etikett: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {etikett}
      </label>
      {children}
    </div>
  )
}
