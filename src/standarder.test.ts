import { describe, expect, it } from 'vitest'

// Kontrollerar att ny kod använder de gemensamma komponenterna i src/components/ui/ i stället för egna varianter.
// Reglerna står i docs/design/riktning.md under "Bygger du X, använd Y". Stoppar testet något du vill göra: använd
// den gemensamma komponenten, eller lägg filen i UNDANTAG med en motivering om den verkligen måste vara egen.

const kallor = import.meta.glob<string>(['./**/*.tsx', '!./**/*.test.tsx', '!./components/ui/**'], { query: '?raw', import: 'default', eager: true })

/** Filer som får göra något på egen hand, med skälet. */
const UNDANTAG: Record<string, { regel: Regel; varfor: string }[]> = {
  './components/app/Bottenmeny.tsx': [{ regel: 'dialog', varfor: 'Menyn Mer ska låta bottenmenyn synas under arket, vilket Panel inte gör.' }],
  './moduler/start/sidor/Start.tsx': [{ regel: 'farg', varfor: 'Skuggor och toningar bakom vit text på foton, uppmätta för kontrast.' }],
  './moduler/start/komponenter/Bildspel.tsx': [{ regel: 'farg', varfor: 'Svart botten och skugga bakom foton.' }],
  './components/app/Menykurvor.tsx': [{ regel: 'farg', varfor: 'Vitt i en mask betyder synligt, inte en färg.' }],
  './moduler/start/komponenter/stig/Stigavsnitt.tsx': [{ regel: 'farg', varfor: 'Vitt i en mask betyder synligt, inte en färg.' }],
  './components/app/AppSkal.tsx': [{ regel: 'ikonknapp', varfor: 'Profilbilden i mobilens huvud är en länk med en bild, med en ring vid hovring.' }],
  './moduler/utrustning/komponenter/Granskad.tsx': [{ regel: 'hovring', varfor: 'Hovringen syns på brickan inuti knappen (group-hover), eftersom tryckytan är större än brickan.' }],
}

type Regel = 'sokfalt' | 'dialog' | 'overlagg' | 'farg' | 'ikonknapp' | 'hovring' | 'datum'

const REGLER: { regel: Regel; beskrivning: string; hitta: (kod: string) => string[] }[] = [
  {
    regel: 'sokfalt',
    beskrivning: 'Egna sökfält: använd SokFalt.',
    hitta: (kod) => traffar(kod, /type=["']search["']/g),
  },
  {
    regel: 'datum',
    beskrivning: 'Egna datumfält: använd Datumfalt, som alltid har min och max så att året tar fyra siffror.',
    hitta: (kod) => traffar(kod, /type=\{?["'](?:date|datetime-local|month)["']/g),
  },
  {
    regel: 'dialog',
    beskrivning: 'Egna dialoger: använd Panel, DetaljVy eller Dialog.',
    hitta: (kod) => traffar(kod, /<dialog\b|\.showModal\(/g),
  },
  {
    regel: 'overlagg',
    beskrivning: 'Egna överlägg som täcker skärmen: använd Panel, DetaljVy eller Dialog.',
    hitta: (kod) => traffar(kod, /\bfixed inset-0\b/g),
  },
  {
    regel: 'farg',
    beskrivning: 'Hårdkodade färger: använd färgvariablerna i src/index.css (bg-primary, text-muted-foreground …).',
    hitta: (kod) =>
      traffar(
        kod,
        /\b(?:bg|text|border|from|via|to|ring|fill|stroke|outline|decoration|divide|shadow)-(?:white|black|gray|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d{2,3})?\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])|\brgba?\(/g,
      ),
  },
  {
    regel: 'ikonknapp',
    beskrivning: 'Egna runda ikonknappar: använd IkonKnapp eller ikonKnappStil.',
    hitta: (kod) => traffar(kod, /size-11 (?:shrink-0 )?items-center justify-center rounded-full/g),
  },
  {
    regel: 'hovring',
    beskrivning: 'Knappar utan hovring: använd Button, knappStil, IkonKnapp, textlankStil eller textknappStil, eller ge knappen hover:.',
    hitta: knapparUtanHovring,
  },
]

/** Raderna där mönstret finns, som "rad 12: …". */
function traffar(kod: string, monster: RegExp): string[] {
  return [...kod.matchAll(monster)].map((m) => `rad ${kod.slice(0, m.index).split('\n').length}: ${m[0]}`)
}

/** Det som står inom klammerparenteserna som börjar vid start, med hänsyn till citattecken. */
function inomKlammer(kod: string, start: number): string {
  let djup = 0
  let citat: string | null = null
  for (let i = start; i < kod.length; i++) {
    const c = kod[i]
    if (citat) {
      if (c === citat && kod[i - 1] !== '\\') citat = null
      continue
    }
    if (c === '"' || c === "'" || c === '`') citat = c
    else if (c === '{') djup++
    else if (c === '}' && --djup === 0) return kod.slice(start, i + 1)
  }
  return kod.slice(start)
}

/** Öppningstaggarna för <button i koden. */
function knapptaggar(kod: string): { tagg: string; index: number }[] {
  const ut: { tagg: string; index: number }[] = []
  for (const m of kod.matchAll(/<button(?=[\s>])/g)) {
    let i = m.index + m[0].length
    for (; i < kod.length && kod[i] !== '>'; i++) {
      if (kod[i] === '{') i += inomKlammer(kod, i).length - 1
      else if (kod[i] === '"') i = kod.indexOf('"', i + 1)
    }
    ut.push({ tagg: kod.slice(m.index, i + 1), index: m.index })
  }
  return ut
}

const HOVRING = /hover:|group-hover|knappStil|ikonKnappStil|textlankStil|textknappStil/

/**
 * Knappar vars klasser saknar hovring. Klasserna kan stå direkt eller i en variabel eller funktion i samma fil, till
 * exempel cn(radKlass, …) eller valknapp(vald), som då slås upp.
 */
function knapparUtanHovring(kod: string): string[] {
  const fel: string[] = []
  for (const { tagg, index } of knapptaggar(kod)) {
    const start = tagg.search(/className=/)
    if (start < 0) continue
    const varde = tagg[start + 10] === '{' ? inomKlammer(tagg, start + 10) : (tagg.slice(start + 10).match(/^"[^"]*"/)?.[0] ?? '')
    let klasser = varde
    for (const namn of new Set(varde.match(/\b[a-zA-Z_]\w*\b/g) ?? [])) {
      const def = kod.match(new RegExp(`(?:const|function) ${namn}\\b[\\s\\S]*?\\n(?=\\n|\\S)`))
      if (def) klasser += def[0]
    }
    if (!HOVRING.test(klasser)) fel.push(`rad ${kod.slice(0, index).split('\n').length}: <button className=${varde.replace(/\s+/g, ' ').slice(0, 80)}`)
  }
  return fel
}

describe('kontrollerna själva', () => {
  const regel = (r: Regel) => REGLER.find((x) => x.regel === r)!.hitta

  it('fångar en knapp utan hovring, men inte en med hovring i en variabel eller knappStil', () => {
    expect(regel('hovring')('<button className="flex min-h-11">Spara</button>')).toHaveLength(1)
    expect(regel('hovring')('const k = cn("px-4 hover:bg-muted")\n\nconst a = <button className={cn(k, "py-2")} onClick={() => x > 1}>A</button>')).toEqual([])
    expect(regel('hovring')("<button className={knappStil({ variant: 'outline' })}>A</button>")).toEqual([])
  })

  it('fångar hårdkodade färger, egna sökfält, dialoger och ikonknappar', () => {
    expect(regel('farg')('<p className="text-gray-500 bg-white" style={{ color: "#1f3d2e" }} />')).toHaveLength(3)
    expect(regel('farg')('<a href="#inkopslista" className="bg-primary text-muted-foreground" />')).toEqual([])
    expect(regel('sokfalt')('<input type="search" />')).toHaveLength(1)
    expect(regel('datum')('<Input type="date" value={d} />')).toHaveLength(1)
    expect(regel('datum')('<Datumfalt value={d} />')).toEqual([])
    expect(regel('dialog')('<dialog open />')).toHaveLength(1)
    expect(regel('overlagg')('<div className="fixed inset-0 bg-sloja" />')).toHaveLength(1)
    expect(regel('ikonknapp')('<button className="flex size-11 items-center justify-center rounded-full" />')).toHaveLength(1)
  })
})

describe('standarder: de gemensamma komponenterna används', () => {
  it('hittar källfilerna', () => {
    expect(Object.keys(kallor).length).toBeGreaterThan(100)
  })

  for (const { regel, beskrivning, hitta } of REGLER) {
    it(beskrivning, () => {
      const fel = Object.entries(kallor).flatMap(([fil, kod]) => {
        if (UNDANTAG[fil]?.some((u) => u.regel === regel)) return []
        return hitta(kod).map((t) => `${fil.slice(2)} ${t}`)
      })
      expect(fel, `${beskrivning}\n${fel.join('\n')}`).toEqual([])
    })
  }
})
