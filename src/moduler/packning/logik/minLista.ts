// Den som går med i en tur lägger in sin egen packlista: sakerna fyller i hens val på gruppens rader, och resten läggs
// till hos hen själv. Gruppens rader och de andras val ändras aldrig. Rena funktioner utan databas.
import type { Modell } from '@/moduler/packning/logik/byt'
import type { NyaRader } from '@/moduler/packning/logik/behov'
import { statusnyckel, vantarPaMig } from '@/moduler/packning/logik/packlista'
import { mallvem, type Packmallrad } from '@/moduler/packning/logik/packmallar'
import type { Koppling } from '@/moduler/packning/logik/sakensTurer'
import type { PackradRad, PackstatusRad } from '@/lib/typer'

/** En av mina saker i listan: min egen modell när raden är något alla har var sin av. */
export interface MinSak {
  id: string
  namn: string
  vikt_g: number | null
  produkt_id: string | null
  sakId: string | null
  rad: Packmallrad
}

export interface Listforslag {
  /** Mina saker som passar på gruppens rader där jag inte har valt än. */
  fyller: { rad: PackradRad; sak: MinSak }[]
  /** Mina saker som gruppens lista inte har. */
  laggsTill: MinSak[]
  /** Namnen på det gemensamma i min lista, som inte tas med. */
  gemensamt: string[]
  /** Hur många av mina saker som redan ligger hos mig i turen. */
  finnsRedan: number
}

/** Namnet så som det jämförs: utan luft i kanterna och utan skillnad på stora och små bokstäver. */
export const likaNamn = (namn: string | null) => (namn ?? '').trim().toLocaleLowerCase('sv-SE')

function minaSaker(mallrader: readonly Packmallrad[]): MinSak[] {
  return [...mallrader]
    .sort((a, b) => a.sortering - b.sortering)
    .flatMap((r) => {
      if (mallvem(r) === 'gemensam' || (r.alla && !r.egen_namn)) return []
      const egen = r.alla
      return [{ id: r.id, namn: egen ? r.egen_namn! : r.namn, vikt_g: egen ? r.egen_vikt_g : r.vikt_g, produkt_id: (egen ? r.egen_produkt_id : r.produkt_id) ?? null, sakId: r.sak_id ?? null, rad: r }]
    })
}

/** Vilket plagg det är, efter katalogen eller namnet, så att en regnjacka aldrig hamnar på raden Regnbyxor. */
export function plagg(namn: string, egenskaper?: Record<string, unknown> | null): string | null {
  const t = `${typeof egenskaper?.plagg === 'string' ? egenskaper.plagg : ''} ${namn}`.toLocaleLowerCase('sv-SE')
  if (/byx|zipoff|trouser|pant|shorts|kjol|tights|long johns|kalsong/.test(t)) return 'nedre'
  if (/jack|anorak|poncho|väst|vast|vest|tröj|troja|hoodie|crew|shirt|langarmad|kortarmad|linne|skjorta/.test(t)) return 'ovre'
  return null
}

/** Paren av gruppens rader och mina saker av en sort. Samma namn först, sedan samma plagg, sedan ordningen i listan. */
function para(rader: PackradRad[], saker: MinSak[]): { rad: PackradRad; sak: MinSak }[] {
  const par: { rad: PackradRad; sak: MinSak }[] = []
  const passar = (villkor: (r: PackradRad, s: MinSak) => boolean) => {
    for (const rad of rader) {
      if (par.some((p) => p.rad === rad)) continue
      const sak = saker.find((s) => !par.some((p) => p.sak === s) && villkor(rad, s))
      if (sak) par.push({ rad, sak })
    }
  }
  passar((r, s) => likaNamn(r.namn) === likaNamn(s.namn) || likaNamn(r.namn) === likaNamn(s.rad.namn))
  if (rader[0]?.kategori !== 'klader') {
    passar(() => true)
    return par
  }
  const av = (s: MinSak) => plagg(`${s.rad.namn} ${s.namn}`, s.rad.produkter?.egenskaper)
  passar((r, s) => plagg(r.namn) !== null && plagg(r.namn) === av(s))
  // Säger inget emot det och finns bara en av varje kvar hör de ihop, till exempel Mössa och min enda mössa.
  const radKvar = rader.filter((r) => !par.some((p) => p.rad === r))
  const sakKvar = saker.filter((s) => !par.some((p) => p.sak === s))
  if (radKvar.length === 1 && sakKvar.length === 1 && (plagg(radKvar[0].namn) === null || av(sakKvar[0]) === null)) par.push({ rad: radKvar[0], sak: sakKvar[0] })
  return par
}

/** Vad som händer om jag lägger in min packlista i turen. */
export function forslagFranMinLista(mallrader: readonly Packmallrad[], rader: readonly PackradRad[], status: ReadonlyMap<string, PackstatusRad>, mittId: string): Listforslag {
  const hosMig = new Set(rader.flatMap((r) => (r.alla ? [likaNamn(status.get(statusnyckel(r.id, mittId))?.namn ?? null)] : r.bars_av === mittId ? [likaNamn(r.namn)] : [])))
  hosMig.delete('')
  const alla = minaSaker(mallrader)
  const nya = alla.filter((s) => !hosMig.has(likaNamn(s.namn)))
  const vantar = rader.filter((r) => r.med && vantarPaMig(r, status, mittId)).sort((a, b) => a.sortering - b.sortering)
  const sorter = new Set(vantar.flatMap((r) => (r.underkategori && r.underkategori !== 'ovrigt' ? [r.underkategori] : [])))
  const par = [...sorter].flatMap((u) => para(vantar.filter((r) => r.underkategori === u), nya.filter((s) => s.rad.underkategori === u)))
  // Rader utan sort, som någon har skrivit in själv, passar bara på samma namn.
  for (const rad of vantar) {
    if (par.some((p) => p.rad === rad)) continue
    const sak = nya.find((s) => !par.some((p) => p.sak === s) && (likaNamn(s.namn) === likaNamn(rad.namn) || likaNamn(s.rad.namn) === likaNamn(rad.namn)))
    if (sak) par.push({ rad, sak })
  }
  return {
    fyller: par.sort((a, b) => vantar.indexOf(a.rad) - vantar.indexOf(b.rad)),
    laggsTill: nya.filter((s) => !par.some((p) => p.sak === s)),
    gemensamt: mallrader.filter((r) => mallvem(r) === 'gemensam').map((r) => r.namn),
    finnsRedan: alla.length - nya.length,
  }
}

const minns = (s: MinSak) => (s.rad.kopierad ? { kopierad: s.rad.kopierad } : {})

/** Det som sparas: mina val på gruppens rader, och nya rader som bara jag bär, sist i listan. */
export function minListaAttSpara(
  forslag: Pick<Listforslag, 'fyller' | 'laggsTill'>,
  turId: string,
  mittId: string,
  status: ReadonlyMap<string, PackstatusRad>,
  sist: number,
  nyttId: () => string = () => crypto.randomUUID(),
): { modeller: Modell[]; kopplingar: Koppling[]; nya: NyaRader } {
  const rader = forslag.laggsTill.map((s, i) => ({
    id: nyttId(),
    tur_id: turId,
    namn: s.namn,
    kategori: s.rad.kategori,
    underkategori: s.rad.underkategori,
    produkt_id: s.produkt_id,
    antal: s.rad.antal,
    vikt_g: s.vikt_g,
    typ: s.rad.typ,
    bars_av: mittId,
    alla: false,
    gemensam: false,
    notering: null,
    storlek: s.rad.alla ? null : (s.rad.storlek ?? null),
    sortering: sist + i + 1,
  }))
  return {
    modeller: forslag.fyller.map(({ rad, sak }) => ({
      packrad_id: rad.id,
      deltagare_id: mittId,
      tur_id: turId,
      packad: status.get(statusnyckel(rad.id, mittId))?.packad ?? false,
      namn: sak.namn,
      vikt_g: sak.vikt_g,
      produkt_id: sak.produkt_id,
    })),
    kopplingar: forslag.fyller.flatMap(({ rad, sak }) => (sak.sakId ? [{ packrad_id: rad.id, tur_id: turId, sak_id: sak.sakId, ...minns(sak) }] : [])),
    nya: { rader, modeller: [], kopplingar: forslag.laggsTill.flatMap((s, i) => (s.sakId ? [{ packrad_id: rader[i].id, tur_id: turId, sak_id: s.sakId, ...minns(s) }] : [])) },
  }
}
