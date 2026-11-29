/**
 * Butikernas namn, för att visa "ICA" i stället för adressen handlaprivatkund.ica.se. En domän gäller också alla
 * underdomäner. En okänd butik har inget namn, och då visas bara priset.
 */
export const BUTIKER: Readonly<Record<string, string>> = {
  'ica.se': 'ICA',
  'coop.se': 'Coop',
  'hemkop.se': 'Hemköp',
  'willys.se': 'Willys',
  'mathem.se': 'Mathem',
  'axfood.se': 'Axfood',
  'citygross.se': 'City Gross',
  'lidl.se': 'Lidl',
}

/** Butikens namn för en adress eller ett värdnamn, eller null när butiken är okänd eller adressen inte går att läsa. */
export function butiksnamn(adress: string | null | undefined): string | null {
  if (!adress) return null
  let varden: string
  try {
    varden = adress.includes('://') ? new URL(adress).hostname : adress
  } catch {
    return null
  }
  varden = varden.toLowerCase().replace(/\.$/, '')
  const traff = Object.keys(BUTIKER).find((d) => varden === d || varden.endsWith(`.${d}`))
  return traff ? BUTIKER[traff] : null
}
