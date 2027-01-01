import { FileText } from 'lucide-react'
import { dampad, Listrad } from '@/moduler/utrustning/komponenter/Listrad'
import { Radvikt } from '@/moduler/utrustning/komponenter/Radvikt'
import { detaljrad, listnamn } from '@/moduler/utrustning/logik/forradsrad'
import { hallIhop } from '@/lib/texter'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

/** Hårda bindestreck (U+2011), så att "2-Person" inte delas på två rader. */
const utanDelning = (text: string) => text.replaceAll('-', '\u2011')

/** En sak i listan: namnet, en dämpad rad med sorten, storleken och antalet, och vikten för alla exemplar till höger. */
export function Sakrad({ sak, vald, onVaxla, onVisa }: { sak: Forradssak; vald: boolean; onVaxla: () => void; onVisa: () => void }) {
  const under = detaljrad(sak)
  return (
    <Listrad id={sak.id} namn={listnamn(sak)} vald={vald} onVaxla={onVaxla} onVisa={onVisa} vikt={<Radvikt sak={sak} />}>
      {utanDelning(listnamn(sak))}
      {sak.notering && (
        <span title={sak.notering}>
          <FileText className="ml-1.5 inline size-3.75 align-[-2px] text-muted-foreground" aria-hidden />
          <span className="sr-only"> Har anteckning.</span>
        </span>
      )}
      {under && <span className={cn(dampad, 'block tabular-nums')}>{hallIhop(under)}</span>}
    </Listrad>
  )
}
