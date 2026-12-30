// Turen som utskrift eller PDF: en daterad kopia av etapperna, maten per dag, vem som bär vad och packlistan.
import { atsAnnanstans, kostrad, MALTIDER, svensktNamn, type Kostrad } from '@/moduler/mat'
import { vikterSaknas, type Startvikt } from '@/moduler/packning'
import { formateraVikt } from '@/lib/viktformat'
import { dagensDatum, MANADER } from '@/lib/datum'
import type { DeltagareRad, Kostbehov, Maltidsrad, Matatare, Matprodukt, PackradRad, PackstatusRad, Ratt, Turmatrad, Typ } from '@/lib/typer'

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
}

/**
 * Det varje deltagare tar med: det egna, det gemensamma hen bär och det alla ska ha (med ens egen modell när den
 * finns), med bocken som den står i packlistan. Rader som inte är med i turen hoppas över. Deltagare utan något kommer
 * inte med, utom de som bär mat (barMat). ingenBar är gemensamma saker som ingen tar med än.
 */
export function packPerPerson(
  rader: readonly PackradRad[],
  status: readonly PackstatusRad[],
  deltagare: readonly Pick<DeltagareRad, 'id' | 'namn' | 'typ'>[],
  barMat: ReadonlySet<string> = new Set(),
): { personer: Bararlista[]; ingenBar: string[] } {
  const statusFor = new Map(status.map((s) => [`${s.packrad_id}:${s.deltagare_id}`, s]))
  const med = [...rader].filter((r) => r.med).sort((a, b) => a.sortering - b.sortering)
  const personer = deltagare
    .map((d): Bararlista => {
      const egna = med
        .filter((r) => (r.alla ? d.typ === 'person' && !statusFor.get(`${r.id}:${d.id}`)?.behovs_inte : r.bars_av === d.id))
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
      }
    })
    .filter((p) => p.rader.length > 0 || barMat.has(p.id))
  const ingenBar = med.filter((r) => r.gemensam && !r.bars_av).map((r) => r.namn)
  return { personer, ingenBar }
}

/** "Startvikt minst 22,1 kg, 1 vikt saknas, varav mat 8,9 kg. På kroppen 1,6 kg.", samma startvikt som i Packning. */
export function startviktstext(v: Pick<Startvikt, 'start' | 'saknas' | 'mat' | 'matSaknas' | 'kropp'>): string {
  const start = v.saknas > 0 ? `minst ${formateraVikt(v.start)}, ${vikterSaknas(v.saknas)}` : formateraVikt(v.start)
  return `Startvikt ${start}${v.mat > 0 ? `, varav mat ${v.matSaknas > 0 ? 'minst ' : ''}${formateraVikt(v.mat)}` : ''}.${v.kropp > 0 ? ` På kroppen ${formateraVikt(v.kropp)}.` : ''}`
}

// ─── Maten per dag ────────────────────────────────────────────────────────────

export interface Matrad {
  namn: string
  /** Hur många gånger rätten står i måltiden med samma bärare och ätare. */
  antal: number
  /** Namnet på den som bär, eller null när ingen gör det. */
  barsAv: string | null
  /** Alla delar: var och en som äter bär sin egen del. Då är barsAv null. */
  allaDelar: boolean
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
  /** Hela turen, som inte hör till någon dag. */
  turmat?: readonly Pick<Turmatrad, 'id' | 'ratt_id' | 'sortering' | 'bars_av' | 'alla_delar'>[]
  atare: readonly Matatare[]
  pasar: ReadonlyMap<string, Pick<Matprodukt, 'marke' | 'namn'>>
}

/** Raderna med namn, bärare och ätare, där samma rätt med samma bärare och ätare slås ihop med antal. */
function matrader(plan: Matutskrift, rader: readonly Pick<Maltidsrad, 'id' | 'ratt_id' | 'sortering' | 'bars_av' | 'alla_delar'>[], namn: ReadonlyMap<string, string>): Matrad[] {
  const ratter = new Map(plan.ratter.map((r) => [r.id, r]))
  const atare = new Map<string, string[]>()
  for (const a of plan.atare) atare.set(a.maltid_id, [...(atare.get(a.maltid_id) ?? []), a.deltagare_id])
  const ut: (Matrad & { nyckel: string })[] = []
  for (const r of [...rader].sort((a, b) => a.sortering - b.sortering)) {
    const ratt = ratter.get(r.ratt_id)
    if (!ratt) continue
    const pase = ratt.matprodukt_id ? plan.pasar.get(ratt.matprodukt_id) : undefined
    const vilka = atare.get(r.id)?.map((id) => namn.get(id) ?? 'Inte längre med i turen').sort((a, b) => a.localeCompare(b, 'sv')) ?? null
    const barsAv = r.bars_av ? (namn.get(r.bars_av) ?? 'Inte längre med i turen') : null
    const nyckel = `${r.ratt_id}:${r.alla_delar ? 'alla' : (r.bars_av ?? '')}:${vilka?.join(',') ?? ''}`
    const finns = ut.find((x) => x.nyckel === nyckel)
    if (finns) finns.antal++
    else ut.push({ nyckel, namn: pase ? svensktNamn(pase) : ratt.namn, antal: 1, barsAv, allaDelar: !!r.alla_delar, atare: vilka })
  }
  return ut.map(({ nyckel: _n, ...rad }) => rad)
}

/** Hela turen för utskriften: snacks, fika och basvaror som inte hör till någon dag. */
export function matIHelaTuren(plan: Matutskrift, namn: ReadonlyMap<string, string>): Matrad[] {
  return matrader(plan, plan.turmat ?? [], namn)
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
  return dagar.map((d) => ({
    namn: d.namn,
    datum: d.reserv ? null : dagensDatum(avresa, d.dag),
    maltider: MALTIDER.map((m) => ({
      etikett: m.etikett,
      ratter: matrader(plan, plan.maltider.filter((r) => r.dag === d.dag && r.maltid === m.nyckel), namn),
    })).filter((m) => m.ratter.length > 0),
  }))
}

/** "Bär: Anna · Äter: Anna, Bo", "Var och en bär sin del" eller "Ingen bär än". Ätarna står bara med när inte alla äter. */
export function matradText(r: Matrad): string {
  // Det som äts hemma eller ute har inget att bära.
  const delar = atsAnnanstans({ namn: r.namn, matprodukt_id: null }) ? [] : [r.allaDelar ? 'Var och en bär sin del' : r.barsAv ? `Bär: ${r.barsAv}` : 'Ingen bär än']
  if (r.atare) delar.push(`Äter: ${r.atare.join(', ')}`)
  return delar.join(' · ')
}

// ─── Kostbehov ────────────────────────────────────────────────────────────────

/**
 * Kostbehoven per person i deltagarnas ordning, som i matfliken: de som personerna själva har angett och samtyckt till
 * att visa för turen (en rad i kostbehov finns bara med samtycke), "Inga kostbehov" eller "Inte angett".
 */
export function kostbehovPerPerson(
  kostbehov: readonly Kostbehov[],
  deltagare: readonly Pick<DeltagareRad, 'id' | 'namn' | 'typ'>[],
): { id: string; namn: string; kost: Kostrad }[] {
  const perId = new Map(kostbehov.map((k) => [k.deltagare_id, k]))
  return deltagare.filter((d) => d.typ === 'person').map((d) => ({ id: d.id, namn: d.namn, kost: kostrad(perId.get(d.id)) }))
}
