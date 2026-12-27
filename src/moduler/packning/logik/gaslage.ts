import { formateraPatroner, gasbehov, patronforslag } from '@/moduler/mat'

/** Läget på raden Gas till köket under packlistan, till exempel "2 × 450 g och 100 g räcker på sommaren". null utan personer eller dagar. */
export function gaslage(personer: number, dagar: number, vinter: boolean): string | null {
  const behov = gasbehov(personer, dagar, vinter ? 'vinter' : 'sommar')
  if (behov === 0) return null
  const patroner = patronforslag(behov)
  return patroner ? `${formateraPatroner(patroner)} räcker ${vinter ? 'med snösmältning' : 'på sommaren'}` : 'Fler än åtta patroner'
}
