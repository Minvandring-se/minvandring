import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { textlankStil } from '@/components/ui/knappStil'
import { Nyckeltal } from '@/components/ui/nyckeltal'
import { Panel } from '@/components/ui/panel'
import { type Arstid, formateraPatroner, gasbehov, patronforslag, PRIMUS_G } from '@/moduler/mat'
import { type Gasrad, gasAttLaggaTill, gasdom, onodigGas } from '@/moduler/packning/logik/gaslage'
import { type Forslag as Packforslag, gasforslag } from '@/moduler/packning/logik/packlista'
import { listnamn, versionstext } from '@/moduler/utrustning'
import { hallIhop } from '@/lib/texter'
import type { PackradRad } from '@/lib/typer'
import { formateraVikt } from '@/lib/viktformat'
import { cn } from '@/lib/utils'

/** Primus siffror som patroner, till exempel "100 g för en dag, 230 g för en helg och 2 × 230 g för en vecka". */
function primusText(arstid: Arstid): string {
  const { dag, helg, vecka } = PRIMUS_G[arstid]
  const p = (g: number) => formateraPatroner(patronforslag(g) ?? [])
  return `${p(dag)} för en dag, ${p(helg)} för en helg och ${p(vecka)} för en vecka`
}

function Forslag({ personer, dagar, arstid }: { personer: number; dagar: number; arstid: Arstid }) {
  const behov = gasbehov(personer, dagar, arstid)
  const patroner = patronforslag(behov)
  return (
    <>
      <span className="block">{patroner ? formateraPatroner(patroner) : 'Fler än åtta patroner'}</span>
      <span className="block text-sm font-normal text-muted-foreground">cirka {formateraVikt(behov)} gas</span>
    </>
  )
}

/** Gasen i packlistan och om den räcker, med raderna att öppna. */
function IPacklistan({ gas, annat, behov, jag, vinter, onOppnaRad }: { gas: readonly Gasrad[]; annat: boolean; behov: number; jag: boolean; vinter: boolean; onOppnaRad: (rad: PackradRad) => void }) {
  const { dom, gram } = gasdom(gas, behov)
  const over = onodigGas(gram, behov)
  const text = {
    ingen: annat ? 'Ingen gas i packlistan, men ett annat bränsle.' : 'Ingen gas i packlistan än.',
    racker: `${formateraVikt(gram)} gas räcker ${vinter ? 'med snösmältning' : 'på sommaren'}.${over === null ? '' : ` Det är ${formateraVikt(over)} mer än förslaget.`}`,
    for_lite: `${formateraVikt(gram)} gas, ${formateraVikt(behov - gram)} mindre än förslaget.${annat ? ' Det finns också ett annat bränsle, som inte räknas här.' : ''}`,
    okand: `Det går inte att se hur stor ${gas.length === 1 ? 'patronen' : 'varje patron'} är. Öppna saken och välj vilken patron ${jag ? 'du' : 'ni'} har.`,
  }[dom]
  return (
    <div>
      <h3 className="text-base font-semibold">I packlistan</h3>
      <p className={cn('text-sm', dom === 'for_lite' && !annat ? 'font-medium text-accent-strong' : 'text-muted-foreground')}>{text}</p>
      {gas.length > 0 && (
        <ul className="divide-y divide-border">
          {gas.map(({ rad, gram: g }) => (
            <li key={rad.id}>
              <button
                type="button"
                onClick={() => onOppnaRad(rad)}
                className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <span className="min-w-0 break-words">
                  {rad.antal > 1 && `${rad.antal} × `}
                  {hallIhop([listnamn(rad), versionstext(rad)].filter(Boolean).join(', '))}
                  {rad.gemensam && !rad.bars_av && <span className="block text-sm text-accent-strong">Ingen bär den än</span>}
                </span>
                <span className={cn('shrink-0 text-sm tabular-nums', g === null && 'text-muted-foreground')}>{g === null ? 'Storlek saknas' : `${formateraVikt(g)} gas`}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/**
 * Patronerna som räcker till turen enligt Primus riktlinje för en person med eget kök, på sommaren och med
 * snösmältning, räknat på personer och dagar med reservdagarna. En vintertur visar snösmältningen först.
 * Under dem står gasen som ligger i packlistan och om den räcker, och knappen som lägger till det som fattas.
 */
export function Gasbehov({
  personer,
  dagar,
  vinter = false,
  gas,
  annat,
  kanAndra,
  fel,
  onLaggTill,
  onOppnaRad,
  onStang,
}: {
  personer: number
  dagar: number
  vinter?: boolean
  gas: readonly Gasrad[]
  annat: boolean
  kanAndra: boolean
  /** Felet när gasen inte gick att lägga till. Står i panelen, eftersom den ligger ovanpå sidan. */
  fel: string | null
  /** Klar när packlistan är hämtad igen, så att knappen inte lägger till samma gas två gånger. */
  onLaggTill: (forslag: Packforslag) => Promise<unknown>
  onOppnaRad: (rad: PackradRad) => void
  onStang: () => void
}) {
  const [laggerTill, setLaggerTill] = useState(false)
  const behov = gasbehov(personer, dagar, vinter ? 'vinter' : 'sommar')
  const forslag = kanAndra ? gasforslag(gasAttLaggaTill(gas, annat, behov)) : null
  async function laggTill(f: Packforslag) {
    setLaggerTill(true)
    await onLaggTill(f)
    setLaggerTill(false)
  }
  const sommar = { etikett: 'Sommar', varde: <Forslag personer={personer} dagar={dagar} arstid="sommar" /> }
  const sno = { etikett: 'Med snösmältning', varde: <Forslag personer={personer} dagar={dagar} arstid="vinter" /> }
  return (
    <Panel etikett="Gas till köket" mitten liten onStang={onStang} rubrik={<h2 className="text-2xl">Gas till köket</h2>}>
      <div className="space-y-4 pb-2">
        <Nyckeltal varden={vinter ? [sno, sommar] : [sommar, sno]} />
        <IPacklistan gas={gas} annat={annat} behov={behov} jag={personer === 1} vinter={vinter} onOppnaRad={onOppnaRad} />
        {forslag && (
          <Button className="w-full" disabled={laggerTill} onClick={() => void laggTill(forslag)}>
            <Plus className="size-4" aria-hidden />
            <span>Lägg till {hallIhop(forslag.namn.replace('Gas, ', ''))} gas</span>
          </Button>
        )}
        {fel && (
          <p role="alert" className="text-sm text-destructive">
            {fel}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          {personer === 1 ? '1 person' : `${personer} personer`} i {dagar === 1 ? '1 dag' : `${dagar} dagar`} med reservdagarna. Förslaget
          följer Primus riktlinje för en person med eget kök: {primusText('sommar')} på sommaren, och {primusText('vinter')} när man
          smälter snö. Delar ni kök går det åt mindre per person, och blåst och kyla kan kräva mer.
        </p>
        <Link
          to="/matplanering/tips"
          className={cn(textlankStil, 'text-sm')}
        >
          Mer om bränsle i tipsen
        </Link>
      </div>
    </Panel>
  )
}
