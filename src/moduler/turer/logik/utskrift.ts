// Turen som utskrift eller PDF: en daterad kopia av etapperna, maten per dag, vem som bär vad och packlistan.
import { behovstext, MALTIDER, svensktNamn } from '@/moduler/mat'
import { dagensDatum, MANADER } from '@/lib/datum'
import type { DeltagareRad, Kostbehov, Maltidsrad, Matatare, Matprodukt, PackradRad, PackstatusRad, Ratt, Typ } from '@/lib/typer'

/** "Utskriven 1 december 2026 kl. 14.05", så att man ser hur gammal kopian är. Lokal tid. */
export function utskriftsdatum(nu: Date): string {
  const tid = `${String(nu.getHours()).padStart(2, '0')}.${String(nu.getMinutes()).padStart(2, '0')}`
  return `Utskriven ${nu.getDate()} ${MANADER[nu.getMonth()]} ${nu.getFullYear()} kl. ${tid}`
}

// ─── Packlistan per person ────────────────────────────────────────────────────

export interface Utskriftsrad {
  id: string
  namn: string
  antal: number
  /** Radens vikt i gram för bäraren, antal gånger vikten. null när vikten saknas (inte 0 g). */
  vikt: number | null
  typ: Typ
  packad: boolean
  /** Bärs åt gruppen. */
  gemensam: boolean
}

export interface Bararlista {
  id: string
  namn: string
  rader: Utskriftsrad[]
  /** Summan av vikterna som finns, och hur många rader som saknar vikt. */
  gram: number
  saknas: number
}

/**
 * Det varje deltagare tar med: det egna, det gemensamma hen bär och det alla ska ha (med ens egen modell när den
 * finns), med bocken som den står i packlistan. Rader som inte är med i turen hoppas över. Deltagare utan något kommer
 * inte med. ingenBar är gemensamma saker som ingen tar med än.
 */
export function packPerPerson(
  rader: readonly PackradRad[],
  status: readonly PackstatusRad[],
  deltagare: readonly Pick<DeltagareRad, 'id' | 'namn' | 'typ'>[],
): { personer: Bararlista[]; ingenBar: string[] } {
  const statusFor = new Map(status.map((s) => [`${s.packrad_id}:${s.deltagare_id}`, s]))
  const med = [...rader].filter((r) => r.med).sort((a, b) => a.sortering - b.sortering)
  const personer = deltagare
    .map((d): Bararlista => {
      const egna = med
        .filter((r) => (r.alla ? d.typ === 'person' : r.bars_av === d.id))
        .map((r): Utskriftsrad => {
          const s = statusFor.get(`${r.id}:${d.id}`)
          const egen = r.alla ? s : undefined
          const vikt = egen?.vikt_g ?? r.vikt_g
          return {
            id: r.id,
            namn: egen?.namn ?? r.namn,
            antal: r.antal,
            vikt: vikt === null ? null : vikt * r.antal,
            typ: r.typ,
            packad: s?.packad ?? false,
            gemensam: r.gemensam,
          }
        })
      return {
        id: d.id,
        namn: d.namn,
        rader: egna,
        gram: egna.reduce((s, r) => s + (r.vikt ?? 0), 0),
        saknas: egna.filter((r) => r.vikt === null).length,
      }
    })
    .filter((p) => p.rader.length > 0)
  const ingenBar = med.filter((r) => r.gemensam && !r.bars_av).map((r) => r.namn)
  return { personer, ingenBar }
}

// ─── Maten per dag ────────────────────────────────────────────────────────────

export interface Matrad {
  namn: string
  /** Hur många gånger rätten står i måltiden med samma bärare och ätare. */
  antal: number
  /** Namnet på den som bär, eller null när ingen gör det. */
  barsAv: string | null
  /** Namnen på dem som äter, eller null när alla äter. */
  atare: string[] | null
}

export interface Matutskriftsdag {
  namn: string
  /** "fredag 4 december", bara för vandringsdagar med känd avresa. */
  datum: string | null
  maltider: { etikett: string; ratter: Matrad[] }[]
}

export interface Matutskrift {
  ratter: readonly Pick<Ratt, 'id' | 'namn' | 'matprodukt_id'>[]
  maltider: readonly Maltidsrad[]
  atare: readonly Matatare[]
  pasar: ReadonlyMap<string, Pick<Matprodukt, 'marke' | 'namn'>>
}

/**
 * Turens dagar med måltiderna i ordning och rätterna i varje måltid. Samma rätt med samma bärare och ätare slås ihop
 * med antal. Måltider utan rätter kommer inte med, men dagen gör det, så att man ser att den saknar mat.
 */
export function matPerDag(
  plan: Matutskrift,
  dagar: readonly { dag: number; reserv: boolean; namn: string }[],
  avresa: string | null,
  namn: ReadonlyMap<string, string>,
): Matutskriftsdag[] {
  const ratter = new Map(plan.ratter.map((r) => [r.id, r]))
  const atare = new Map<string, string[]>()
  for (const a of plan.atare) atare.set(a.maltid_id, [...(atare.get(a.maltid_id) ?? []), a.deltagare_id])
  const rattnamn = (id: string) => {
    const r = ratter.get(id)
    if (!r) return null
    const pase = r.matprodukt_id ? plan.pasar.get(r.matprodukt_id) : undefined
    return pase ? svensktNamn(pase) : r.namn
  }
  return dagar.map((d) => ({
    namn: d.namn,
    datum: d.reserv ? null : dagensDatum(avresa, d.dag),
    maltider: MALTIDER.map((m) => {
      const rader = plan.maltider.filter((r) => r.dag === d.dag && r.maltid === m.nyckel).sort((a, b) => a.sortering - b.sortering)
      const ut: (Matrad & { nyckel: string })[] = []
      for (const r of rader) {
        const rnamn = rattnamn(r.ratt_id)
        if (!rnamn) continue
        const vilka = atare.get(r.id)?.map((id) => namn.get(id) ?? 'Inte längre med i turen').sort((a, b) => a.localeCompare(b, 'sv')) ?? null
        const barsAv = r.bars_av ? (namn.get(r.bars_av) ?? 'Inte längre med i turen') : null
        const nyckel = `${r.ratt_id}:${r.bars_av ?? ''}:${vilka?.join(',') ?? ''}`
        const finns = ut.find((x) => x.nyckel === nyckel)
        if (finns) finns.antal++
        else ut.push({ nyckel, namn: rnamn, antal: 1, barsAv, atare: vilka })
      }
      return { etikett: m.etikett, ratter: ut.map(({ nyckel: _n, ...rad }) => rad) }
    }).filter((m) => m.ratter.length > 0),
  }))
}

/** "Bär: Anna · Äter: Anna, Bo", eller "Ingen bär än". Ätarna står bara med när inte alla äter. */
export function matradText(r: Matrad): string {
  const delar = [r.barsAv ? `Bär: ${r.barsAv}` : 'Ingen bär än']
  if (r.atare) delar.push(`Äter: ${r.atare.join(', ')}`)
  return delar.join(' · ')
}

// ─── Kostbehov ────────────────────────────────────────────────────────────────

/**
 * Kostbehoven som personerna själva har angett och samtyckt till att visa för turen (en rad i kostbehov finns bara
 * med samtycke). Den som har svarat att hen inte har några kostbehov kommer inte med.
 */
export function kostbehovPerPerson(kostbehov: readonly Kostbehov[], deltagare: readonly Pick<DeltagareRad, 'id' | 'namn'>[]): { namn: string; text: string }[] {
  const perId = new Map(kostbehov.map((k) => [k.deltagare_id, k]))
  return deltagare.flatMap((d) => {
    const k = perId.get(d.id)
    const text = k ? behovstext(k) : ''
    return text ? [{ namn: d.namn, text }] : []
  })
}
