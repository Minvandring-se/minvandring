import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { Segmentval } from '@/components/ui/segmentval'
import { usePanelvakt } from '@/hooks/useUtkast'
import { lasMinne } from '@/lib/utkast'
import { cn } from '@/lib/utils'
import { laggTillLardomar } from '@/moduler/komihag'
import { statusKarta, usePacklista } from '@/moduler/packning'
import { useTur } from '@/moduler/turer/komponenter/turKontext'
import { BETYGSVAL, INGA_SVAR, MATSVAR, sakerJagHade, SVAR_MAX, svarSomLardomar, type Efterfragor } from '@/moduler/turer/logik/efterTuren'

/** Så många saker visas innan man trycker på Visa alla. De tyngsta står först. */
const VISAS = 10

/** De fem frågorna efter turen, en i taget mitt på skärmen. Alla går att hoppa över, och svaren sparas som ens egna lärdomar. */
export function EfterTurenPanel({ onSparat, onStang }: { onSparat: () => void; onStang: () => void }) {
  const id = useId()
  const { tur, deltagare, mittUserId, sparad } = useTur()
  const { lage, laddaOm } = usePacklista(tur.id, mittUserId, sparad !== null)
  const minnesnyckel = `efter-turen:${tur.id}`
  const [svar, setSvar] = useState<Efterfragor>(() => lasMinne<Efterfragor>(minnesnyckel) ?? INGA_SVAR)
  const [steg, setSteg] = useState(0)
  const [visaAlla, setVisaAlla] = useState(false)
  const [fel, setFel] = useState<string | null>(null)
  const [sparar, setSparar] = useState(false)
  const lardomar = svarSomLardomar(svar)
  const vakt = usePanelvakt(minnesnyckel, lardomar.length > 0, svar)
  const fraga = useRef<HTMLHeadingElement>(null)
  const forsta = useRef(true)

  // Den nya frågan får fokus, så att skärmläsare läser upp den. Inte när rutan öppnas.
  useEffect(() => {
    if (forsta.current) forsta.current = false
    else fraga.current?.focus()
  }, [steg])

  const mittId = deltagare.find((d) => d.user_id === mittUserId)?.id ?? null
  const saker = lage.lage === 'klar' && mittId ? sakerJagHade(lage.lista.rader, statusKarta(lage.lista.status), mittId) : []
  // Det man har valt syns alltid, också när listan är hopfälld.
  const synliga = visaAlla ? saker : saker.filter((s, i) => i < VISAS || svar.anvandeInte.includes(s))

  function andra(nytt: Partial<Efterfragor>) {
    setSvar((s) => ({ ...s, ...nytt }))
    setFel(null)
  }

  const textfalt = (namn: 'anvandeInteAnnat' | 'saknade' | 'matkommentar' | 'minns', etikett: string, exempel: string) => (
    <div className="space-y-2">
      <label htmlFor={`${id}-${namn}`} className="block text-sm font-semibold">
        {etikett}
      </label>
      <Input id={`${id}-${namn}`} value={svar[namn]} maxLength={SVAR_MAX} placeholder={exempel} onChange={(e) => andra({ [namn]: e.target.value })} />
    </div>
  )

  const fragor: { rubrik: string; besvarad: boolean; innehall: ReactNode }[] = [
    {
      rubrik: 'Var det något du inte använde?',
      besvarad: svar.anvandeInte.length > 0 || svar.anvandeInteAnnat.trim() !== '',
      innehall: (
        <>
          {lage.lage === 'laddar' && (
            <Laddar text="Hämtar din packlista" className="space-y-2">
              <Skelett className="h-11" />
              <Skelett className="h-11" />
            </Laddar>
          )}
          {lage.lage === 'fel' && <Laddfel vad="din packlista" onForsokIgen={laddaOm} />}
          {saker.length > 0 && (
            <div role="group" aria-labelledby={`${id}-fraga`} className="flex flex-wrap gap-2">
              {synliga.map((s) => (
                <label
                  key={s}
                  className="flex min-h-11 max-w-full cursor-pointer items-center rounded-[1.375rem] border border-kontroll px-4 py-2 text-sm font-medium transition-colors hover:bg-muted has-checked:border-primary has-checked:bg-primary-soft has-checked:font-bold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={svar.anvandeInte.includes(s)}
                    onChange={(e) => andra({ anvandeInte: e.target.checked ? [...svar.anvandeInte, s] : svar.anvandeInte.filter((x) => x !== s) })}
                  />
                  <span className="min-w-0 break-words">{s}</span>
                </label>
              ))}
              {synliga.length < saker.length && (
                <Button type="button" variant="ghost" onClick={() => setVisaAlla(true)}>
                  Visa alla {saker.length} saker
                </Button>
              )}
            </div>
          )}
          {textfalt('anvandeInteAnnat', saker.length > 0 ? 'Något annat?' : 'Skriv vad', 'Till exempel kortlek')}
        </>
      ),
    },
    {
      rubrik: 'Var det något du saknade på turen?',
      besvarad: svar.saknade.trim() !== '',
      innehall: textfalt('saknade', 'Skriv vad', 'Till exempel myggnät och tofflor'),
    },
    {
      rubrik: 'Räckte maten och gasen?',
      besvarad: svar.mat !== null || svar.matkommentar.trim() !== '',
      innehall: (
        <>
          <Segmentval rutor aria-labelledby={`${id}-fraga`} segment={MATSVAR} vald={svar.mat} onValj={(mat) => andra({ mat })} />
          {textfalt('matkommentar', 'Vill du skriva något mer?', 'Till exempel en extra gaspatron')}
        </>
      ),
    },
    {
      rubrik: 'Något som är bra att komma ihåg till nästa tur?',
      besvarad: svar.minns.trim() !== '',
      innehall: textfalt('minns', 'Skriv vad', 'Till exempel boka stugan tidigare'),
    },
    {
      rubrik: 'Vilket betyg får turen?',
      besvarad: svar.betyg !== null,
      innehall: (
        <div className="space-y-2">
          <Segmentval rutor aria-labelledby={`${id}-fraga`} segment={BETYGSVAL} vald={svar.betyg} onValj={(betyg) => andra({ betyg })} className="[&>label]:min-h-19 [&>label]:text-[1.75rem]" />
          <p className="flex justify-between text-sm text-muted-foreground">
            <span>1 är inte så bra</span>
            <span>5 är toppen</span>
          </p>
        </div>
      ),
    },
  ]
  const nu = fragor[steg]
  const sista = steg === fragor.length - 1

  async function vidare(e: FormEvent) {
    e.preventDefault()
    if (sparar) return
    if (!sista) return setSteg(steg + 1)
    if (lardomar.length === 0) return setFel('Svara på minst en fråga först.')
    setSparar(true)
    const ok = await laggTillLardomar(tur.id, lardomar)
    setSparar(false)
    if (!ok) return setFel('Det gick inte att spara svaren. Kontrollera uppkopplingen och försök igen.')
    vakt.onSlang()
    onSparat()
    onStang()
  }

  return (
    <Panel
      {...vakt}
      mitten
      liten
      starkt
      etikett="Frågor efter turen"
      rubrik={
        <p className="flex min-h-11 items-center font-semibold">
          Fråga {steg + 1} av {fragor.length}
        </p>
      }
      underRubrik={
        <div aria-hidden className="mt-2 flex gap-1.5">
          {fragor.map((f, i) => (
            <span key={f.rubrik} className={cn('h-[5px] flex-1 rounded-full', i <= steg ? 'bg-yta-stark-foreground' : 'bg-yta-stark-foreground/30')} />
          ))}
        </div>
      }
      onStang={onStang}
      fot={
        <div className="space-y-2">
          {fel && (
            <p role="alert" className="text-sm text-destructive">
              {fel}
            </p>
          )}
          <div className="flex justify-between gap-3">
            {steg > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setFel(null)
                  setSteg(steg - 1)
                }}
              >
                Tillbaka
              </Button>
            )}
            <Button type="submit" form={`${id}-formular`} disabled={sparar} className="ml-auto">
              {sista ? (sparar ? 'Sparar …' : 'Spara svaren') : nu.besvarad ? 'Nästa' : 'Hoppa över'}
            </Button>
          </div>
        </div>
      }
    >
      <form id={`${id}-formular`} onSubmit={vidare} noValidate className="min-h-64 space-y-5 py-2">
        <h2 ref={fraga} id={`${id}-fraga`} tabIndex={-1} className="text-[1.75rem] leading-tight break-words outline-none">
          {nu.rubrik}
        </h2>
        {nu.innehall}
      </form>
    </Panel>
  )
}
