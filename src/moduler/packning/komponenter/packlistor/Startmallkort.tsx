import type { IkonNamn } from '@/components/ikoner/Ikon'
import { sakerText } from '@/moduler/packning/logik/packmallar'
import { antalSaker, type Startmall } from '@/moduler/packning/logik/startmallar'
import { Listkort } from './Listkort'

/** Ikonen för varje färdig lista. En lista utan egen ikon får fjället. */
const IKON: Record<string, IkonNamn> = {
  'fjalltur-talt': 'fjall',
  stugtur: 'hem',
  'helg-skogen': 'lagereld',
}

/** En av MinVandrings färdiga listor som kort: namn, beskrivning och antal saker. Ett tryck öppnar den. */
export function Startmallkort({ mall }: { mall: Startmall }) {
  return <Listkort fran till={`/packlistor/minvandring/${mall.id}`} ikon={IKON[mall.id] ?? 'fjall'} namn={mall.namn} text={mall.beskrivning} fakta={[sakerText(antalSaker(mall))]} />
}
