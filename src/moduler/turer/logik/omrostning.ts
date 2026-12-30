// Omröstningar i turen: gruppen svarar på vilka datum, vilken led eller plats, eller något eget, som passar. Rena
// funktioner utan databas.
import type { DeltagareRad, Tur } from '@/lib/typer'
import { tolkaNar, type Nar, type Narfel } from '@/moduler/turer/logik/nytur'
import { datumIntervall } from '@/moduler/turer/logik/turlista'

export type Omrostningstyp = 'datum' | 'plats' | 'eget'
export type Svar = 'passar' | 'kanske' | 'passar_inte'

/** Sorterna, med frågan som fylls i från början. Samma nycklar som checken på omrostningar.typ. */
export const OMROSTNINGSTYPER: readonly { varde: Omrostningstyp; namn: string; fraga: string }[] = [
  { varde: 'datum', namn: 'Datum', fraga: 'Vilka datum passar?' },
  { varde: 'plats', namn: 'Led eller plats', fraga: 'Vart ska vi gå?' },
  { varde: 'eget', namn: 'Eget', fraga: '' },
]

/** Svaren, i den ordning de visas. Samma nycklar som checken på omrostningssvar.svar. */
export const SVARSVAL: readonly { varde: Svar; namn: string }[] = [
  { varde: 'passar', namn: 'Passar' },
  { varde: 'kanske', namn: 'Kanske' },
  { varde: 'passar_inte', namn: 'Passar inte' },
]

// Samma gränser som i databasen.
export const FRAGA_MAX = 120
export const ALTERNATIV_MAX = 80
export const KOMMENTAR_MAX = 200
export const MIN_ALTERNATIV = 2
export const MAX_ALTERNATIV = 8
export const MAX_OMROSTNINGAR = 30

export interface Alternativ {
  id: string
  /** Tomt för datum. */
  namn: string | null
  kommentar: string | null
  avresa: string | null
  hemkomst: string | null
  dagar: number | null
  sortering: number
  svar: { deltagare_id: string; svar: Svar }[]
}

export interface Omrostning {
  id: string
  typ: Omrostningstyp
  fraga: string
  /** Tomt så länge det går att svara. */
  avslutad: string | null
  valt: string | null
  skapad: string
  alternativ: Alternativ[]
}

/** De öppna först, nyast överst, sedan de avslutade med den senast avslutade överst. Alternativen i sin ordning. */
export function sorteraOmrostningar(omrostningar: readonly Omrostning[]): Omrostning[] {
  return omrostningar
    .map((o) => ({ ...o, alternativ: [...o.alternativ].sort((a, b) => a.sortering - b.sortering) }))
    .sort((a, b) => Number(!!a.avslutad) - Number(!!b.avslutad) || (b.avslutad ?? b.skapad).localeCompare(a.avslutad ?? a.skapad))
}

/** Alternativet som text: namnet, eller datumen ("12–16 augusti 2027"). */
export function alternativtext(a: Pick<Alternativ, 'namn' | 'avresa' | 'hemkomst'>): string {
  return a.namn ?? datumIntervall(a.avresa, a.hemkomst)
}

/** Raden under alternativet: kommentaren, eller antalet vandringsdagar för datum. */
export function alternativinfo(a: Pick<Alternativ, 'kommentar' | 'dagar'>): string | null {
  const dagar = a.dagar === null ? null : a.dagar === 1 ? '1 vandringsdag' : `${a.dagar} vandringsdagar`
  return a.kommentar ?? dagar
}

/** Vilka som har svarat vad på ett alternativ, i deltagarnas ordning. Bara de svar som någon har gett. */
export function svarPerVal(a: Pick<Alternativ, 'svar'>, deltagare: readonly Pick<DeltagareRad, 'id' | 'namn'>[]): { varde: Svar; namn: string; vilka: string[] }[] {
  const svar = new Map(a.svar.map((s) => [s.deltagare_id, s.svar]))
  return SVARSVAL.map((v) => ({ ...v, vilka: deltagare.filter((d) => svar.get(d.id) === v.varde).map((d) => d.namn) })).filter((v) => v.vilka.length > 0)
}

/** De med konto som inte har svarat på alla alternativ. Den som saknar konto kan inte svara. */
export function saknarSvar<T extends Pick<DeltagareRad, 'id' | 'typ' | 'user_id'>>(o: Pick<Omrostning, 'alternativ'>, deltagare: readonly T[]): T[] {
  return deltagare.filter((d) => d.typ === 'person' && d.user_id && o.alternativ.some((a) => !a.svar.some((s) => s.deltagare_id === d.id)))
}

/** Alternativet som passar flest, och vid lika det som passar minst antal dåligt. null när inget är ensamt bäst. */
export function passarFlest(alternativ: readonly Pick<Alternativ, 'id' | 'svar'>[]): string | null {
  const antal = (a: Pick<Alternativ, 'svar'>, s: Svar) => a.svar.filter((x) => x.svar === s).length
  const [forst, sedan] = alternativ
    .map((a) => ({ id: a.id, passar: antal(a, 'passar'), inte: antal(a, 'passar_inte') }))
    .sort((a, b) => b.passar - a.passar || a.inte - b.inte)
  if (!forst || forst.passar === 0) return null
  return sedan && sedan.passar === forst.passar && sedan.inte === forst.inte ? null : forst.id
}

/** Omröstningarna med de egna svaren som inte har hunnit sparas än. */
export function medEgnaSvar(omrostningar: readonly Omrostning[], egna: ReadonlyMap<string, Svar>, mittId: string | null): Omrostning[] {
  if (!mittId || egna.size === 0) return [...omrostningar]
  return omrostningar.map((o) => ({
    ...o,
    alternativ: o.alternativ.map((a) => {
      const svar = egna.get(a.id)
      return svar ? { ...a, svar: [...a.svar.filter((s) => s.deltagare_id !== mittId), { deltagare_id: mittId, svar }] } : a
    }),
  }))
}

/** Datumen i ett alternativ som fälten i Välj datum. */
export const narFranAlternativ = (a: Pick<Alternativ, 'avresa' | 'hemkomst' | 'dagar'>): Nar => ({
  avresa: a.avresa ?? '',
  hemkomst: a.hemkomst ?? '',
  dagar: a.dagar === null ? '' : String(a.dagar),
})

/** Har turen redan alternativets datum och vandringsdagar? */
export function harDatumen(tur: Pick<Tur, 'avresa' | 'hemkomst' | 'dagar'>, a: Pick<Alternativ, 'avresa' | 'hemkomst' | 'dagar'>): boolean {
  return tur.avresa === a.avresa && tur.hemkomst === a.hemkomst && (a.dagar === null || tur.dagar === a.dagar)
}

/** En rad i formuläret. Fälten för båda sorterna finns kvar när man byter sort. */
export interface Alternativutkast {
  nyckel: string
  namn: string
  kommentar: string
  nar: Nar
}

export const tomtAlternativ = (nyckel: string): Alternativutkast => ({ nyckel, namn: '', kommentar: '', nar: { avresa: '', hemkomst: '', dagar: '' } })

/** Det som skickas till skapa_omrostning. */
export interface NyOmrostning {
  typ: Omrostningstyp
  fraga: string
  alternativ: ({ namn: string; kommentar: string } | { avresa: string; hemkomst: string; dagar: number | null })[]
}

export type Omrostningsfel = { fel: string; /** Raden felet gäller, eller frågan. Saknas när det gäller hela formuläret. */ nyckel?: string; nar?: Narfel }

/** Kontrollerar formuläret. Rader som är helt tomma hoppas över. */
export function tolkaOmrostning(typ: Omrostningstyp, fraga: string, rader: readonly Alternativutkast[]): { ny: NyOmrostning } | Omrostningsfel {
  const f = fraga.trim()
  if (!f) return { nyckel: 'fraga', fel: 'Skriv vad ni ska rösta om.' }
  if (f.length > FRAGA_MAX) return { nyckel: 'fraga', fel: `Frågan får vara högst ${FRAGA_MAX} tecken.` }
  const alternativ: NyOmrostning['alternativ'] = []
  const sedda = new Set<string>()
  for (const { nyckel, namn, kommentar, nar } of rader) {
    let likhet: string
    if (typ === 'datum') {
      if (!nar.avresa && !nar.hemkomst && !nar.dagar.trim()) continue
      const t = tolkaNar(nar)
      if (!t.ok) return { nyckel, fel: t.fel, nar: { falt: t.falt, fel: t.fel } }
      if (!t.avresa || !t.hemkomst) {
        const fel = 'Fyll i både avresa och hemkomst.'
        return { nyckel, fel, nar: { falt: 'datum', fel } }
      }
      likhet = `${t.avresa} ${t.hemkomst} ${t.dagar}`
      alternativ.push({ avresa: t.avresa, hemkomst: t.hemkomst, dagar: t.dagar ?? null })
    } else {
      const n = namn.trim()
      const k = kommentar.trim()
      if (!n && !k) continue
      if (!n) return { nyckel, fel: 'Skriv vad alternativet heter.' }
      if (n.length > ALTERNATIV_MAX) return { nyckel, fel: `Alternativet får vara högst ${ALTERNATIV_MAX} tecken.` }
      if (k.length > KOMMENTAR_MAX) return { nyckel, fel: `Kommentaren får vara högst ${KOMMENTAR_MAX} tecken.` }
      likhet = n.toLowerCase()
      alternativ.push({ namn: n, kommentar: k })
    }
    if (sedda.has(likhet)) {
      const fel = 'Det här alternativet finns redan.'
      return { nyckel, fel, ...(typ === 'datum' && { nar: { falt: 'datum', fel } }) }
    }
    sedda.add(likhet)
  }
  if (alternativ.length < MIN_ALTERNATIV) return { fel: `Fyll i minst ${MIN_ALTERNATIV} alternativ.` }
  return { ny: { typ, fraga: f, alternativ } }
}
