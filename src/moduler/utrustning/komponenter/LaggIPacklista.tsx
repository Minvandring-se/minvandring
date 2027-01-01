import { ChevronRight, Plus } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { textlankStil } from '@/components/ui/knappStil'
import { Panel } from '@/components/ui/panel'
import { laggTillMallrader, MALLNAMN_MAX, mallraderFranForrad, Packplanfot, Packplanrader, sakerText, skapaMall, tolkaMallnamn, usePackmallar, useTillPacklistan, type Mallvem } from '@/moduler/packning'
import { lokaltDatum } from '@/moduler/turer'
import { givenTur, turdatum, turerAttPackaI, type MinTur } from '@/moduler/utrustning/logik/forradTillTur'
import { antalDelar } from '@/moduler/utrustning/logik/egnaKok'
import { listnamn } from '@/moduler/utrustning/logik/forradsrad'
import { supabase } from '@/lib/supabase'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

/** Vad som hände, och adressen till turens packning eller packlistan. */
export interface Tillagda {
  text: string
  lank: string
  tur: boolean
}

/** Turerna man är med i, med ens egen rad. null när det inte gick att hämta. */
async function hamtaMinaTurer(): Promise<MinTur[] | null> {
  if (!supabase) return null
  const { data: anv } = await supabase.auth.getUser()
  if (!anv.user) return null
  const { data, error } = await supabase.from('deltagare').select('id, roll, turer(id, namn, avresa, hemkomst, dagar)').eq('user_id', anv.user.id)
  if (error) return null
  const rader = (data ?? []) as unknown as { id: string; roll: string; turer: { id: string; namn: string; avresa: string | null; hemkomst: string | null; dagar: number | null } | null }[]
  return rader.flatMap((r) => (r.turer ? [{ turId: r.turer.id, namn: r.turer.namn, avresa: r.turer.avresa, hemkomst: r.turer.hemkomst, dagar: r.turer.dagar, deltagareId: r.id, roll: r.roll }] : []))
}

/** Hur sakerna packas i en av ens egna packlistor, som när man lägger till utrustning där. I en tur väljer man per sak. */
const SATT: readonly { varde: Mallvem; text: string; forklaring: string }[] = [
  { varde: 'jag', text: 'Jag', forklaring: 'Dina egna saker, som du tar med' },
  { varde: 'gemensam', text: 'Gemensamt', forklaring: 'Till exempel tält eller kök. En person bär den åt gruppen.' },
  { varde: 'alla', text: 'Alla har var sin', forklaring: 'Var och en väljer sin egen, till exempel sovsäck' },
]

/** Packlistan sakerna ska till: en av ens egna, eller en ny som inte finns än. */
interface Mallmal {
  id: string | null
  namn: string
  rader: { sortering: number }[]
}

type Steg = { typ: 'vart' } | { typ: 'tur'; tur: MinTur } | { typ: 'mall'; mall: Mallmal }

const SPARFEL = 'Det gick inte att lägga till sakerna. Kontrollera uppkopplingen och försök igen.'

/**
 * Lägger saker ur förrådet i en tur man planerar, i en av ens packlistor eller i en ny. Först väljer man vart. Har man bara
 * en kommande tur är den redan vald. I en tur ser man sedan vad som händer med varje sak innan något sparas (Packplanrader).
 * Bara turer där man får ändra packlistan visas. En ny packlista får samma namnkontroll som på Packlistor. Kommer sakerna
 * från ett eget kök står kökets namn överst.
 */
export function LaggIPacklista({ saker, kok, aterfokus, onKlar, onStang }: { saker: readonly Forradssak[]; /** Namnet på köket som sakerna är delar av. */ kok?: string; /** Vart fokus går när panelen stängs, null för dit det var. */ aterfokus?: () => HTMLElement | null; onKlar: (t: Tillagda) => void; onStang: () => void }) {
  const id = useId()
  const { lage, laddaOm } = usePackmallar()
  const [turer, setTurer] = useState<MinTur[] | null | 'fel'>(null)
  const [steg, setSteg] = useState<Steg>({ typ: 'vart' })
  const rubrik = useRef<HTMLHeadingElement>(null)
  // Sakerna som de var när panelen öppnades, så att listan inte ändras medan man väljer.
  const [valda] = useState(saker)
  const plan = useTillPacklistan(valda, steg.typ === 'tur' ? steg.tur : null)
  const mallformular = useMallformular(valda, steg.typ === 'mall' ? steg.mall : null, (mall) => setSteg({ typ: 'mall', mall }), onKlar)

  useEffect(() => {
    void hamtaMinaTurer().then((t) => {
      const mina = t === null ? 'fel' : turerAttPackaI(t, lokaltDatum())
      setTurer(mina)
      const given = mina === 'fel' ? null : givenTur(mina, lokaltDatum())
      if (given) setSteg({ typ: 'tur', tur: given })
    })
  }, [])

  function ga(nytt: Steg) {
    setSteg(nytt)
    mallformular.rensa()
    // Knappen man tryckte på är borta, så fokus går till rubriken och inte ut ur panelen.
    rubrik.current?.focus({ preventScroll: true })
  }

  async function sparaITuren() {
    if (steg.typ !== 'tur') return
    const text = await plan.spara()
    if (text !== null) onKlar({ tur: true, text: `Klart i ${steg.tur.namn}. ${text}`, lank: `/tur/${steg.tur.turId}/packning?lage=planera` })
  }

  const titel = kok ? `Ta med ${kok}` : 'Lägg till i packlista'
  const malet = steg.typ === 'tur' ? { namn: steg.tur.namn, under: turdatum(steg.tur, lokaltDatum()) } : steg.typ === 'mall' ? { namn: steg.mall.id ? steg.mall.namn : 'Ny packlista', under: 'Din egen packlista' } : null

  return (
    <Panel
      etikett={titel}
      onStang={onStang}
      aterfokus={aterfokus}
      rubrik={
        <div className="space-y-1">
          <h2 ref={rubrik} tabIndex={-1} className="text-2xl break-words outline-none">
            {titel}
          </h2>
          <p className="text-sm break-words text-muted-foreground">{kok ? antalDelar(valda.length) : valda.length === 1 ? listnamn(valda[0]) : `${sakerText(valda.length)} från ditt förråd`}</p>
        </div>
      }
      fot={
        steg.typ === 'tur' ? (
          <Packplanfot plan={plan} namn={steg.tur.namn} onSpara={() => void sparaITuren()} onStang={onStang} />
        ) : steg.typ === 'mall' ? (
          <Button className="w-full" type="submit" form={`${id}-form`} disabled={mallformular.sparar}>
            <span className="truncate">{mallformular.sparar ? 'Lägger till …' : `Lägg till ${sakerText(valda.length)} i ${mallformular.malnamn}`}</span>
          </Button>
        ) : undefined
      }
    >
      {malet && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-ruta bg-muted py-2 pr-4 pl-4">
          <p className="min-w-0">
            <span className="block font-medium break-words">{malet.namn}</span>
            <span className="block text-sm text-muted-foreground">{malet.under}</span>
          </p>
          <button type="button" disabled={plan.sparar || mallformular.sparar} onClick={() => ga({ typ: 'vart' })} className={cn(textlankStil, 'min-w-11 shrink-0 justify-end')}>
            Byt<span className="sr-only"> tur eller packlista</span>
          </button>
        </div>
      )}
      {steg.typ === 'tur' && <Packplanrader plan={plan} />}
      {steg.typ === 'mall' && mallformular.falt(`${id}-form`)}
      {steg.typ === 'vart' && (
        <>
          {lage.lage === 'fel' && <Laddfel vad="dina packlistor" onForsokIgen={laddaOm} />}
          {lage.lage !== 'fel' && (lage.lage !== 'klar' || turer === null) && (
            <Laddar text="Hämtar dina turer och packlistor" className="space-y-2">
              <Skelett className="h-14 rounded-ruta" />
              <Skelett className="h-14 rounded-ruta" />
            </Laddar>
          )}
          {lage.lage === 'klar' && turer !== null && (
            <div className="space-y-6">
              {turer === 'fel' && <p className="text-sm text-muted-foreground">Dina turer gick inte att hämta. Du kan fortfarande välja en packlista.</p>}
              {turer !== 'fel' && turer.length > 0 && (
                <Mallista rubrik="Dina turer">
                  {turer.map((t) => (
                    <Malrad key={t.turId} namn={t.namn} under={turdatum(t, lokaltDatum())} onValj={() => ga({ typ: 'tur', tur: t })} />
                  ))}
                </Mallista>
              )}
              <Mallista rubrik="Dina packlistor">
                {lage.mallar.map((m) => (
                  <Malrad key={m.id} namn={m.namn} under={sakerText(m.packmallrader.length)} onValj={() => ga({ typ: 'mall', mall: { id: m.id, namn: m.namn, rader: m.packmallrader } })} />
                ))}
                <Malrad namn="Ny packlista" ny onValj={() => ga({ typ: 'mall', mall: { id: null, namn: '', rader: [] } })} />
              </Mallista>
            </div>
          )}
        </>
      )}
    </Panel>
  )
}

function Mallista({ rubrik, children }: { rubrik: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-lg">{rubrik}</h3>
      <ul className="divide-y divide-border overflow-hidden rounded-ruta border border-border">{children}</ul>
    </section>
  )
}

function Malrad({ namn, under, ny = false, onValj }: { namn: string; under?: string; ny?: boolean; onValj: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onValj}
        className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        {ny && <Plus className="size-5 shrink-0 text-primary" aria-hidden />}
        <span className="min-w-0 flex-1">
          <span className="block font-medium break-words">{namn}</span>
          {under && <span className="block text-sm text-muted-foreground">{under}</span>}
        </span>
        {!ny && <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />}
      </button>
    </li>
  )
}

/** Att lägga sakerna i en av ens egna packlistor: namnet på en ny, vem som tar med dem, och det som sparas. */
function useMallformular(saker: readonly Forradssak[], mall: Mallmal | null, onSkapad: (mall: Mallmal) => void, onKlar: (t: Tillagda) => void) {
  const id = useId()
  const [satt, setSatt] = useState<Mallvem>('jag')
  const [namn, setNamn] = useState('')
  const [fel, setFel] = useState<string | null>(null)
  const [sparar, setSparar] = useState(false)

  async function laggTill(e: FormEvent) {
    e.preventDefault()
    if (!mall || sparar) return
    setFel(null)
    let mallId = mall.id
    let mallnamn = mall.namn
    if (mallId === null) {
      const t = tolkaMallnamn(namn)
      if ('fel' in t) return setFel(t.fel)
      setSparar(true)
      const r = await skapaMall(t.namn)
      if ('fel' in r) {
        setSparar(false)
        return setFel(r.fel === 'namnet-finns' ? 'Du har redan en packlista med det namnet.' : 'Det gick inte att skapa packlistan. Kontrollera uppkopplingen och försök igen.')
      }
      mallId = r.id
      mallnamn = t.namn
      // Den nya packlistan finns kvar även om raderna inte går att spara, så att man kan försöka igen i den.
      onSkapad({ id: mallId, namn: mallnamn, rader: [] })
    }
    setSparar(true)
    const ok = await laggTillMallrader(mallraderFranForrad(mallId, saker, mall.rader, satt))
    setSparar(false)
    if (!ok) return setFel(SPARFEL)
    onKlar({ tur: false, text: `${sakerText(saker.length)} ligger nu i packlistan ${mallnamn}.`, lank: `/packlistor/${mallId}` })
  }

  const ny = mall !== null && mall.id === null
  return {
    sparar,
    malnamn: ny ? namn.trim() || 'en ny packlista' : (mall?.namn ?? ''),
    rensa: () => setFel(null),
    falt: (formId: string) => (
      <form id={formId} onSubmit={(e) => void laggTill(e)} noValidate className="space-y-5">
        {ny && (
          <div className="space-y-1">
            <label htmlFor={`${id}-namn`} className="block text-sm font-medium">
              Namn på packlistan
            </label>
            <Input
              id={`${id}-namn`}
              value={namn}
              maxLength={MALLNAMN_MAX}
              placeholder="Till exempel Vinterfjäll"
              onChange={(e) => setNamn(e.target.value)}
              aria-invalid={fel ? true : undefined}
              aria-describedby={fel ? `${id}-fel` : undefined}
            />
          </div>
        )}
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">{saker.length === 1 ? 'Vem tar med den?' : 'Vem tar med dem?'}</legend>
          {SATT.map((v) => (
            <label key={v.varde} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-ruta border border-border px-4 py-2 hover:bg-muted has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
              <input type="radio" name={`${id}-satt`} value={v.varde} checked={satt === v.varde} onChange={() => setSatt(v.varde)} className="size-5 shrink-0 accent-primary" />
              <span className="min-w-0">
                <span className="block font-medium">{v.text}</span>
                <span className="block text-sm text-muted-foreground">{v.forklaring}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {fel && (
          <p id={`${id}-fel`} role="alert" className="text-sm text-destructive">
            {fel}
          </p>
        )}
      </form>
    ),
  }
}
