// Vanliga ingredienser: enkla namn (Ägg, Mjölk, Vetemjöl) med ett livsmedel för näringen, en förvald enhet och vikten
// per st och dl, så att energin räknas utan att man skriver vikten. Listan står i data/vanliga-ingredienser.csv och
// beskrivs i docs/katalog/vanliga-ingredienser.md. Rena funktioner utan databas.

import { arEnhet, type Enhet } from './handla'
import { sokniva } from '@/lib/sok'

export interface VanligIngrediens {
  namn: string
  /** Numret i Livsmedelsverkets livsmedelsdatabas, som ger näring och allergener. */
  livsmedel: number
  /** Den förvalda enheten. */
  enhet: Enhet
  gPerSt: number | null
  gPerDl: number | null
  /** Passar den som inte tål laktos, fast livsmedlet innehåller mjölk (laktosfri mjölk). */
  laktosfri: boolean
  kalla: string
  kallaRef: string
  /** Vikten kommer från en uppmätt eller fastställd källa. */
  saker: boolean
  anteckning: string
}

export const KOLUMNER = ['namn', 'livsmedel', 'enhet', 'g_per_st', 'g_per_dl', 'laktosfri', 'kalla', 'kalla_ref', 'saker', 'anteckning'] as const

/** Hur stor del av en deciliter en sked är. */
const DEL_AV_DL: Partial<Record<Enhet, number>> = { dl: 1, ml: 0.01, msk: 0.15, tsk: 0.05, krm: 0.01 }

const tal = (text: string): number | null => (text.trim() === '' ? null : Number(text.replace(',', '.')))

/**
 * Raderna i CSV:n, med semikolon mellan kolumnerna. Kastar ett fel med radnumret när en rad inte går att läsa, så att
 * testet och bygget stoppar en trasig lista.
 */
export function tolkaVanligaIngredienser(text: string): VanligIngrediens[] {
  const rader = text.replace(/^﻿/, '').split(/\r?\n/).filter((r) => r.trim() !== '')
  const huvud = rader[0]?.split(';') ?? []
  if (huvud.join(';') !== KOLUMNER.join(';')) throw new Error(`Kolumnerna ska vara ${KOLUMNER.join(';')}`)
  return rader.slice(1).map((rad, i) => {
    const f = rad.split(';')
    const fel = (vad: string) => new Error(`Rad ${i + 2} (${f[0]}): ${vad}`)
    if (f.length !== KOLUMNER.length) throw fel(`ska ha ${KOLUMNER.length} kolumner`)
    const [namn, livsmedel, enhet, gPerSt, gPerDl, laktosfri, kalla, kallaRef, saker, anteckning] = f
    if (!arEnhet(enhet)) throw fel(`okänd enhet ${enhet}`)
    const nummer = Number(livsmedel)
    if (!Number.isInteger(nummer) || nummer <= 0) throw fel('livsmedel ska vara ett nummer')
    const st = tal(gPerSt)
    const dl = tal(gPerDl)
    if ((st !== null && !Number.isFinite(st)) || (dl !== null && !Number.isFinite(dl))) throw fel('vikten ska vara ett tal')
    return { namn: namn.trim(), livsmedel: nummer, enhet, gPerSt: st, gPerDl: dl, laktosfri: laktosfri === 'ja', kalla, kallaRef, saker: saker === 'ja', anteckning }
  })
}

/** Vikten i gram för en av enheten, eller null när listan inte har den (och för g och kg, där mängden är vikten). */
export function gramPerEnhet(v: Pick<VanligIngrediens, 'gPerSt' | 'gPerDl'>, enhet: string): number | null {
  if (enhet === 'st') return v.gPerSt
  const del = arEnhet(enhet) ? DEL_AV_DL[enhet] : undefined
  return del !== undefined && v.gPerDl !== null ? v.gPerDl * del : null
}

/**
 * Vikten i hela gram för en mängd i enheten, som text för fältet "Väger, i gram". Tom när mängden eller vikten per
 * enhet saknas.
 */
export function viktFor(v: Pick<VanligIngrediens, 'gPerSt' | 'gPerDl'>, mangd: string, enhet: string): string {
  const per = gramPerEnhet(v, enhet)
  const m = tal(mangd)
  if (per === null || m === null || !Number.isFinite(m) || m <= 0) return ''
  return String(Math.max(1, Math.round(m * per)))
}

/** De vanliga ingredienserna som passar det man har skrivit, med nivån enligt sokniva. */
export function vanligaTraffar<T extends Pick<VanligIngrediens, 'namn'>>(lista: readonly T[], sok: string): { sak: T; niva: number }[] {
  return lista.flatMap((v) => {
    const niva = sokniva(v.namn, sok)
    return niva === null ? [] : [{ sak: v, niva }]
  })
}

/** Den vanliga ingrediensen som heter exakt så, utan hänsyn till stora och små bokstäver. */
export function vanligMedNamn<T extends Pick<VanligIngrediens, 'namn'>>(lista: readonly T[], namn: string): T | undefined {
  const n = namn.trim().toLowerCase()
  return lista.find((v) => v.namn.toLowerCase() === n)
}
