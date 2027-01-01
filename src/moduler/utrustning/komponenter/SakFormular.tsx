import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Egenskapsfalt } from '@/moduler/utrustning/komponenter/Egenskapsfalt'
import { Sortval } from '@/moduler/utrustning/komponenter/Sortval'
import { efterSortbyte, egenskapstexter, medGissadSort, tolkaEgenskaper } from '@/moduler/utrustning/logik/egenProdukt'
import {
  MAX_ANTAL,
  MAX_NAMN,
  MAX_NOTERING,
  TYPVAL,
  faltFran,
  tolkaSak,
  typEfterVal,
  type Forval,
  type SakFalt,
  arPar,
} from '@/moduler/utrustning/logik/forrad'
import { konEtikett, storlekarFor, storlekHjalp, viktstorlek } from '@/moduler/utrustning/logik/kladstorlek'
import { arKlader } from '@/moduler/utrustning/logik/produktegenskaper'
import { usePanelvakt, type Panelvakt } from '@/hooks/useUtkast'
import { lasMinne } from '@/lib/utkast'
import { supabase } from '@/lib/supabase'
import type { Forradssak } from '@/lib/typer'
import { tolkaVikt, visaTolkning } from '@/moduler/packning'
import { cn } from '@/lib/utils'

interface Props {
  /** Saken som ändras. Utelämnas för en ny sak. */
  sak?: Forradssak
  /** Förvalt namn, kategori och underkategori för en ny sak. */
  forval?: Forval
  /** Efter att saken sparats eller tagits bort. En ny sak skickar med sitt id. */
  onKlar: (nySakId?: string) => void
  /** Fältet man vill fylla i, till exempel vikten på en sak som saknar den. Annars börjar man med namnet. */
  borjaMed?: 'vikt'
  /** Tar bort saken med Ångra i stället för att fråga först. Utan den frågar formuläret och tar bort direkt. */
  onTaBort?: () => void
  /** Lägger formuläret i en panel: fälten blir innehållet och Spara knappen i foten. */
  ram: (falt: ReactNode, spara: ReactNode, vakt: Panelvakt) => ReactNode
}

/** Det ifyllda för en ny sak, som ligger i minnet för bakåtknappen. */
interface Ifyllt {
  falt: SakFalt
  egenskaper: Record<string, string>
  storlek: string
  valdSort: boolean
}

/** Det ifyllda som text, för att se om något är ändrat. En tömd egenskap är samma som ingen, och en sort som
 * appen har gissat efter namnet räknas inte. */
const somText = ({ falt, egenskaper, storlek }: Omit<Ifyllt, 'valdSort'>, valdSort: boolean) =>
  JSON.stringify([valdSort ? falt : { ...falt, kategori: '', underkategori: '' }, Object.entries(egenskaper).filter(([, v]) => v.trim()).sort(([a], [b]) => a.localeCompare(b)), storlek])

/**
 * Formuläret för en sak i förrådet: skapa en egen produkt, lägga in en ur katalogen, eller ändra och ta bort en som finns.
 * En egen produkt har också egenskaperna för sin sort. En ur katalogen har dem där.
 */
export function SakFormular({ sak, forval, borjaMed, onKlar, onTaBort, ram }: Props) {
  const id = useId()
  const namnFalt = useRef<HTMLInputElement>(null)
  const sortknapp = useRef<HTMLButtonElement>(null)
  const egen = sak ? !sak.produkt_id : !forval?.produkt_id
  const minnesnyckel = sak ? null : `ny-sak:${JSON.stringify(forval ?? null)}`
  const [forut] = useState(() => lasMinne<Ifyllt>(minnesnyckel))
  // Sorten följer namnet tills man har valt själv, bara för en ny egen produkt.
  const [valdSort, setValdSort] = useState(forut?.valdSort ?? (!!sak || !egen || !!forval?.underkategori))
  const [start] = useState(() => {
    const nytt = faltFran(sak, forval)
    return { falt: !!sak || !egen || !!forval?.underkategori ? nytt : medGissadSort(nytt, forval?.kategori), egenskaper: egenskapstexter(sak?.egenskaper), storlek: sak?.storlek ?? '' }
  })
  const [falt, setFalt] = useState<SakFalt>(forut?.falt ?? start.falt)
  const [sortOppen, setSortOppen] = useState(false)
  const [egenskaper, setEgenskaper] = useState<Record<string, string>>(forut?.egenskaper ?? start.egenskaper)
  const [egenskapsfel, setEgenskapsfel] = useState<Record<string, string>>({})
  const [arbetar, setArbetar] = useState(false)
  const [fel, setFel] = useState('')
  // Storleken går att välja för kläder. För dem ur katalogen vet appen också vilken storlek vikten gäller.
  const plagg = sak?.produkter && arKlader(sak.produkter.underkategori) ? sak.produkter : null
  const egetPlagg = egen && arKlader(falt.underkategori)
  const [storlek, setStorlek] = useState(forut?.storlek ?? start.storlek)
  const vakt = usePanelvakt(minnesnyckel, somText({ falt, egenskaper, storlek }, valdSort) !== somText(start, valdSort), { falt, egenskaper, storlek, valdSort } satisfies Ifyllt)

  const viktFalt = useRef<HTMLInputElement>(null)
  useEffect(() => (borjaMed === 'vikt' ? viktFalt : namnFalt).current?.focus(), [borjaMed])

  function andra(nyckel: keyof SakFalt, varde: string) {
    setFalt((f) => ({ ...f, [nyckel]: varde }))
  }

  /** Byter sort. Egenskaperna som hör till den nya sorten står kvar, och resten sparas aldrig. */
  function bytTill(nytt: SakFalt) {
    if (nytt.underkategori !== falt.underkategori) {
      setEgenskaper((t) => efterSortbyte(nytt.underkategori, t))
      setEgenskapsfel({})
    }
    setFalt(nytt)
  }

  function andraNamn(namn: string) {
    const nytt = { ...falt, namn }
    bytTill(valdSort ? nytt : medGissadSort(nytt, forval?.kategori))
  }

  async function spara(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    const tolkad = tolkaSak(falt)
    if (!tolkad.ok) {
      setFel(tolkad.fel)
      if (falt.namn.trim() && !falt.kategori) setSortOppen(true)
      return
    }
    const egna = tolkaEgenskaper(falt.underkategori, egenskaper)
    if (egen && !egna.ok) {
      setEgenskapsfel(egna.fel)
      setFel('Rätta de markerade egenskaperna, eller töm dem.')
      // Fältet kan ligga bland dem som just fälldes ut.
      window.requestAnimationFrame(() => document.getElementById(`${id}-${Object.keys(egna.fel)[0]}`)?.focus())
      return
    }
    const varden = {
      ...tolkad.varden,
      ...(egen && { egenskaper: egna.ok ? egna.varden : null }),
      ...((plagg || egen) && { storlek: (plagg || egetPlagg) && storlek ? storlek : null }),
    }
    // Öppnades formuläret för att skriva sin vikt räknas den som vägd, också när den är samma som katalogens.
    const sparas = borjaMed === 'vikt' ? { ...varden, vagd_g: varden.vikt_g } : varden
    setArbetar(true)
    setFel('')
    // Id:t läses tillbaka, så att förrådet kan säga till om ett filter döljer en ny sak.
    const { data, error } = sak
      ? await supabase
          .from('forradssaker')
          .update(sparas)
          .eq('id', sak.id)
          .select('id')
      : // En sak från katalogen sparas med sin produkt, som när man väljer produkten i Lägg till utrustning.
        await supabase
          .from('forradssaker')
          .insert({ ...varden, produkt_id: forval?.produkt_id ?? null })
          .select('id')
    setArbetar(false)
    if (error) {
      setFel('Det gick inte att spara. Kontrollera uppkopplingen och försök igen.')
      return
    }
    vakt.onSlang()
    onKlar(sak ? undefined : (data?.[0]?.id as string | undefined))
  }

  async function taBort() {
    if (!supabase || !sak) return
    if (!window.confirm(`Ta bort ${sak.namn} ur ditt förråd?`)) return
    setArbetar(true)
    setFel('')
    const { error } = await supabase.from('forradssaker').delete().eq('id', sak.id)
    setArbetar(false)
    if (error) {
      setFel('Det gick inte att ta bort. Kontrollera uppkopplingen och försök igen.')
      return
    }
    onKlar()
  }

  const vikt = tolkaVikt(falt.vikt)
  const viktfel = vikt.ok ? null : vikt.fel

  const sparaKnapp = (
    <Button type="submit" form={`${id}-formular`} disabled={arbetar} className="flex-1 sm:flex-none">
      {arbetar ? 'Sparar …' : sak ? 'Spara' : 'Lägg till i förrådet'}
    </Button>
  )
  const formular = (
    <form id={`${id}-formular`} onSubmit={spara} noValidate className="space-y-5">
      <div className="space-y-1">
        <label htmlFor={`${id}-namn`} className="block text-sm font-medium">
          Namn
        </label>
        <Input
          id={`${id}-namn`}
          ref={namnFalt}
          maxLength={MAX_NAMN}
          placeholder="T.ex. märke och modell"
          value={falt.namn}
          onChange={(e) => andraNamn(e.target.value)}
        />
      </div>

      <Sortval
        id={id}
        falt={falt}
        oppet={sortOppen}
        foreslagen={!valdSort && (forval?.kategori ? !!falt.underkategori : !!falt.kategori)}
        knapp={sortknapp}
        onOppna={setSortOppen}
        onValj={(nytt, klar) => {
          setValdSort(true)
          setFel('')
          bytTill(nytt)
          if (!klar) return
          setSortOppen(false)
          window.requestAnimationFrame(() => sortknapp.current?.focus({ preventScroll: true }))
        }}
      />

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor={`${id}-vikt`} className="block text-sm font-medium">
            {arPar(plagg?.underkategori ?? falt.underkategori) ? 'Vikt per par' : 'Vikt per styck'}
          </label>
          {/* Vanligt tangentbord, så att det går att skriva kg. Siffror utan enhet är gram. */}
          <Input
            id={`${id}-vikt`}
            ref={viktFalt}
            autoComplete="off"
            placeholder="1250 eller 1,25 kg"
            maxLength={14}
            value={falt.vikt}
            aria-invalid={viktfel !== null}
            aria-describedby={`${id}-vikthjalp`}
            onChange={(e) => andra('vikt', e.target.value)}
          />
          {/* Tolkningen visas medan man skriver, så att man ser vad som sparas. */}
          <p id={`${id}-vikthjalp`} aria-live="polite" className={cn('min-h-5 text-sm', viktfel ? 'text-destructive' : 'text-muted-foreground')}>
            {viktfel ?? visaTolkning(falt.vikt) ?? 'Gram, eller kilo med kg.'}
          </p>
        </div>
        <div className="space-y-1">
          <label htmlFor={`${id}-antal`} className="block text-sm font-medium">
            Antal
          </label>
          <Input
            id={`${id}-antal`}
            inputMode="numeric"
            maxLength={String(MAX_ANTAL).length}
            value={falt.antal}
            onChange={(e) => andra('antal', e.target.value)}
          />
        </div>
      </div>

      {(plagg || egetPlagg) && (
        <div className="space-y-1">
          <label htmlFor={`${id}-storlek`} className="block text-sm font-medium">
            Din storlek <span className="font-normal text-muted-foreground">(frivillig)</span>
          </label>
          <Select id={`${id}-storlek`} value={storlek} aria-describedby={plagg ? `${id}-storlekhjalp` : undefined} onChange={(e) => setStorlek(e.target.value)}>
            <option value="">Ingen storlek</option>
            {/* En storlek som sparats men inte finns i listan visas ändå, så att den inte försvinner. */}
            {[...new Set([...storlekarFor(viktstorlek(plagg?.egenskaper), konEtikett(plagg?.egenskaper), plagg?.underkategori ?? falt.underkategori), ...(sak?.storlek ? [sak.storlek] : [])])].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          {plagg && (
            <p id={`${id}-storlekhjalp`} aria-live="polite" className="text-sm text-muted-foreground">
              {storlekHjalp(viktstorlek(plagg.egenskaper), storlek || null)}
            </p>
          )}
        </div>
      )}

      {egen && (
        <Egenskapsfalt
          key={falt.underkategori}
          id={id}
          underkategori={falt.underkategori}
          texter={egenskaper}
          fel={egenskapsfel}
          onAndra={(nyckel, text) => {
            setEgenskaper((t) => ({ ...t, [nyckel]: text }))
            setEgenskapsfel((f) => Object.fromEntries(Object.entries(f).filter(([n]) => n !== nyckel)))
          }}
        />
      )}

      {/* Två kryssrutor som utesluter varandra. Ingen ikryssad betyder att saken ligger i ryggsäcken. */}
      <div className="space-y-1">
        {TYPVAL.map((v) => (
          <label key={v.typ} className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-primary"
              checked={falt.typ === v.typ}
              aria-describedby={`${id}-${v.typ}`}
              onChange={(e) => andra('typ', typEfterVal(v.typ, e.target.checked))}
            />
            <span>
              <span className="block text-sm font-medium">{v.etikett}</span>
              <span id={`${id}-${v.typ}`} className="block text-sm text-muted-foreground">
                {v.hjalp}
              </span>
            </span>
          </label>
        ))}
      </div>

      <div className="space-y-1">
        <label htmlFor={`${id}-notering`} className="block text-sm font-medium">
          Anteckning <span className="font-normal text-muted-foreground">(frivillig)</span>
        </label>
        <Input id={`${id}-notering`} maxLength={MAX_NOTERING} value={falt.notering} onChange={(e) => andra('notering', e.target.value)} />
      </div>

      {fel && (
        <p role="alert" className="text-sm text-destructive">
          {fel}
        </p>
      )}

      {/* Ta bort står för sig längst ner, i röd text, så att den inte förväxlas med Spara. */}
      {sak && (
        <div className="border-t border-border pt-2">
          <button
            type="button"
            disabled={arbetar}
            onClick={onTaBort ?? taBort}
            className="inline-flex min-h-11 items-center text-sm font-medium text-destructive underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
          >
            Ta bort ur förrådet
          </button>
        </div>
      )}
    </form>
  )
  return ram(formular, sparaKnapp, vakt)
}
