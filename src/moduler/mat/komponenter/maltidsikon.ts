import type { IkonNamn } from '@/components/ikoner/Ikon'
import type { Maltid } from '@/lib/typer'

/** MinVandrings ikon för varje måltid i matsedeln. */
export const MALTIDSIKON: Record<Maltid, IkonNamn> = { frukost: 'grot', lunch: 'matpase', middag: 'middag', mellanmal: 'mellanmal' }
