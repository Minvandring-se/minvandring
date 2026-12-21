// Vad som hamnar utanför turen när antalet vandringsdagar eller reservdagar ändras, för varningen i Ändra uppgifter.
import { maltiderUtanforTuren } from '@/moduler/mat'

export interface Dagar {
  dagar: number | null
  reservdagar: number
}

/** Måltiderna (appens dagnyckel) och etapperna som ligger i turen nu och hamnar utanför den med de nya dagarna. */
export function hamnarUtanfor(
  fore: Dagar,
  efter: Dagar,
  maltider: readonly { dag: number }[],
  etapper: readonly { dag: number }[],
): { maltider: number; etapper: number } {
  const iTurenNu = maltider.filter((m) => maltiderUtanforTuren(fore.dagar, fore.reservdagar, [m]) === 0)
  const etapperNu = etapper.filter((e) => e.dag <= (fore.dagar ?? 0))
  return {
    maltider: maltiderUtanforTuren(efter.dagar, efter.reservdagar, iTurenNu),
    etapper: etapperNu.filter((e) => e.dag > (efter.dagar ?? 0)).length,
  }
}

/** "3 måltider och 1 etapp ligger på dagar som inte finns kvar. …", eller null när inget hamnar utanför. */
export function dagvarning({ maltider, etapper }: { maltider: number; etapper: number }): string | null {
  if (maltider === 0 && etapper === 0) return null
  const delar = [
    maltider > 0 ? `${maltider} ${maltider === 1 ? 'måltid' : 'måltider'}` : null,
    etapper > 0 ? `${etapper} ${etapper === 1 ? 'etapp' : 'etapper'}` : null,
  ].filter((d): d is string => d !== null)
  const var_ = maltider > 0 && etapper > 0 ? 'under Mat och Etapper' : maltider > 0 ? 'under Mat' : 'under Etapper'
  return `${delar.join(' och ')} ligger på dagar som inte finns kvar efter ändringen. Allt sparas och visas för sig ${var_}.`
}
