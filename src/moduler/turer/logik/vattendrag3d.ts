// Älvarna, jokkarna och bäckarna i Visa i 3D, ur public/3d/vatten. Rena funktioner.
import { avstandKm, type Punkt } from '@/moduler/turer/logik/karta'

export interface Vattendrag {
  /** 3 för älvar och stora jokkar, 2 för de större bäckarna och 1 för resten. */
  storlek: 1 | 2 | 3
  namn: string
  linje: Punkt[]
}

/** Tolkar en fil: varje rad är [storlek, namn, longitud, latitud, steg, steg ...] i tiotusendels grader. */
export function tolkaVattendrag(fil: unknown): Vattendrag[] {
  const rader = (fil as { vatten?: unknown } | null)?.vatten
  if (!Array.isArray(rader)) throw new Error('Vattendragen har fel form')
  return rader.map((rad: unknown) => {
    if (!Array.isArray(rad)) throw new Error('Vattendragen har fel form')
    const [storlek, namn, ...tal] = rad as [unknown, unknown, ...unknown[]]
    if (![1, 2, 3].includes(storlek as number) || typeof namn !== 'string' || tal.length < 4 || tal.length % 2 || !tal.every(Number.isInteger)) throw new Error('Vattendragen har fel form')
    const linje: Punkt[] = []
    let [x, y] = [0, 0]
    for (let i = 0; i < tal.length; i += 2) {
      x += tal[i] as number
      y += tal[i + 1] as number
      linje.push([x / 1e4, y / 1e4])
    }
    return { storlek: storlek as Vattendrag['storlek'], namn, linje }
  })
}

/** Så långt är det mellan två skyltar med samma namn, i km. */
const MELLAN_KM = 6

/** Var namnen ska stå: mitt på en bit av vattendraget, och igen längre bort på långa älvar. De stora först. */
export function vattennamn(drag: readonly Vattendrag[]): { namn: string; punkt: Punkt; storlek: number }[] {
  const ut = new Map<string, { namn: string; punkt: Punkt; storlek: number }[]>()
  const langst = drag.filter((d) => d.namn && d.linje.length > 2).sort((a, b) => b.storlek - a.storlek || b.linje.length - a.linje.length)
  for (const { namn, storlek, linje } of langst) {
    const har = ut.get(namn) ?? []
    ut.set(namn, har)
    for (const andel of [0.5, 0.2, 0.8]) {
      const punkt = linje[Math.floor((linje.length - 1) * andel)]
      if (!har.some((h) => avstandKm(h.punkt, punkt) < MELLAN_KM)) har.push({ namn, punkt, storlek })
    }
  }
  return [...ut.values()].flat()
}
