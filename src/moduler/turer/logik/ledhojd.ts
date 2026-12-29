// Höjderna längs lederna: formatet i public/osm/hojd (görs av npm run ledhojder), höjdkurvan för en dag och hur många
// meter det går upp och ner. Rena funktioner utan karta och nät.
import type { Punkt } from '@/moduler/turer/logik/karta'

/** Så tätt ligger höjderna i filerna, i km. */
export const HOJDSTEG_KM = 0.1
/** Mindre skillnader än så här räknas inte som upp eller ner, eftersom höjdmodellen har små fel. */
const MINSTA_SKILLNAD_M = 5

/** En fil i public/osm/hojd. hojder är första höjden och sedan skillnaden till nästa, i hela meter. */
export interface Hojdfil {
  led: string
  /** Ledens längd när höjderna räknades fram. Stämmer den inte har kartan ändrats, och då används inte filen. */
  langd: number
  hojder: number[]
}

/** Höjdkurvan för en sträcka: höjden var 100:e meter, från där man börjar. */
export interface Hojdprofil {
  /** Sträckans längd i km. */
  langd: number
  hojder: number[]
  upp: number
  ner: number
  hogst: number
  lagst: number
}

/** Filens namn för en led, utan å, ä, ö och samiska tecken. Skriptet stoppar om två leder får samma. */
export function hojdfil(led: string): string {
  const kort = led
    .toLowerCase()
    .replace(/[øð]/g, 'o')
    .replace(/æ/g, 'ae')
    .replace(/đ/g, 'd')
    .replace(/ŋ/g, 'n')
    .replace(/ŧ/g, 't')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${kort}.json`
}

/** Punkter med samma avstånd längs en linje, där km är hur långt varje punkt i linjen ligger. */
export function punkterVarje(linje: readonly Punkt[], km: readonly number[], steg: number): Punkt[] {
  const ut: Punkt[] = []
  const slut = km[km.length - 1]
  let i = 0
  for (let n = 0; n * steg <= slut + 1e-9; n++) {
    const s = n * steg
    while (i < km.length - 2 && km[i + 1] < s) i++
    const t = km[i + 1] === km[i] ? 0 : Math.min(1, Math.max(0, (s - km[i]) / (km[i + 1] - km[i])))
    const [a, b] = [linje[i], linje[i + 1]]
    ut.push([Math.round((a[0] + (b[0] - a[0]) * t) * 1e5) / 1e5, Math.round((a[1] + (b[1] - a[1]) * t) * 1e5) / 1e5])
  }
  return ut
}

export function packaHojder(hojder: readonly number[]): number[] {
  const hela = hojder.map(Math.round)
  return hela.map((h, i) => (i ? h - hela[i - 1] : h))
}

export function packaUppHojder(packade: readonly number[]): number[] {
  let h = 0
  return packade.map((d) => (h += d))
}

export function arHojdfil(v: unknown): v is Hojdfil {
  const f = v as Hojdfil | null
  return !!f && typeof f === 'object' && typeof f.led === 'string' && typeof f.langd === 'number' && Array.isArray(f.hojder) && f.hojder.every((h) => Number.isFinite(h))
}

/** Hur mycket det går upp och ner. En vändning räknas först när höjden har ändrats minst fem meter. */
export function uppOchNer(hojder: readonly number[]): { upp: number; ner: number } {
  let upp = 0
  let ner = 0
  let fast = hojder[0] ?? 0
  for (const h of hojder) {
    if (h - fast >= MINSTA_SKILLNAD_M) upp += h - fast
    else if (fast - h >= MINSTA_SKILLNAD_M) ner += fast - h
    else continue
    fast = h
  }
  return { upp, ner }
}

/** Höjdkurvan ur höjderna längs en sträcka, i den riktning man går. */
export function profilAv(hojder: number[], langd: number): Hojdprofil {
  return { langd, hojder, ...uppOchNer(hojder), hogst: Math.max(...hojder), lagst: Math.min(...hojder) }
}

/** Höjdkurvan mellan två lägen på leden, i den riktning man går. Lägena är km från början av filens linje. */
export function profilMellan(hojder: readonly number[], fran: number, till: number): Hojdprofil | null {
  const index = (km: number) => Math.min(hojder.length - 1, Math.max(0, Math.round(km / HOJDSTEG_KM)))
  const [a, b] = [index(Math.min(fran, till)), index(Math.max(fran, till))]
  if (b - a < 1) return null
  const bit = hojder.slice(a, b + 1)
  return profilAv(fran <= till ? bit : bit.reverse(), Math.abs(till - fran))
}

/** Hela turens höjdkurva: dagarna efter varandra. upp och ner är summan av dagarna, så att siffrorna går ihop. */
export function helaProfilen(dagar: readonly Hojdprofil[]): Hojdprofil | null {
  if (dagar.length === 0) return null
  return {
    langd: dagar.reduce((s, d) => s + d.langd, 0),
    hojder: dagar.flatMap((d) => d.hojder),
    upp: dagar.reduce((s, d) => s + d.upp, 0),
    ner: dagar.reduce((s, d) => s + d.ner, 0),
    hogst: Math.max(...dagar.map((d) => d.hogst)),
    lagst: Math.min(...dagar.map((d) => d.lagst)),
  }
}

/** Höjdmeter i text, avrundade till närmaste tio: "1 980 m". Siffrorna är ungefärliga. */
export function hojdText(m: number): string {
  return `${(Math.round(m / 10) * 10).toLocaleString('sv-SE')} m`
}
