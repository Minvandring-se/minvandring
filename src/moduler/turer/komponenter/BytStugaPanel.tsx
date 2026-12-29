import { ArrowLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Ikon } from '@/components/ikoner/Ikon'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Bricka } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { textknappStil } from '@/components/ui/knappStil'
import { SokFalt } from '@/components/ui/sokfalt'
import type { BytStuga } from '@/moduler/turer/hookar/useBytStuga'
import { TAL } from '@/moduler/turer/komponenter/etappstil'
import { Hojdkurva } from '@/moduler/turer/komponenter/Hojdkurva'
import { Hojdmeter } from '@/moduler/turer/komponenter/Hojdmeter'
import { LAGERIKONER } from '@/moduler/turer/komponenter/lagerikoner'
import { MAX_DAG_KM, type Stugval } from '@/moduler/turer/logik/bytstuga'
import { kmText, type Etappdag } from '@/moduler/turer/logik/etapper'
import { utanBokning } from '@/moduler/turer/logik/ledfakta'
import { hojdText } from '@/moduler/turer/logik/ledhojd'
import type { Vag } from '@/moduler/turer/logik/lednat'
import { cn } from '@/lib/utils'

const LANG_DAG = 25
const avrundad = (vag: Vag) => kmText(Math.round(vag.langd * 10) / 10).replace(' ', '\u00a0')

/**
 * Byt stugan där en dag slutar. Först stugorna i närheten, som också visas på kartan, och när man väljer en visas dagen
 * som den blir: sträckan, höjdkurvan, texten och hur nästa dag ändras. Inget sparas förrän man trycker på Byt.
 */
export function BytStugaPanel({
  byt,
  dag,
  nasta,
  onByt,
  onAvbryt,
  onAndel,
}: {
  byt: BytStuga
  dag: Etappdag
  /** Nästa dag, om den är planerad. */
  nasta: Etappdag | null
  /** Sparar bytet. Svarar med ett fel att visa, eller null när det gick. */
  onByt: (val: Stugval) => Promise<string | null>
  onAvbryt: () => void
  onAndel: (andel: number | null) => void
}) {
  const { val, vald } = byt
  const rubrik = useRef<HTMLHeadingElement>(null)
  // Fokus följer med när listan byts mot en stuga och tillbaka.
  useEffect(() => rubrik.current?.focus({ preventScroll: true }), [vald])
  const nu = dag.etapp?.till ?? ''

  if (vald && val) return <Forslaget key={vald.id} val={vald} fran={val.fran.ort} dag={dag} nasta={nasta} rubrik={rubrik} onByt={onByt} onTillbaka={() => byt.valj(null)} onAndel={onAndel} />
  return (
    <div className="space-y-4">
      <div>
        <p className="text-muted-foreground">
          Dag {dag.dag} från {dag.etapp?.fran}
        </p>
        <h2 ref={rubrik} tabIndex={-1} className="mt-0.5 text-[1.9rem] leading-[1.08] text-balance outline-none lg:text-[2.5rem]">
          {nasta ? 'Byt stuga' : 'Byt slutmål'}
        </h2>
        <p className="mt-0.5 text-muted-foreground">{nasta ? `Nu sover ni i ${nu}.` : `Nu slutar turen i ${nu}.`}</p>
      </div>
      {byt.lage === 'laddar' && (
        <Laddar text="Letar efter stugor" className="space-y-2">
          <Skelett className="h-14 rounded-ruta" />
          <Skelett className="h-64 rounded-ruta" />
        </Laddar>
      )}
      {byt.lage === 'fel' && <p role="status">Det gick inte att hämta stugorna. Kontrollera uppkopplingen och försök igen.</p>}
      {byt.lage === 'klar' && (
        <>
          <SokFalt etikett="Sök stuga" doldEtikett varde={byt.sok} onAndra={byt.setSok} placeholder="Sök stuga i närheten" />
          {byt.synliga.length > 0 ? (
            <ul aria-label="Stugor i närheten" className="border-b border-border">
              {byt.synliga.map((v) => (
                <li key={v.id} className="border-t border-border">
                  <Stugrad val={v} onVald={() => byt.valj(v)} />
                </li>
              ))}
            </ul>
          ) : (
            <p role="status">
              {byt.sok.trim() ? `Ingen stuga med det namnet inom ${MAX_DAG_KM} km` : `Det finns ingen annan stuga inom ${MAX_DAG_KM} km`} längs lederna på kartan.
            </p>
          )}
          {byt.fler > 0 && (
            <button type="button" className={textknappStil} onClick={byt.visaFler}>
              Visa {byt.fler} till
            </button>
          )}
        </>
      )}
      <Button variant="outline" onClick={onAvbryt}>
        Avbryt
      </Button>
    </div>
  )
}

function Stugrad({ val, onVald }: { val: Stugval; onVald: () => void }) {
  const { plats, vag, nasta } = val
  return (
    <button
      type="button"
      onClick={onVald}
      className="flex min-h-16 w-full items-center gap-3 px-1 py-2.5 text-left transition-colors hover:bg-primary-soft/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-3"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
        <Ikon namn={LAGERIKONER.stugor} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold break-words">{plats.ort}</span>
        <span className="block text-sm text-muted-foreground">
          {vag.profil && `${hojdText(vag.profil.upp)} upp`}
          {nasta !== undefined && `${vag.profil ? '. ' : ''}${nasta ? `Nästa dag ${avrundad(nasta)}` : 'Ingen led till nästa stopp'}`}
        </span>
      </span>
      <span className={cn(TAL, 'text-lg lg:text-xl')}>{avrundad(vag)}</span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  )
}

function Forslaget({
  val,
  fran,
  dag,
  nasta,
  rubrik,
  onByt,
  onTillbaka,
  onAndel,
}: {
  val: Stugval
  fran: string
  dag: Etappdag
  nasta: Etappdag | null
  rubrik: React.RefObject<HTMLHeadingElement | null>
  onByt: (val: Stugval) => Promise<string | null>
  onTillbaka: () => void
  onAndel: (andel: number | null) => void
}) {
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState<string | null>(null)
  const { plats, vag } = val
  async function spara() {
    setSparar(true)
    setFel(null)
    const svar = await onByt(val)
    if (svar === null) return
    setFel(svar)
    setSparar(false)
  }
  return (
    <>
      <button type="button" className={cn(textknappStil, 'mb-1')} onClick={onTillbaka}>
        <ArrowLeft className="size-4" aria-hidden />
        Fler stugor
      </button>
      <p className="text-muted-foreground">Förslag för dag {dag.dag}</p>
      <h2 ref={rubrik} tabIndex={-1} className="mt-0.5 text-[1.9rem] leading-[1.08] break-words outline-none lg:text-[2.5rem]">
        {plats.ort}
      </h2>
      <p className="mt-0.5 text-muted-foreground">från {fran}</p>
      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className={cn(TAL, 'text-4xl lg:text-5xl')}>{avrundad(vag)}</p>
        {vag.profil && <Hojdmeter profil={vag.profil} />}
      </div>
      {vag.langd > LANG_DAG && (
        <p className="mt-2">
          <Bricka ton="rost">Lång dag</Bricka>
        </p>
      )}
      {vag.profil && <Hojdkurva profil={vag.profil} onAndel={onAndel} />}
      {vag.texter.map((t) => (
        <p key={t.text} className="mt-3 text-pretty">
          {vag.texter.length > 1 && (
            <span className="font-semibold">
              {t.fran} till {t.till}.{' '}
            </span>
          )}
          {t.text}
        </p>
      ))}
      {vag.hinder.map((h) => (
        <p key={h.text} className="mt-3 text-pretty">
          {h.text}
        </p>
      ))}
      <div className="mt-4 space-y-1 rounded-ruta bg-primary-soft px-4 py-3">
        {nasta && (
          <p className="font-semibold text-pretty">
            {val.nasta
              ? `Dag ${nasta.dag} blir ${plats.ort} till ${nasta.etapp?.till}, ${avrundad(val.nasta)}${val.nasta.profil ? ` och ${hojdText(val.nasta.profil.upp)} upp` : ''}.`
              : nasta.etapp?.till === plats.ort
                ? `Då är ni redan i ${plats.ort} dag ${nasta.dag}, så den dagen får ni planera om.`
                : `Vi hittar ingen led från ${plats.ort} till nästa stopp, så dag ${nasta.dag} får ni planera om.`}
          </p>
        )}
        {nasta && val.nasta && val.nasta.langd > LANG_DAG && <p>Det blir en lång dag. Byt var den slutar också, om ni vill.</p>}
        {dag.etapp?.boende !== 'ingen' && <p>{utanBokning(plats.namn) ? 'Stugan går inte att boka i förväg.' : 'Kolla att stugan är öppen och boka den själva.'}</p>}
        {dag.etapp?.bokad && <p>Ni har bokat {dag.etapp.natt ?? dag.etapp.till}. Avboka den själva om ni byter.</p>}
      </div>
      {fel && (
        <p role="alert" className="mt-3 font-semibold text-accent-strong">
          {fel}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={sparar} onClick={spara}>
          {sparar ? 'Sparar …' : `Byt till ${plats.ort}`}
        </Button>
      </div>
    </>
  )
}
