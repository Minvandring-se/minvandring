/**
 * Hur appen söker i text: utan hänsyn till stora och små bokstäver, och varje ord i söktexten måste finnas.
 */

/** Orden i en text, med små bokstäver. Allt som inte är bokstäver eller siffror delar upp den: "X-Mid 1" ger x, mid och 1. */
export function ord(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
}

/** Orden i det man har skrivit i ett sökfält, delade vid mellanslag. "x-mid 1" ger x-mid och 1. */
export function sokorden(sok: string): string[] {
  return sok.toLowerCase().split(/\s+/).filter(Boolean)
}

/** Om varje ord i söktexten finns någonstans i texten. En tom söktext passar allt. */
export function allaOrdFinns(text: string, sok: string): boolean {
  const i = text.toLowerCase()
  return sokorden(sok).every((o) => i.includes(o))
}

/**
 * Ord som slutar på något man ofta söker på utan att vara sammansatta med det: sparris är inte ett ris och pålägg
 * inte ett ägg. De hamnar på nivå 4 i stället för 2.
 */
const INTE_SAMMANSATTA = ['sparris', 'polkagris', 'kapris', 'pålägg']

/**
 * Hur väl ett namn passar det man har skrivit, från 0 (bäst) till 4, eller null när det inte passar. Alla sökord måste
 * finnas i namnet, eller så måste det man skrivit finnas i namnet när mellanslagen tas bort på båda håll ("älgfärs"
 * hittar "Älg färs rå", "ren kött" hittar "Renkött").
 * - 0: hela namnet är det man skrivit ("Gurka").
 * - 1: namnets första ord är sökordet ("Gurka rå"), eller namnet börjar med alla sökorden ("Ren kött rå").
 * - 2: första ordet är ett sammansatt ord som slutar på sökordet, med minst två bokstäver före ("Vetemjöl", "Råris").
 * - 3: första ordet börjar på sökordet ("Mjölk" när man skriver mjöl).
 * - 4: sökordet finns någon annanstans i namnet ("Rågmjölsgröt", "Pasta m. ägg").
 * Nivån räknas på det första sökordet.
 */
export function sokniva(namn: string, sok: string): 0 | 1 | 2 | 3 | 4 | null {
  const sokord = ord(sok)
  if (sokord.length === 0) return null
  const namnord = ord(namn)
  const fras = sokord.join(' ')
  const sokIhop = sokord.join('')
  const namnFras = namnord.join(' ')
  const namnIhop = namnord.join('')
  if (!sokord.every((s) => namnFras.includes(s)) && !namnIhop.includes(sokIhop)) return null
  if (namnFras === fras || namnIhop === sokIhop) return 0
  if (sokord.length > 1 && (namnFras.startsWith(`${fras} `) || namnIhop.startsWith(sokIhop))) return 1
  const forsta = namnord[0] ?? ''
  const s = sokord[0]
  if (forsta === s) return 1
  if (forsta.length - s.length >= 2 && forsta.endsWith(s) && !INTE_SAMMANSATTA.some((u) => u !== s && u.endsWith(s) && forsta.endsWith(u))) return 2
  if (forsta.startsWith(s) || namnIhop.startsWith(sokIhop)) return 3
  return 4
}
