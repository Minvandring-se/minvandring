import { viktstatus } from './forrad'
import { BRANSLE, KOKKARL, KOKVARMARE, bransleMed, passarMed } from './kokkarl'
import { uppraknade } from '@/lib/texter'
import type { Forradssak } from '@/lib/typer'

/**
 * Egna kök i förrådet: ett kök med ett eget namn och de saker ur förrådet som ingår i det, till exempel brännare,
 * kokkärl och bränsle. Samma sak kan ingå i flera kök, och sakerna finns kvar på sina vanliga platser i förrådet.
 */

export const KOKNAMN_MAX = 40
/** Lika många som databasen tar emot (skydda_kokdel och spara_kok). */
export const KOKDELAR_MAX = 50

export interface Kok {
  id: string
  namn: string
  /** Sakerna i förrådet som ingår, med id. */
  delar: string[]
}

/** Brännare och kompletta kök, det köket byggs kring. */
export function arVarmare(sak: Pick<Forradssak, 'underkategori'>): boolean {
  return (KOKVARMARE as readonly (string | null)[]).includes(sak.underkategori)
}

/** Felmeddelande för kökets namn, eller null när det duger. Namnet får bara finnas en gång, oavsett stora och små bokstäver. */
export function kontrolleraKoknamn(namn: string, kok: readonly Kok[], egetId: string | null): string | null {
  const rent = namn.trim()
  if (!rent) return 'Ge köket ett namn.'
  if (rent.length > KOKNAMN_MAX) return `Namnet får vara högst ${KOKNAMN_MAX} tecken.`
  if (kok.some((k) => k.id !== egetId && k.namn.trim().toLowerCase() === rent.toLowerCase())) return 'Du har redan ett kök med det namnet.'
  return null
}

/** Ett namn som inget av köken har: namnet som det är, annars med en siffra, "Primus Lite+ (2)". Högst 40 tecken. */
export function nyttKoknamn(bas: string, kok: readonly Pick<Kok, 'namn'>[]): string {
  const upptagna = new Set(kok.map((k) => k.namn.trim().toLowerCase()))
  const hel = bas.trim().slice(0, KOKNAMN_MAX).trim() || 'Mitt kök'
  if (!upptagna.has(hel.toLowerCase())) return hel
  const kort = hel.slice(0, KOKNAMN_MAX - 5).trim()
  for (let n = 2; ; n++) {
    const namn = `${kort} (${n})`
    if (!upptagna.has(namn.toLowerCase())) return namn
  }
}

/** Ordningen i ett kök: brännaren eller det kompletta köket, kokkärlen, bränslet och sist resten. */
function ordning(s: Forradssak): number {
  if (arVarmare(s)) return 0
  if (s.underkategori === KOKKARL) return 1
  if (s.underkategori === BRANSLE) return 2
  return 3
}

/** Sakerna i köket som finns i förrådet, i kökets ordning och sedan efter namn. */
export function kokssaker(kok: Pick<Kok, 'delar'>, saker: readonly Forradssak[]): Forradssak[] {
  const med = new Set(kok.delar)
  return saker.filter((s) => med.has(s.id)).sort((a, b) => ordning(a) - ordning(b) || a.namn.localeCompare(b.namn, 'sv'))
}

/**
 * Vad köket väger, i gram, hur många av sakerna som saknar vikt och om någon vikt är uppskattad. En saknad vikt räknas
 * inte som noll i det som visas: då är vikten bara en lägsta vikt.
 */
export function koketsVikt(delar: readonly Forradssak[]): { viktG: number; utanVikt: number; ungefar: boolean } {
  return {
    viktG: delar.reduce((summa, s) => summa + (s.vikt_g ?? 0) * s.antal, 0),
    utanVikt: delar.filter((s) => s.vikt_g === null).length,
    ungefar: delar.some((s) => viktstatus(s) === 'uppskattad'),
  }
}

/** Köken saken ingår i, i köklistans ordning. */
export function kokMedSak(sakId: string, kok: readonly Kok[]): Kok[] {
  return kok.filter((k) => k.delar.includes(sakId))
}

/** "Används i Sommarköket", "Används i Sommarköket och Vinterköket" eller "Används i 3 kök". Null när saken inte ingår i något. */
export function anvandsIText(sakId: string, kok: readonly Kok[]): string | null {
  const namn = kokMedSak(sakId, kok).map((k) => k.namn)
  if (namn.length === 0) return null
  return `Används i ${namn.length <= 2 ? uppraknade(namn) : `${namn.length} kök`}`
}

/** "Primus Lite+, kastrull och gas", eller "Inga delar än". */
export function delarText(delar: readonly Forradssak[]): string {
  return delar.length ? uppraknade(delar.map((d) => d.namn)) : 'Inga delar än'
}

function koksak(s: Forradssak) {
  return { id: s.id, underkategori: s.underkategori ?? '', egenskaper: s.produkter?.egenskaper, packvikt_g: s.vikt_g }
}

/**
 * Det i förrådet som kan läggas till i köket: köksutrustning som inte redan ingår i det. Har köket en brännare eller
 * ett komplett kök från katalogen kommer kokkärlen och bränslet som enligt katalogen passar i passar (det lättaste
 * först), och det som enligt katalogen inte passar visas inte. Allt annat kommer i ovriga, i kökets ordning.
 */
export function kokkandidater(delar: readonly Forradssak[], saker: readonly Forradssak[]): { passar: Forradssak[]; ovriga: Forradssak[] } {
  const med = new Set(delar.map((d) => d.id))
  const lediga = saker.filter((s) => s.kategori === 'kok' && !med.has(s.id))
  const sortera = (lista: Forradssak[]) => lista.sort((a, b) => ordning(a) - ordning(b) || a.namn.localeCompare(b.namn, 'sv'))
  const varmare = delar.filter((d) => arVarmare(d) && d.produkter)
  if (varmare.length === 0) return { passar: [], ovriga: sortera(lediga) }

  const bedombara = lediga.filter((s) => s.produkter && (s.underkategori === KOKKARL || s.underkategori === BRANSLE))
  const ok = new Set(
    varmare.flatMap((v) => {
      const k = koksak(v)
      return [...passarMed(k, bedombara.map(koksak)), ...bransleMed(k, bedombara.map(koksak))].map((p) => p.id)
    }),
  )
  const passar = bedombara.filter((s) => ok.has(s.id)).sort((a, b) => (a.vikt_g ?? Infinity) - (b.vikt_g ?? Infinity))
  const ovriga = lediga.filter((s) => !bedombara.includes(s))
  return { passar, ovriga: sortera(ovriga) }
}

/** Felet från databasen som text till användaren. */
export function kokfel(meddelande: string | undefined): string {
  if (meddelande?.includes('kok_unikt_namn') || meddelande?.includes('duplicate')) return 'Du har redan ett kök med det namnet.'
  if (meddelande?.includes('högst 50')) return `Ett kök kan ha högst ${KOKDELAR_MAX} delar.`
  if (meddelande?.includes('Hittar inget kök')) return 'Köket finns inte längre. Ladda om sidan.'
  if (meddelande?.includes('Bara köksutrustning')) return 'Bara saker i kategorin Kök kan ingå i ett kök.'
  return 'Det gick inte att spara köket. Kontrollera uppkopplingen och försök igen.'
}

/** "3 delar", "1 del" eller "inga delar än", efter kökets namn i förrådets lista. */
export function antalDelar(antal: number): string {
  return antal === 0 ? 'inga delar än' : `${antal} ${antal === 1 ? 'del' : 'delar'}`
}

/** Om kökets delar är markerade: alla, bara några eller inga. */
export function markeradeDelar(delar: readonly Forradssak[], valda: ReadonlySet<string>): boolean | 'delvis' {
  const antal = delar.filter((d) => valda.has(d.id)).length
  return antal > 0 && antal < delar.length ? 'delvis' : antal > 0
}
