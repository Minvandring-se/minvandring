import { describe, expect, it } from 'vitest'
import { FLYTTKARTA } from '../scripts/flytta.mjs'

// Kontrollerar beroendereglerna mellan modulerna i src/moduler/, ramen i src/app/ och det gemensamma:
// 1. En modul får använda det gemensamma (components/ui, components/ikoner, lib, hooks …), sina egna filer och andra
//    modulers ingång (@/moduler/<modul>, alltså index.ts), men aldrig deras inre filer eller ramen.
// 2. Det gemensamma får inte använda någon modul eller ramen, inte heller typer. En typ som både det gemensamma och en
//    modul behöver ligger i lib/typer.ts. Undantag: test som använder en moduls ingång för att kontrollera att nycklarna
//    stämmer överens (till exempel att varje kategori i utrustningen har en bild i lib/kategoribilder).
// 3. Ramen får använda allt det gemensamma, modulernas ingång och deras rutter (@/moduler/<modul>/rutter).
// Stoppar testet en import: exportera det du behöver från modulens index.ts i stället för att peka på filen.

const kallor = import.meta.glob<string>(['./**/*.ts', './**/*.tsx', '!./**/*.d.ts'], { query: '?raw', import: 'default', eager: true })

/** Filer som får bryta mot en regel, med skälet. Listan ska vara tom. */
const UNDANTAG: Record<string, string> = {}

/** Filerna i flyttkartan som inte är flyttade än. De kontrolleras först när de ligger i sin modul. */
const gamlaPlatser = Object.entries(FLYTTKARTA as Record<string, Record<string, string>>)
  .filter(([grupp]) => grupp !== 'grund')
  .flatMap(([, karta]) => Object.keys(karta).map((f) => './' + f.slice(4)))
const inteFlyttad = (fil: string) => gamlaPlatser.some((g) => (g.endsWith('/') ? fil.startsWith(g) : fil.replace(/(\.test)?\.tsx?$/, '') === g))

type Del = { sort: 'modul'; namn: string } | { sort: 'ramen' } | { sort: 'gemensamt' }

function delAv(fil: string): Del {
  const modul = fil.match(/^\.\/moduler\/([^/]+)\//)?.[1]
  if (modul) return { sort: 'modul', namn: modul }
  if (fil.startsWith('./app/') || fil === './main.tsx') return { sort: 'ramen' }
  return { sort: 'gemensamt' }
}

/** Var en import pekar, som en nyckel i filerna (./lib/datum.ts), eller null om den pekar utanför src. */
function losUpp(spec: string, fran: string, filer: Set<string>): string | null {
  const ren = spec.split('?')[0]
  let bas: string
  if (ren.startsWith('@/')) bas = './' + ren.slice(2)
  else if (ren.startsWith('.')) {
    const delar = fran.split('/').slice(0, -1)
    for (const d of ren.split('/')) {
      if (d === '..') delar.pop()
      else if (d !== '.') delar.push(d)
    }
    bas = delar.join('/')
    if (!bas.startsWith('.')) bas = './' + bas
  } else return null
  for (const andelse of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) if (filer.has(bas + andelse)) return bas + andelse
  return bas
}

type Import = { spec: string; typ: boolean; rad: number }

/** Importerna i koden: from '…' och import('…'). */
function importer(kod: string): Import[] {
  const ut: Import[] = []
  for (const m of kod.matchAll(/^(import|export)(\s+type)?[^'";]*?\bfrom\s*['"]([^'"\n]+)['"]/gm)) {
    ut.push({ spec: m[3], typ: Boolean(m[2]), rad: kod.slice(0, m.index).split('\n').length })
  }
  // import('…').Van är en typ, import('…').then(…) och await import('…') laddar kod.
  for (const m of kod.matchAll(/\bimport\(\s*['"]([^'"\n]+)['"]\s*\)(\.[A-Za-z_$][\w$]*\b(?!\s*\())?/g)) {
    ut.push({ spec: m[1], typ: Boolean(m[2]), rad: kod.slice(0, m.index).split('\n').length })
  }
  return ut
}

const ingang = (mal: string) => /^\.\/moduler\/[^/]+\/index\.ts$/.test(mal)
const rutter = (mal: string) => /^\.\/moduler\/[^/]+\/rutter\.tsx$/.test(mal)

/** Felen i en fil, som "rad 3: @/moduler/mat/logik/kost: …". */
function kontrollera(fil: string, kod: string, filer: Set<string>): string[] {
  const fran = delAv(fil)
  const fel: string[] = []
  for (const { spec, rad } of importer(kod)) {
    const mal = losUpp(spec, fil, filer)
    if (!mal) continue
    const till = delAv(mal)
    const ut = (text: string) => fel.push(`${fil.slice(2)} rad ${rad}: ${spec}: ${text}`)
    if (fran.sort === 'modul') {
      if (spec.startsWith('.') && !(till.sort === 'modul' && till.namn === fran.namn)) ut('en relativ import går ut ur modulen. Använd @/…')
      else if (till.sort === 'ramen') ut('en modul får inte använda ramen i src/app/.')
      else if (till.sort === 'modul' && till.namn !== fran.namn && !ingang(mal)) ut(`en annan moduls inre fil. Exportera det från src/moduler/${till.namn}/index.ts och importera @/moduler/${till.namn}.`)
    } else if (fran.sort === 'gemensamt') {
      if (till.sort === 'ramen') ut('det gemensamma får inte använda ramen i src/app/.')
      else if (till.sort === 'modul' && !(fil.includes('.test.') && ingang(mal))) ut('det gemensamma får inte använda en modul. Flytta filen till modulen, eller det den behöver till det gemensamma.')
    } else if (till.sort === 'modul' && !ingang(mal) && !rutter(mal)) {
      ut(`ramen får bara använda modulens ingång och rutter. Exportera det från src/moduler/${till.namn}/index.ts.`)
    }
  }
  return fel
}

/** Modulerna som beror på varandra åt båda håll, eller i en längre ring. */
function cykler(grannar: Map<string, Set<string>>): string[][] {
  const ut: string[][] = []
  const index = new Map<string, number>()
  const lag = new Map<string, number>()
  const stack: string[] = []
  let n = 0
  const besok = (v: string) => {
    index.set(v, n)
    lag.set(v, n++)
    stack.push(v)
    for (const w of grannar.get(v) ?? []) {
      if (!index.has(w)) {
        besok(w)
        lag.set(v, Math.min(lag.get(v)!, lag.get(w)!))
      } else if (stack.includes(w)) lag.set(v, Math.min(lag.get(v)!, index.get(w)!))
    }
    if (lag.get(v) === index.get(v)) {
      const grupp: string[] = []
      let w: string
      do {
        w = stack.pop()!
        grupp.push(w)
      } while (w !== v)
      if (grupp.length > 1) ut.push(grupp.sort())
    }
  }
  for (const v of grannar.keys()) if (!index.has(v)) besok(v)
  return ut
}

describe('kontrollen själv', () => {
  const filer = new Set(['./moduler/mat/index.ts', './moduler/mat/logik/kost.ts', './moduler/turer/sidor/TurRam.tsx', './lib/datum.ts', './app/App.tsx', './moduler/mat/rutter.tsx'])

  it('fångar en import av en annan moduls inre fil, en relativ import ut ur modulen och en import av ramen', () => {
    expect(kontrollera('./moduler/turer/sidor/TurRam.tsx', "import { kost } from '@/moduler/mat/logik/kost'", filer)).toHaveLength(1)
    expect(kontrollera('./moduler/turer/sidor/TurRam.tsx', "import { datum } from '../../../lib/datum'", filer)).toHaveLength(1)
    expect(kontrollera('./moduler/turer/sidor/TurRam.tsx', "import { App } from '@/app/App'", filer)).toHaveLength(1)
    expect(kontrollera('./moduler/turer/sidor/TurRam.tsx', "import { kost } from '@/moduler/mat'\nimport { datum } from '@/lib/datum'", filer)).toEqual([])
  })

  it('fångar det gemensamma som använder en modul, även bara typer, men inte ett test som jämför nycklar, och låter ramen använda rutterna', () => {
    expect(kontrollera('./lib/datum.ts', "import { kost } from '@/moduler/mat'", filer)).toHaveLength(1)
    expect(kontrollera('./lib/datum.ts', "import type { Kost } from '@/moduler/mat'", filer)).toHaveLength(1)
    expect(kontrollera('./lib/datum.test.ts', "import { KOST } from '@/moduler/mat'", filer)).toEqual([])
    expect(kontrollera('./lib/datum.test.ts', "import { KOST } from '@/moduler/mat/logik/kost'", filer)).toHaveLength(1)
    expect(kontrollera('./lib/datum.ts', "import type { Kost } from '@/moduler/mat/logik/kost'", filer)).toHaveLength(1)
    expect(kontrollera('./app/App.tsx', "import { rutter } from '@/moduler/mat/rutter'\nconst S = lazy(() => import('@/moduler/mat/logik/kost'))", filer)).toHaveLength(1)
  })
})

describe('moduler: beroendereglerna följs', () => {
  const filer = new Set(Object.keys(kallor))

  it('hittar källfilerna', () => {
    expect(filer.size).toBeGreaterThan(300)
  })

  it('importerar bara andra modulers ingång, och det gemensamma använder inga moduler', () => {
    const fel = Object.entries(kallor).flatMap(([fil, kod]) => (UNDANTAG[fil] || inteFlyttad(fil) ? [] : kontrollera(fil, kod, filer)))
    expect(fel, fel.join('\n')).toEqual([])
  })

  it('har inga filer kvar på de gamla platserna i flyttkartan, och inga undantag', () => {
    const kvar = Object.keys(kallor).filter(inteFlyttad)
    expect(kvar, `Flytta dem till rätt modul:\n${kvar.join('\n')}`).toEqual([])
    expect(UNDANTAG).toEqual({})
  })

  it('låter packning läsa från mat, men inte tvärtom', () => {
    const fel = Object.entries(kallor).filter(([fil, kod]) => fil.startsWith('./moduler/mat/') && importer(kod).some((i) => i.spec.startsWith('@/moduler/packning')))
    expect(fel.map(([fil]) => fil)).toEqual([])
  })

  it('skriver ut modulerna som beror på varandra (stoppar inte)', () => {
    const grannar = new Map<string, Set<string>>()
    for (const [fil, kod] of Object.entries(kallor)) {
      const fran = delAv(fil)
      if (fran.sort !== 'modul' || fil.includes('.test.')) continue
      for (const { spec, typ } of importer(kod)) {
        const mal = losUpp(spec, fil, filer)
        const till = mal && delAv(mal)
        if (typ || !till || till.sort !== 'modul' || till.namn === fran.namn) continue
        if (!grannar.has(fran.namn)) grannar.set(fran.namn, new Set())
        grannar.get(fran.namn)!.add(till.namn)
      }
    }
    const ringar = cykler(grannar)
    if (ringar.length) console.log('Moduler som beror på varandra:\n' + ringar.map((r) => '  ' + r.join(' ↔ ')).join('\n'))
    expect(Array.isArray(ringar)).toBe(true)
  })
})
