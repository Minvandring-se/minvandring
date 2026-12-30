/** Databasen lämnar högst så många rader per fråga. */
const SIDA = 1000
/** Högst så många rader hämtas totalt när inget annat anges. Hela livsmedelsdatabasen har drygt 2 600. */
export const MAX_TOTALT = 5000

/**
 * Alla rader för frågan, en sida om 1 000 i taget. Frågan måste ha en ordning som är unik per rad, till exempel id,
 * så att ingen rad hamnar på två sidor eller faller bort.
 */
export async function allaSidor<T>(sida: (fran: number, till: number) => PromiseLike<{ data: unknown; error: unknown }>, max = MAX_TOTALT): Promise<T[] | 'fel'> {
  const ut: T[] = []
  for (let fran = 0; fran < max; fran += SIDA) {
    const { data, error } = await sida(fran, fran + SIDA - 1)
    if (error) return 'fel'
    const rader = (data as T[] | null) ?? []
    ut.push(...rader)
    if (rader.length < SIDA) break
  }
  return ut
}
