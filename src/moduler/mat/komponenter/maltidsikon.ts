import type { IkonNamn } from '@/components/ikoner/Ikon'
import type { Maltid } from '@/lib/typer'

/** MinVandrings ikon för varje måltid i matsedeln. */
export const MALTIDSIKON: Record<Maltid, IkonNamn> = { frukost: 'grot', lunch: 'matpase', middag: 'middag', mellanmal: 'mellanmal' }

/** Ikonen för Hela turen, snacks, fika och basvaror: kaffekoppen, som inte används för någon måltid. */
export const HELA_TUREN_IKON: IkonNamn = 'kaffe'

/** Ikonen före ett snabbval i Snacks och fika, där det finns en som passar. */
export const SNABBVALSIKON: Readonly<Record<string, IkonNamn | undefined>> = { Kaffe: 'kaffe', Te: 'kaffe' }
