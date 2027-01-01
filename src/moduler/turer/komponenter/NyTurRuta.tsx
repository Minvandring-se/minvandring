import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'
import { MapPin, X } from 'lucide-react'
import { useNavigate } from 'react-router'
import type { TurMedDeltagare } from '@/moduler/turer/komponenter/TurKort'
import { glomTurlistan, mindTurlista } from '@/moduler/turer/komponenter/turlistaMinne'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Valchips } from '@/components/ui/valchips'
import { Ikon } from '@/components/ikoner/Ikon'
import { OrtSok } from '@/moduler/turer/komponenter/OrtSok'
import { varLeden, type Ledpost } from '@/moduler/turer/logik/kartlager'
import { VanVal, useGrupper, laggTillVannerITur, useMinaVanner, valjGrupp, sammaSom, turerMedVanner } from '@/moduler/vanner'
import { ledadress, type Ledstracka } from '@/moduler/turer/logik/strackor'
import { forstaSidan, MAX_TURNAMN, platsnamn, tolkaNyTur, turnamn, type Nar, type Narfel, type Turplats } from '@/moduler/turer/logik/nytur'
import { ValdLed } from '@/moduler/turer/komponenter/ValdLed'
import { NarFalt } from '@/moduler/turer/komponenter/NarFalt'
import { usePanelvakt, type Panelvakt } from '@/hooks/useUtkast'
import { supabase } from '@/lib/supabase'
import { lasMinne } from '@/lib/utkast'
import { cn } from '@/lib/utils'

/** Ens turer med deltagare, för Fyll i vännerna från. Den sparade listan används direkt om den finns. */
function useTurerMedDeltagare(anvandarId: string | null): TurMedDeltagare[] {
  const [turer, setTurer] = useState<TurMedDeltagare[]>(() => (anvandarId ? mindTurlista(anvandarId) : null) ?? [])
  useEffect(() => {
    if (!supabase) return
    let aktuell = true
    supabase
      .from('turer')
      .select('id, namn, destination, startpunkt, avresa, hemkomst, dagar, reservdagar, skapad, deltagare(namn, typ, sortering, user_id)')
      .then(({ data, error }) => {
        if (aktuell && !error) setTurer((data as TurMedDeltagare[] | null) ?? [])
      })
    return () => {
      aktuell = false
    }
  }, [anvandarId])
  return turer
}

/**
 * Ny tur i en panel mitt på skärmen (Panel med mitten och stor): ett ark nerifrån i mobil, en ruta i mitten från md och
 * från lg en stor ruta lika stor som recepten, med vännerna i en egen kolumn. Bara
 * det viktigaste: vad turen heter, vart man ska, när och vilka som ska med. En vald led syns på kartan med lite info (ValdLed). Leden eller platsen fyller i ett namn om man inte har skrivit ett eget. Skapa
 * tur står i foten, och krysset stänger. Skapa tur skapar turen, lägger till vännerna som redigerare och öppnar etapperna,
 * med förslaget på dagar när man valde en led. Antalet dagar är frivilligt och följer etapperna när de ändras, och allt annat ställs in i turen efteråt. grupp är en grupp från adressen (?grupp=, Ny tur med gruppen på Vänner).
 */
export function NyTurRuta({ anvandarId, grupp, plats = null, onStang }: { anvandarId: string | null; grupp: string | null; plats?: Turplats | null; onStang: () => void }) {
  return (
    <NyTurInnehall
      anvandarId={anvandarId}
      grupp={grupp}
      valdPlats={plats}
      ram={(falt, fot, vakt) => (
        <Panel {...vakt} etikett="Ny tur" rubrik={<h2 className="text-2xl">Ny tur</h2>} mitten stor onStang={onStang} fot={fot}>
          {falt}
        </Panel>
      )}
    />
  )
}

/** Det ifyllda i Ny tur, som ligger i minnet för bakåtknappen. */
interface Ifyllt {
  plats: Turplats | null
  /** Namnet man har skrivit själv. null när turen heter som platsen. */
  namn: string | null
  nar: Nar
  valda: string[]
  fran: string
  valdeVanner: boolean
}

/** Formuläret i rutan: namnet, platsen, När och vännerna, och Skapa tur i foten. */
export function NyTurInnehall({
  anvandarId,
  grupp = null,
  valdPlats = null,
  ram = (falt, fot) => (
    <>
      {falt}
      {fot}
    </>
  ),
}: {
  anvandarId: string | null
  grupp?: string | null
  /** Leden eller platsen man valde på Hem eller Hitta. */
  valdPlats?: Turplats | null
  /** Lägger formuläret i en ram, till exempel en panel: fälten blir innehållet och Skapa tur blir foten. */
  ram?: (falt: ReactNode, fot: ReactNode, vakt: Panelvakt) => ReactNode
}) {
  const navigate = useNavigate()
  const id = useId()
  const minnesnyckel = `ny-tur:${grupp ?? ''}${valdPlats ? `:${ledadress(valdPlats.namn, valdPlats.fran, valdPlats.till)}` : ''}`
  const [forut] = useState(() => lasMinne<Ifyllt>(minnesnyckel))
  const [plats, setPlats] = useState<Turplats | null>(forut ? forut.plats : valdPlats)
  const [egetNamn, setEgetNamn] = useState<string | null>(forut?.namn ?? null)
  const [nar, setNar] = useState<Nar>(forut?.nar ?? { avresa: '', hemkomst: '', dagar: '' })
  const namn = egetNamn ?? turnamn(plats, nar.avresa)
  const [falt, setFalt] = useState<{ falt: 'namn' | Narfel['falt']; fel: string } | null>(null)
  const [fel, setFel] = useState('')
  const [skapar, setSkapar] = useState(false)
  const vanner = useMinaVanner(true)
  const { grupper } = useGrupper()
  const turer = useTurerMedDeltagare(anvandarId)
  const [valda, setValda] = useState<Set<string>>(() => new Set(forut?.valda))
  // Sant när man själv har valt vänner. Gruppen från adressen räknas inte.
  const [valdeVanner, setValdeVanner] = useState(forut?.valdeVanner ?? false)
  // Det valda i Fyll i vännerna från: g:<grupp> eller t:<tur>.
  const [fran, setFran] = useState(forut?.fran ?? (grupp ? `g:${grupp}` : ''))
  const [forifyllt, setForifyllt] = useState(!grupp || forut !== null)
  const harVanner = Array.isArray(vanner) && vanner.length > 0
  const tidigare = Array.isArray(vanner) ? turerMedVanner(turer, vanner).slice(0, 2) : []
  const minaGrupper = Array.isArray(grupper) ? grupper.filter((g) => g.medlemmar.length > 0) : []
  // Gruppen från adressen fylls i när vännerna och grupperna har hämtats, en gång.
  if (!forifyllt && Array.isArray(vanner) && Array.isArray(grupper)) {
    setForifyllt(true)
    const g = grupper.find((x) => x.id === grupp)
    if (g) setValda(valjGrupp(g, vanner))
    else setFran('')
  }

  const ifyllt: Ifyllt = { plats, namn: egetNamn, nar, valda: [...valda], fran, valdeVanner }
  const vakt = usePanelvakt(minnesnyckel, (!!plats && plats !== valdPlats) || !!egetNamn?.trim() || !!nar.avresa || !!nar.hemkomst || !!nar.dagar || valdeVanner, ifyllt)

  async function skapa(e: FormEvent) {
    e.preventDefault()
    const tolkad = tolkaNyTur(namn, nar, plats)
    if (!tolkad.ok) return setFalt({ falt: tolkad.falt, fel: tolkad.fel })
    setFalt(null)
    if (!supabase) return
    setSkapar(true)
    setFel('')
    // Id:t väljs här och raden läses inte tillbaka. Man blir deltagare först när raden finns,
    // och innan dess släpper databasen inte fram turen till någon.
    const turId = crypto.randomUUID()
    const { error } = await supabase.from('turer').insert({ id: turId, ...tolkad.rad })
    if (error) {
      setSkapar(false)
      setFel('Det gick inte att skapa turen. Kontrollera uppkopplingen och försök igen.')
      return
    }
    // Gick det inte att lägga till vännerna öppnas inbjudan i turen, så att man kan försöka igen där.
    const tillagda = valda.size > 0 ? await laggTillVannerITur(turId, [...valda]) : null
    setSkapar(false)
    glomTurlistan()
    vakt.onSlang()
    navigate(tillagda?.fel ? `/tur/${turId}#bjud-in` : forstaSidan(turId, plats), { replace: true })
  }

  function fyllI(varde: string) {
    setFran(varde)
    setValdeVanner(true)
    if (!Array.isArray(vanner)) return
    if (!varde) return setValda(new Set())
    const [sort, nyckel] = [varde.slice(0, 2), varde.slice(2)]
    const g = sort === 'g:' && Array.isArray(grupper) ? grupper.find((x) => x.id === nyckel) : undefined
    const t = sort === 't:' ? turer.find((x) => x.id === nyckel) : undefined
    if (g) setValda(valjGrupp(g, vanner))
    if (t) setValda(sammaSom(vanner, t.deltagare))
  }

  const narFel = falt && falt.falt !== 'namn' ? { falt: falt.falt, fel: falt.fel } : null
  const valjPlats = (p: Turplats | null) => {
    setPlats(p)
    if (falt?.falt === 'namn') setFalt(null)
  }
  const valjLed = (l: Ledpost, s?: Ledstracka) => valjPlats({ sort: 'led', namn: l.namn, var: varLeden(l), ...(s && { fran: s.fran, ...(s.till && { till: s.till }) }) })

  return ram(
    <form id={`${id}-formular`} onSubmit={skapa} noValidate>
      <div className={cn('grid grid-cols-1 gap-8', harVanner && 'lg:grid-cols-2 lg:gap-12')}>
        <div className="min-w-0 space-y-6">
          <div className="space-y-1">
            <label htmlFor={`${id}-namn`} className="block font-medium">
              Vad heter turen?
            </label>
            <Input
              id={`${id}-namn`}
              data-autofokus
              placeholder="Till exempel Sarek 2027"
              maxLength={MAX_TURNAMN}
              value={namn}
              aria-invalid={falt?.falt === 'namn'}
              aria-describedby={falt?.falt === 'namn' ? `${id}-namnfel` : undefined}
              onChange={(e) => {
                // Töms fältet heter turen som platsen igen när man väljer en ny.
                setEgetNamn(e.target.value === '' && !plats ? null : e.target.value)
                if (falt?.falt === 'namn') setFalt(null)
              }}
              className="h-12 text-lg"
            />
            {falt?.falt === 'namn' && (
              <p id={`${id}-namnfel`} className="text-sm text-destructive">
                {falt.fel}
              </p>
            )}
          </div>

          <fieldset
            className="min-w-0 space-y-3"
            // Enter i sökfältet söker, och ska inte skapa turen.
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault()
            }}
          >
            <legend className="mb-2 font-medium">Var ska ni gå?</legend>
            {plats ? (
              <div className="flex min-h-14 items-center gap-3 rounded-ruta bg-primary-soft py-1.5 pr-1.5 pl-4">
                {plats.sort === 'led' ? <Ikon namn="ledkryss" storlek={22} className="shrink-0 text-primary" /> : <MapPin className="size-5 shrink-0 text-primary" aria-hidden />}
                <p className="min-w-0 flex-1" role="status">
                  <span className="block font-semibold break-words">{platsnamn(plats)}</span>
                  <span className="block text-sm text-muted-foreground">{plats.fran && plats.till ? `Del av ${plats.namn}` : [plats.sort === 'led' && 'Led', plats.var].filter(Boolean).join(', ')}</span>
                </p>
                <IkonKnapp etikett={`Ta bort ${plats.namn}`} onClick={() => valjPlats(null)}>
                  <X className="size-5" aria-hidden />
                </IkonKnapp>
              </div>
            ) : (
              <OrtSok doldEtikett onValjLed={valjLed} onValjStracka={valjLed} onValj={(p) => valjPlats({ sort: 'plats', namn: p.namn, var: p.lan })} />
            )}
            {plats?.sort === 'led' && <ValdLed led={plats.namn} fran={plats.fran} till={plats.till} onDel={(del) => valjPlats({ sort: 'led', namn: plats.namn, var: plats.var, ...del })} />}
          </fieldset>

          <fieldset className="space-y-1">
            <legend className="mb-2 font-medium">När? (frivilligt)</legend>
            <NarFalt
              nar={nar}
              fel={narFel}
              hjalp="Inget datum än? Skriv bara antalet dagar, eller vänta med allt."
              onAndra={(n) => {
                setNar(n)
                if (narFel) setFalt(null)
              }}
            />
          </fieldset>
        </div>

        {harVanner && (
          <div className="min-w-0 space-y-4">
            <VanVal
              brickor
              rubrik="Vilka ska med?"
              vanner={vanner}
              valda={valda}
              onAndra={(v) => {
                setValda(v)
                setFran('')
                setValdeVanner(true)
              }}
            />
            {(minaGrupper.length > 0 || tidigare.length > 0) && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Eller välj flera på en gång</p>
                <Valchips
                  etikett="Välj flera på en gång"
                  val={[...minaGrupper.map((g) => ({ nyckel: `g:${g.id}`, namn: g.namn })), ...tidigare.map((t) => ({ nyckel: `t:${t.id}`, namn: `Samma som i ${t.namn}` }))]}
                  vald={fran}
                  onValj={fyllI}
                />
              </div>
            )}
            <p className="text-sm text-muted-foreground">De får en notis och kan ändra i turen. Fler kan du bjuda in sedan.</p>
          </div>
        )}
      </div>
    </form>,
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button type="submit" form={`${id}-formular`} disabled={skapar} className="w-full sm:w-auto">
        {skapar ? 'Skapar …' : 'Skapa tur'}
      </Button>
      {fel && (
        <p role="alert" className="text-sm text-destructive">
          {fel}
        </p>
      )}
    </div>,
    vakt,
  )
}
