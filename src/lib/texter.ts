// Texter som ska vara likadana överallt i appen. Reglerna står i docs/design/riktning.md under Ord.

/** Felet när något inte gick att hämta: "Det gick inte att hämta dina turer. Kontrollera uppkopplingen och försök igen." */
export function laddfelText(vad: string): string {
  return `Det gick inte att hämta ${vad}. Kontrollera uppkopplingen och försök igen.`
}

/** "Lisa", "Lisa och Erik", "Lisa, Erik och Anna". */
export function uppraknade(namn: readonly string[]): string {
  if (namn.length <= 1) return namn.join('')
  return `${namn.slice(0, -1).join(', ')} och ${namn.at(-1)}`
}

/** Initialer för en rund namnbricka: "Oscar Medelin" → "OM", "anna" → "A". */
export function initialer(namn: string): string {
  const ord = namn.trim().split(/\s+/).filter(Boolean)
  if (ord.length === 0) return '?'
  // Hela tecken, inte halva: en emoji eller ett annat tecken utanför grundplanet är två enheter i strängen.
  const forsta = [...ord[0]][0]
  const sista = ord.length > 1 ? [...ord[ord.length - 1]][0] : ''
  return (forsta + sista).toUpperCase()
}

/**
 * Håller ihop tal och enhet när texten radbryts: "2 × 450 g + 230 g" bryts aldrig så att "g" eller "× 450" hamnar
 * ensamt på en rad. Mellanslagen före enheterna (g, kg, kr, km och matens ml, dl, l, st, msk,
 * tsk, krm och påsar) och runt × blir hårda.
 */
export function hallIhop(text: string): string {
  return text.replace(/(\d) (g|kg|kr|km|ml|dl|cl|l|st|msk|tsk|krm|påse|påsar)(?![\p{L}\p{N}])/gu, '$1\u00a0$2').replace(/(\d) × (\d)/g, '$1\u00a0×\u00a0$2')
}

