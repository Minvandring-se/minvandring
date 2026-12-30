import { CalendarCheck, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { Bricka } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { Segmentval } from '@/components/ui/segmentval'
import { Sektion } from '@/components/ui/sektion'
import { Select } from '@/components/ui/select'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { avbrytMedEscape, useFokusTillbaka } from '@/hooks/useFokusTillbaka'
import { uppraknade } from '@/lib/texter'
import type { DeltagareRad } from '@/lib/typer'
import { avslutaOmrostning, oppnaOmrostning, rosta, taBortOmrostning, useOmrostningar } from '@/moduler/turer/hookar/useOmrostningar'
import { AndraTurPanel } from '@/moduler/turer/komponenter/AndraTurPanel'
import { NyOmrostningPanel } from '@/moduler/turer/komponenter/NyOmrostningPanel'
import { useTur } from '@/moduler/turer/komponenter/turKontext'
import {
  alternativinfo,
  alternativtext,
  harDatumen,
  MAX_OMROSTNINGAR,
  medEgnaSvar,
  narFranAlternativ,
  passarFlest,
  saknarSvar,
  svarPerVal,
  SVARSVAL,
  type Alternativ,
  type Omrostning,
  type Svar,
} from '@/moduler/turer/logik/omrostning'
import { kanAndra as farAndra } from '@/moduler/turer/logik/roller'

const FEL = 'Det gick inte att spara. Omröstningen kan ha ändrats av någon annan. Kontrollera uppkopplingen och försök igen.'

/**
 * Omröstningar i turens översikt. Ägare och redigerare skapar, avslutar, öppnar igen och tar bort. Alla med konto, även
 * läsare, svarar på varje alternativ, och alla ser svaren. Inget i turen ändras av sig självt: datumen läggs in med
 * Använd datumen i turen, som öppnar Välj datum ifylld. Den som bara läser ser inget när turen saknar omröstningar.
 */
export function Omrostningar({ rullaDit = false }: { /** Man kom hit från en notis, och resten av översikten är hämtad. */ rullaDit?: boolean }) {
  const { tur, deltagare, minRoll, mittUserId, setTur } = useTur()
  const kanAndra = farAndra(minRoll)
  const jag = deltagare.find((d) => d.user_id === mittUserId && d.typ === 'person') ?? null
  const { lage, laddaOm } = useOmrostningar(tur.id)
  const klar = lage.lage === 'klar'
  const rot = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (rullaDit && klar) rot.current?.scrollIntoView({ block: 'start' })
  }, [rullaDit, klar])
  const ny = useDetaljParam('omrostning')
  const anvand = useDetaljParam('anvand')
  const [fel, setFel] = useState<string | null>(null)
  const [sparar, setSparar] = useState(false)
  // Egna svar som inte har hunnit sparas och hämtas igen. Svaren sparas i den ordning man trycker.
  const [egna, setEgna] = useState<ReadonlyMap<string, Svar>>(new Map())
  const ko = useRef<Promise<void>>(Promise.resolve())

  function svara(alternativId: string, svar: Svar) {
    setFel(null)
    setEgna((e) => new Map(e).set(alternativId, svar))
    ko.current = ko.current.then(async () => {
      const ok = await rosta(alternativId, svar)
      if (!ok) setFel(FEL)
      await laddaOm()
      // Har man hunnit svara något nytt på samma alternativ gäller det tills det också är sparat.
      setEgna((e) => {
        if (e.get(alternativId) !== svar) return e
        const kvar = new Map(e)
        kvar.delete(alternativId)
        return kvar
      })
    })
  }

  async function gor(atgard: () => Promise<boolean>): Promise<boolean> {
    setFel(null)
    setSparar(true)
    // Ett svar som är på väg sparas innan omröstningen avslutas.
    await ko.current
    const ok = await atgard()
    if (!ok) setFel(FEL)
    await laddaOm()
    setSparar(false)
    return ok
  }

  if (lage.lage === 'laddar' && !kanAndra) return null
  if (lage.lage === 'klar' && lage.data.length === 0 && !kanAndra) return null

  const omrostningar = lage.lage === 'klar' ? medEgnaSvar(lage.data, egna, jag?.id ?? null) : []
  const datumval = kanAndra && anvand.id ? omrostningar.flatMap((o) => o.alternativ).find((a) => a.id === anvand.id && a.avresa) : undefined

  return (
    <div ref={rot} id="omrostningar" className="scroll-mt-4">
      <Sektion
        rubrik="Omröstningar"
        atgard={
          kanAndra && lage.lage === 'klar' && omrostningar.length < MAX_OMROSTNINGAR ? (
            <Button variant="outline" onClick={() => ny.oppna('ny')}>
              <Plus className="size-4" aria-hidden />
              Ny omröstning
            </Button>
          ) : undefined
        }
      >
        {lage.lage === 'laddar' && (
          <Laddar text="Hämtar omröstningarna">
            <Skelett className="h-11 rounded-lg" />
          </Laddar>
        )}
        {lage.lage === 'fel' && <Laddfel vad="omröstningarna" onForsokIgen={laddaOm} />}
        {lage.lage === 'klar' && omrostningar.length === 0 && <TomtLage kompakt text="Inga omröstningar än. Fråga gruppen vilka datum eller vilken led som passar." />}

        {omrostningar.length > 0 && (
          <ul className="divide-y divide-border">
            {omrostningar.map((o) => (
              <li key={o.id} className="py-5 first:pt-0 last:pb-0">
                <Omrostningsrad
                  omrostning={o}
                  deltagare={deltagare}
                  mittId={jag?.id ?? null}
                  kanAndra={kanAndra}
                  sparar={sparar}
                  datumenFinns={(a) => harDatumen(tur, a)}
                  onSvara={svara}
                  onAvsluta={(valt) => gor(() => avslutaOmrostning(o.id, valt))}
                  onOppna={() => gor(() => oppnaOmrostning(o.id))}
                  onAnvandDatum={(a) => anvand.oppna(a)}
                  onTaBort={() => {
                    if (window.confirm(`Ta bort omröstningen ”${o.fraga}”? Alla svar försvinner.`)) void gor(() => taBortOmrostning(o.id))
                  }}
                />
              </li>
            ))}
          </ul>
        )}

        {fel && (
          <p role="alert" className="text-sm text-destructive">
            {fel}
          </p>
        )}
        {kanAndra && ny.id === 'ny' && <NyOmrostningPanel turId={tur.id} onSkapad={laddaOm} onStang={ny.stang} />}
        {datumval && <AndraTurPanel tur={tur} baraDatum forslag={narFranAlternativ(datumval)} onSparad={setTur} onStang={anvand.stang} />}
      </Sektion>
    </div>
  )
}

function Omrostningsrad({
  omrostning: o,
  deltagare,
  mittId,
  kanAndra,
  sparar,
  datumenFinns,
  onSvara,
  onAvsluta,
  onOppna,
  onAnvandDatum,
  onTaBort,
}: {
  omrostning: Omrostning
  deltagare: readonly DeltagareRad[]
  mittId: string | null
  kanAndra: boolean
  sparar: boolean
  datumenFinns: (a: Alternativ) => boolean
  onSvara: (alternativId: string, svar: Svar) => void
  onAvsluta: (valt: string | null) => Promise<boolean>
  onOppna: () => void
  onAnvandDatum: (alternativId: string) => void
  onTaBort: () => void
}) {
  const [avslutar, setAvslutar] = useState(false)
  const avslutaKnapp = useRef<HTMLButtonElement>(null)
  useFokusTillbaka(avslutar ? 'avsluta' : null, () => avslutaKnapp.current)
  const oppen = !o.avslutad
  const valt = o.alternativ.find((a) => a.id === o.valt) ?? null
  const vantar = oppen ? saknarSvar(o, deltagare).map((d) => (d.id === mittId ? 'dig' : d.namn)) : []
  const flest = passarFlest(o.alternativ)

  const taBort = kanAndra && (
    <Button variant="ghost" disabled={sparar} aria-label={`Ta bort omröstningen ${o.fraga}`} onClick={onTaBort}>
      <Trash2 className="size-4" aria-hidden />
      Ta bort
    </Button>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <h3 className="min-w-0 text-lg wrap-anywhere">{o.fraga}</h3>
        {!oppen && <Bricka>Avslutad</Bricka>}
      </div>

      {oppen ? (
        <>
          <ul className="space-y-5">
            {o.alternativ.map((a) => (
              <li key={a.id} className="space-y-2">
                <Alternativhuvud alternativ={a} flest={a.id === flest} />
                {mittId && (
                  <Segmentval
                    aria-label={`Ditt svar på ${alternativtext(a)}`}
                    segment={SVARSVAL}
                    vald={a.svar.find((s) => s.deltagare_id === mittId)?.svar ?? null}
                    onValj={(svar) => onSvara(a.id, svar)}
                    className="sm:max-w-md"
                  />
                )}
                <Svarslista alternativ={a} deltagare={deltagare} />
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">{vantar.length === 0 ? 'Alla har svarat.' : `Väntar på svar från ${uppraknade(vantar)}.`}</p>
          {avslutar ? (
            <Avslutaformular omrostning={o} flest={flest} sparar={sparar} onAvbryt={() => setAvslutar(false)} onAvsluta={async (v) => void ((await onAvsluta(v)) && setAvslutar(false))} />
          ) : (
            kanAndra && (
              <div className="flex flex-wrap gap-2">
                <Button ref={avslutaKnapp} variant="outline" disabled={sparar} onClick={() => setAvslutar(true)}>
                  Avsluta omröstningen
                </Button>
                {taBort}
              </div>
            )
          )}
        </>
      ) : (
        <>
          {valt ? <Alternativhuvud alternativ={valt} valt /> : <p className="text-muted-foreground">Avslutades utan att något valdes.</p>}
          <details>
            <summary className="flex min-h-11 w-fit cursor-pointer items-center rounded-md font-medium text-primary underline underline-offset-4 transition-colors hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              Visa svaren
            </summary>
            <ul className="space-y-4 pt-2">
              {o.alternativ.map((a) => (
                <li key={a.id} className="space-y-1">
                  <Alternativhuvud alternativ={a} />
                  <Svarslista alternativ={a} deltagare={deltagare} />
                </li>
              ))}
            </ul>
          </details>
          {valt?.avresa && datumenFinns(valt) && <p className="text-sm text-muted-foreground">Turen har de här datumen.</p>}
          {kanAndra && (
            <div className="flex flex-wrap gap-2">
              {valt?.avresa && !datumenFinns(valt) && (
                <Button variant="outline" disabled={sparar} onClick={() => onAnvandDatum(valt.id)}>
                  <CalendarCheck className="size-4" aria-hidden />
                  Använd datumen i turen
                </Button>
              )}
              <Button variant="ghost" disabled={sparar} onClick={onOppna}>
                <RotateCcw className="size-4" aria-hidden />
                Öppna igen
              </Button>
              {taBort}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function Alternativhuvud({ alternativ: a, flest = false, valt = false }: { alternativ: Alternativ; flest?: boolean; valt?: boolean }) {
  const info = alternativinfo(a)
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="min-w-0 font-medium wrap-anywhere">{alternativtext(a)}</span>
        {flest && <Bricka ton="hjortron">Passar flest</Bricka>}
        {valt && <Bricka ton="gron">Valt</Bricka>}
      </div>
      {info && <p className="text-sm text-muted-foreground wrap-anywhere">{info}</p>}
    </div>
  )
}

/** Vilka som har svarat vad: "Passar (2): Anna och Per". */
function Svarslista({ alternativ, deltagare }: { alternativ: Alternativ; deltagare: readonly DeltagareRad[] }) {
  const svar = svarPerVal(alternativ, deltagare)
  if (svar.length === 0) return <p className="text-sm text-muted-foreground">Inga svar än.</p>
  return (
    <ul className="space-y-0.5 text-sm">
      {svar.map((s) => (
        <li key={s.varde} className="wrap-anywhere">
          <span className="font-medium">
            {s.namn} ({s.vilka.length}):
          </span>{' '}
          <span className="text-muted-foreground">{uppraknade(s.vilka)}</span>
        </li>
      ))}
    </ul>
  )
}

/** Vad blev det? Det som passar flest är förvalt, och det går att avsluta utan att välja. */
function Avslutaformular({
  omrostning,
  flest,
  sparar,
  onAvsluta,
  onAvbryt,
}: {
  omrostning: Omrostning
  flest: string | null
  sparar: boolean
  onAvsluta: (valt: string | null) => void
  onAvbryt: () => void
}) {
  const id = useId()
  const [valt, setValt] = useState(flest ?? '')
  function avsluta(e: FormEvent) {
    e.preventDefault()
    onAvsluta(valt || null)
  }
  return (
    <form onSubmit={avsluta} onKeyDown={avbrytMedEscape(onAvbryt)} className="space-y-3 rounded-lg border border-border p-3">
      <div className="space-y-1">
        <label htmlFor={`${id}-valt`} className="block text-sm font-medium">
          Vad blev det?
        </label>
        <Select id={`${id}-valt`} value={valt} onChange={(e) => setValt(e.target.value)} autoFocus>
          <option value="">Inget av alternativen</option>
          {omrostning.alternativ.map((a) => (
            <option key={a.id} value={a.id}>
              {alternativtext(a)}
            </option>
          ))}
        </Select>
      </div>
      <p className="text-sm text-muted-foreground">Ingen kan svara efter det, men du kan öppna omröstningen igen.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={sparar}>
          {sparar ? 'Sparar …' : 'Avsluta'}
        </Button>
        <Button type="button" variant="ghost" onClick={onAvbryt}>
          Avbryt
        </Button>
      </div>
    </form>
  )
}
