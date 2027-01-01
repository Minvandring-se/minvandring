import { ArrowLeft, ChevronRight, PencilLine } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Ikon } from '@/components/ikoner/Ikon'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Bricka } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { textknappStil, textlankStil } from '@/components/ui/knappStil'
import { SokFalt } from '@/components/ui/sokfalt'
import type { BytStuga } from '@/moduler/turer/hookar/useBytStuga'
import { TAL } from '@/moduler/turer/komponenter/etappstil'
import { Hojdkurva } from '@/moduler/turer/komponenter/Hojdkurva'
import { Hojdmeter } from '@/moduler/turer/komponenter/Hojdmeter'
import { Ledtriangel } from '@/moduler/turer/komponenter/UtanforLed'
import { LAGERIKONER } from '@/moduler/turer/komponenter/lagerikoner'
import { Delningsval } from '@/moduler/turer/komponenter/DelaDag'
import type { Turandring } from '@/moduler/turer/logik/dagval'
import { LANG_DAG_KM, MAX_DAG_KM, omvag, type Delning, type Stugval } from '@/moduler/turer/logik/bytstuga'
import { kmText, type Etappdag } from '@/moduler/turer/logik/etapper'
import { utanBokning } from '@/moduler/turer/logik/ledfakta'
import { hojdText } from '@/moduler/turer/logik/ledhojd'
import type { Vag } from '@/moduler/turer/logik/lednat'
import { stangdStuga } from '@/moduler/turer/logik/stugtider'
import { utanLedFakta, type UtanLedFakta } from '@/moduler/turer/logik/utanledfakta'
import { datumText } from '@/lib/datum'
import type { Tur } from '@/lib/typer'
import { cn } from '@/lib/utils'

const avrundad = (vag: Pick<Vag, 'langd'>) => kmText(Math.round(vag.langd * 10) / 10).replace(' ', '\u00a0')

/**
 * Byt stugan där en dag slutar. Först stugorna i närheten, som också visas på kartan, och när man väljer en visas dagen
 * som den blir: sträckan, höjdkurvan, texten och hur nästa dag ändras. Inget sparas förrän man trycker på Byt.
 */
export function BytStugaPanel({
  byt,
  dag,
  nasta,
  tur,
  dagar,
  onRita,
  onRitaTill,
  onByt,
  onDela,
  onAvbryt,
  onAndel,
}: {
  byt: BytStuga
  dag: Etappdag
  /** Nästa dag, om den är planerad. */
  nasta: Etappdag | null
  tur: Tur
  dagar: readonly Etappdag[]
  /** Öppnar kartan där man ritar dagen själv. */
  onRita: () => void
  /** Öppnar kartan där man ritar vägen till stugan. */
  onRitaTill: (val: Stugval) => void
  /** Sparar bytet och delar en lång dag i två. */
  onDela: (val: Stugval, delning: Delning, andring: Turandring) => Promise<string | null>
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

  if (vald && val) return <Forslaget key={vald.id} val={vald} fran={val.fran.ort} dag={dag} nasta={nasta} rubrik={rubrik} tur={tur} dagar={dagar} delbar={byt.delbar} onByt={onByt} onDela={onDela} onRita={() => onRitaTill(vald)} onTillbaka={() => byt.valj(null)} onAndel={onAndel} />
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
                  <Stugrad val={v} fran={byt.val?.fran.ort ?? null} onVald={() => byt.valj(v)} />
                </li>
              ))}
            </ul>
          ) : (
            <p role="status">
              {byt.sok.trim() ? `Ingen stuga med det namnet inom ${MAX_DAG_KM} km` : `Det finns ingen annan stuga inom ${MAX_DAG_KM} km`} längs lederna på kartan.
            </p>
          )}
          {byt.fler > 0 && (
            <div>
              <button type="button" className={textknappStil} onClick={byt.visaFler}>
                Visa {byt.fler} till
              </button>
            </div>
          )}
        </>
      )}
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={onRita}>
            <PencilLine className="size-4" aria-hidden />
            Rita egen väg
          </Button>
          <Button variant="ghost" onClick={onAvbryt}>
            Avbryt
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">Sover ni kvar i {nu} men går en annan väg dit kan ni rita den själva.</p>
      </div>
    </div>
  )
}

/** Det vi vet om vägen när leden saknas, med källan. */
function Faktatext({ fakta, className }: { fakta: UtanLedFakta; className?: string }) {
  return (
    <div className={className}>
      <p className="text-pretty">{fakta.text}</p>
      <a href={fakta.lasMer} target="_blank" rel="noopener noreferrer" className={textlankStil}>
        Läs mer hos Naturkartan
      </a>
    </div>
  )
}

function Stugrad({ val, fran, onVald }: { val: Stugval; fran: string | null; onVald: () => void }) {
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
          {val.utanLed && (utanLedFakta(fran, plats.ort)?.led ? 'Leden saknas på vår karta' : 'Ingen led dit')}
          {vag.profil && `${hojdText(vag.profil.upp)} upp`}
          {nasta !== undefined && `${vag.profil || val.utanLed ? '. ' : ''}${nasta ? `Nästa dag ${avrundad(nasta)}` : 'Ingen led till nästa stopp'}`}
        </span>
      </span>
      {val.utanLed ? (
        <Ledtriangel />
      ) : (
        <span className={cn(TAL, 'text-lg lg:text-xl')}>{avrundad(vag)}</span>
      )}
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
  tur,
  dagar,
  delbar,
  onByt,
  onDela,
  onRita,
  onTillbaka,
  onAndel,
}: {
  val: Stugval
  fran: string
  dag: Etappdag
  nasta: Etappdag | null
  rubrik: React.RefObject<HTMLHeadingElement | null>
  tur: Tur
  dagar: readonly Etappdag[]
  delbar: BytStuga['delbar']
  onByt: (val: Stugval) => Promise<string | null>
  onDela: (val: Stugval, delning: Delning, andring: Turandring) => Promise<string | null>
  onRita: () => void
  onTillbaka: () => void
  onAndel: (andel: number | null) => void
}) {
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState<string | null>(null)
  const { plats, vag } = val
  const rakt = val.utanLed ? null : omvag(vag)
  const fakta = utanLedFakta(fran, plats.ort)
  const nastaFakta = val.nasta === null || (val.nasta && omvag(val.nasta) !== null) ? utanLedFakta(plats.ort, nasta?.etapp?.till) : null
  const stangt = dag.etapp && dag.etapp.boende !== 'ingen' ? stangdStuga(tur.avresa, { ...dag, etapp: { ...dag.etapp, till: plats.ort, natt: plats.namn, boende: 'stuga' } }) : null
  async function spara(sparas: Promise<string | null>) {
    setSparar(true)
    setFel(null)
    const svar = await sparas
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
        {val.utanLed ? <p className="text-muted-foreground">Ungefär {Math.round(vag.langd)} km fågelvägen</p> : <p className={cn(TAL, 'text-4xl lg:text-5xl')}>{avrundad(vag)}</p>}
        {vag.profil && <Hojdmeter profil={vag.profil} />}
      </div>
      {val.utanLed && (
        <div className="mt-4 flex gap-2.5 rounded-ruta bg-accent-soft px-4 py-3 text-pretty">
          <Ledtriangel className="mt-0.5" />
          <div className="space-y-1.5">
            <p>
              <span className="font-semibold">
                {fakta?.led ? `Det finns en led mellan ${fran} och ${plats.ort}, men den saknas på vår karta.` : `Vi hittar ingen markerad led mellan ${fran} och ${plats.ort} som går på en dag.`}
              </span>{' '}
              Rita er egen väg på kartan, och kolla terräng, vattendrag och väder själva.
            </p>
            {fakta && <Faktatext fakta={fakta} />}
          </div>
        </div>
      )}
      {rakt !== null && <p className="mt-2 text-pretty text-muted-foreground">Leden går en omväg. Fågelvägen är det {avrundad({ langd: rakt })}, men där går ingen markerad led på vår karta.</p>}
      {rakt !== null && fakta && <Faktatext fakta={fakta} className="mt-2" />}
      {!val.utanLed && vag.langd > LANG_DAG_KM && (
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
        {nastaFakta && <Faktatext fakta={nastaFakta} />}
        {nasta && val.nasta && val.nasta.langd > LANG_DAG_KM && <p>{delbar?.dag === nasta.dag ? 'Det blir en lång dag, men den går att dela upp.' : 'Det blir en lång dag. Byt var den slutar också, om ni vill.'}</p>}
        {stangt && (
          <p className="font-semibold text-accent-strong">
            {plats.ort} är stängd då{stangt.oppnar && ` och öppnar ${datumText(stangt.oppnar)}`}.
          </p>
        )}
        {dag.etapp?.boende !== 'ingen' && !stangt && <p>{utanBokning(plats.namn) ? 'Stugan går inte att boka i förväg.' : 'Kolla att stugan är öppen och boka den själva.'}</p>}
        {dag.etapp?.bokad && <p>Ni har bokat {dag.etapp.natt ?? dag.etapp.till}. Avboka den själva om ni byter.</p>}
      </div>
      {fel && (
        <p role="alert" className="mt-3 font-semibold text-accent-strong">
          {fel}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {!val.utanLed && (
          <Button disabled={sparar} onClick={() => spara(onByt(val))}>
            {sparar ? 'Sparar …' : `Byt till ${plats.ort}`}
          </Button>
        )}
        <Button variant={val.utanLed ? undefined : 'outline'} disabled={sparar} onClick={onRita}>
          <PencilLine className="size-4" aria-hidden />
          Rita egen väg
        </Button>
      </div>
      {delbar && (
        <section aria-labelledby="dela-dagen" className="mt-6 space-y-2 border-t border-border pt-4">
          <h3 id="dela-dagen" className="text-xl">
            Dela upp dag {delbar.dag}?
          </h3>
          <Delningsval delbar={delbar} tur={tur} dagar={dagar} sparar={sparar} knapp={(ort) => `Byt och sov i ${ort} på vägen`} onSpara={(d) => spara(onDela(val, d, delbar.andring(d)!))} />
        </section>
      )}
    </>
  )
}
