// Om dig under Inställningar: frivilliga uppgifter för anonym statistik och valet av herr- eller dammodeller.
// Nycklarna står också i checkarna på profiler (20261207110000_om_dig.sql), och ett test kontrollerar att de stämmer.
import type { Modellval } from '@/lib/typer'

export type Vandringsniva = 'nyborjare' | 'van' | 'mycket_van'

export const OM_DIG_TEXT = 'Frivilligt. Används i anonym statistik om var och hur folk vandrar, aldrig så att någon kan se att det är du.'

export const NIVAER: readonly { nyckel: Vandringsniva; namn: string; text: string }[] = [
  { nyckel: 'nyborjare', namn: 'Nybörjare', text: 'Några dagsturer eller första flerdagsturen' },
  { nyckel: 'van', namn: 'Van', text: 'Flera flerdagsturer, klarar dig själv i fjällen' },
  { nyckel: 'mycket_van', namn: 'Mycket van', text: 'Långa turer, vinter eller terräng utan led' },
]

export const MODELLVAL: readonly { nyckel: Modellval; namn: string }[] = [
  { nyckel: 'herr', namn: 'Herrmodeller' },
  { nyckel: 'dam', namn: 'Dammodeller' },
  { nyckel: 'bada', namn: 'Båda' },
]

export interface OmDig {
  hemkommun: string | null
  vandringsniva: Vandringsniva | null
  modellval: Modellval | null
}

/** En rad ur profiler som Om dig. Okända värden blir tomma. */
export function tolkaOmDig(rad: Partial<Record<keyof OmDig, unknown>> | null | undefined): OmDig {
  const hemkommun = typeof rad?.hemkommun === 'string' && /^[0-9]{4}$/.test(rad.hemkommun) ? rad.hemkommun : null
  const vandringsniva = NIVAER.find((n) => n.nyckel === rad?.vandringsniva)?.nyckel ?? null
  const modellval = MODELLVAL.find((m) => m.nyckel === rad?.modellval)?.nyckel ?? null
  return { hemkommun, vandringsniva, modellval }
}
