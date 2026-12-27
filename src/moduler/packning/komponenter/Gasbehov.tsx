import { Link } from 'react-router'
import { textlankStil } from '@/components/ui/knappStil'
import { Nyckeltal } from '@/components/ui/nyckeltal'
import { Panel } from '@/components/ui/panel'
import { type Arstid, formateraPatroner, gasbehov, patronforslag, PRIMUS_G } from '@/moduler/mat'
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

/**
 * Patronerna som räcker till turen enligt Primus riktlinje för en person med eget kök, på sommaren och med
 * snösmältning, räknat på personer och dagar med reservdagarna. En vintertur visar snösmältningen först.
 */
export function Gasbehov({ personer, dagar, vinter = false, onStang }: { personer: number; dagar: number; vinter?: boolean; onStang: () => void }) {
  const sommar = { etikett: 'Sommar', varde: <Forslag personer={personer} dagar={dagar} arstid="sommar" /> }
  const sno = { etikett: 'Med snösmältning', varde: <Forslag personer={personer} dagar={dagar} arstid="vinter" /> }
  return (
    <Panel etikett="Gas till köket" mitten liten onStang={onStang} rubrik={<h2 className="text-2xl">Gas till köket</h2>}>
      <div className="space-y-4 pb-2">
        <Nyckeltal varden={vinter ? [sno, sommar] : [sommar, sno]} />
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
