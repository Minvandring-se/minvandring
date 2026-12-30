// En kort text om en dag som ingen har skrivit något om, uträknad ur höjdkurvan och platserna på leden. Säger bara
// sådant som går att räkna ut, så att den stämmer för alla leder. Rena funktioner utan karta och nät.
import { HOJDSTEG_KM, type Hojdprofil } from '@/moduler/turer/logik/ledhojd'

/** Så många platser räknas upp högst. */
const MAX_PLATSER = 3
/** En kilometer som går så här många meter upp eller ner räknas som brant. */
const BRANT_M = 100

const tio = (m: number) => (Math.round(m / 10) * 10).toLocaleString('sv-SE')
const lista = (namn: readonly string[]) => (namn.length < 2 ? namn.join('') : `${namn.slice(0, -1).join(', ')} och ${namn[namn.length - 1]}`)

/** Hur dagen är att gå, efter hur mycket det går upp och ner per kilometer. */
function karaktar({ langd, upp, ner, hogst, lagst }: Hojdprofil): string {
  const perKm = (upp + ner) / langd
  if (perKm < 12) return 'Nästan platt hela vägen.'
  if (upp > ner * 2.5 && upp - ner > 100) return 'Mest uppför.'
  if (ner > upp * 2.5 && ner - upp > 100) return 'Mest nedför.'
  if (perKm < 25) return 'Små backar och ganska lätt.'
  if (hogst - lagst < 120) return 'Backigt, med många korta backar.'
  return perKm < 60 ? 'Kuperat, både upp och ner.' : 'Mycket upp och ner, så räkna med en tung dag.'
}

/** Den brantaste kilometern, om någon är brant. */
function brantast({ hojder, langd }: Hojdprofil): string | null {
  const steg = Math.round(1 / HOJDSTEG_KM)
  let bast = { i: 0, d: 0 }
  for (let i = 0; i + steg < hojder.length; i++) {
    const d = hojder[i + steg] - hojder[i]
    if (Math.abs(d) > Math.abs(bast.d)) bast = { i, d }
  }
  if (Math.abs(bast.d) < BRANT_M) return null
  const km = bast.i * HOJDSTEG_KM
  const plats = km < 1 ? 'i början' : km + 2 > langd ? 'i slutet' : `efter ungefär ${Math.round(km)} km`
  return `Brantast är det ${plats}, ${tio(Math.abs(bast.d))} meter ${bast.d > 0 ? 'upp' : 'ner'} på en kilometer.`
}

/** Högsta punkten, när den ligger en bit in på dagen och märks. */
function hogsta({ hojder, hogst, langd }: Hojdprofil): string | null {
  const km = hojder.indexOf(hogst) * HOJDSTEG_KM
  if (km < 1 || km > langd - 1 || hogst - Math.max(hojder[0], hojder[hojder.length - 1]) < 50) return null
  return `Högst är ni efter ungefär ${Math.round(km)} km, på ${tio(hogst)} meter.`
}

/** "Mest uppför. Brantast är det i början, 140 meter upp på en kilometer. Ni passerar Lappjordhyttan." */
export function dagstext(profil: Hojdprofil | null, passerar: readonly string[] = []): string | null {
  // En halvtimmes promenad behöver ingen beskrivning.
  const hojd = profil && profil.langd >= 2 ? [karaktar(profil), brantast(profil), hogsta(profil)] : []
  const forbi =
    passerar.length === 0
      ? null
      : `Ni passerar ${passerar.length > MAX_PLATSER ? `bland annat ${lista(passerar.slice(0, MAX_PLATSER))}` : lista(passerar)}.`
  return [...hojd, forbi].filter((m) => m !== null).join(' ') || null
}
