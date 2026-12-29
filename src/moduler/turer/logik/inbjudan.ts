// Det appen får veta om en inbjudningslänk innan man går med, och vad som ska hända sedan.

export interface Inbjudan {
  turId: string
  turnamn: string
  redanMed: boolean
  /** Personer utan konto i turen. Den som går med kan vara en av dem. */
  personer: { id: string; namn: string }[]
}

const arText = (v: unknown): v is string => typeof v === 'string' && v.length > 0

/** Tolkar svaret från databasfunktionen inbjudan. null om koden är fel eller svaret inte ser ut som väntat. */
export function tolkaInbjudan(svar: unknown): Inbjudan | null {
  if (typeof svar !== 'object' || svar === null) return null
  const { tur_id, namn, redan_med, personer } = svar as Record<string, unknown>
  if (!arText(tur_id)) return null
  const lista = Array.isArray(personer) ? personer : []
  return {
    turId: tur_id,
    turnamn: arText(namn) ? namn : 'turen',
    redanMed: redan_med === true,
    personer: lista.flatMap((p: unknown) => {
      if (typeof p !== 'object' || p === null) return []
      const { id, namn: personnamn } = p as Record<string, unknown>
      return arText(id) && arText(personnamn) ? [{ id, namn: personnamn }] : []
    }),
  }
}

export type Steg = 'oppna' | 'ga-med' | 'fraga'

/**
 * Vad som händer efter att länken har kontrollerats: öppna turen om man redan är med,
 * gå med direkt om det inte finns någon att vara, annars fråga "Är du någon av de här?".
 */
export function nastaSteg(inbjudan: Inbjudan): Steg {
  if (inbjudan.redanMed) return 'oppna'
  return inbjudan.personer.length === 0 ? 'ga-med' : 'fraga'
}

/** Det den som inte är inloggad får se om en inbjudan: inbjudan_forhandsvy i databasen. */
export interface Forhandsvy {
  turnamn: string
  avresa: string | null
  hemkomst: string | null
  dagar: number | null
  /** Turens ägare, som bjuder in. null när ägaren saknas. */
  bjuderIn: string | null
}

const arDatum = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

/** Tolkar svaret från inbjudan_forhandsvy. null om koden är fel eller svaret inte ser ut som väntat. */
export function tolkaForhandsvy(svar: unknown): Forhandsvy | null {
  if (typeof svar !== 'object' || svar === null) return null
  const { namn, avresa, hemkomst, dagar, bjuder_in } = svar as Record<string, unknown>
  if (!arText(namn)) return null
  return {
    turnamn: namn,
    avresa: arDatum(avresa) ? avresa : null,
    hemkomst: arDatum(hemkomst) ? hemkomst : null,
    dagar: typeof dagar === 'number' && Number.isInteger(dagar) && dagar > 0 ? dagar : null,
    bjuderIn: arText(bjuder_in) ? bjuder_in : null,
  }
}

/** Rubriken ovanför turens namn: "Oscar bjuder in dig till", eller "Du är inbjuden till" utan ägare. */
export function inbjudanRubrik(v: Pick<Forhandsvy, 'bjuderIn'>): string {
  return v.bjuderIn ? `${v.bjuderIn} bjuder in dig till` : 'Du är inbjuden till'
}

/**
 * Frågan innan någon lämnar turen eller tas bort. När ägaren tar bort någon med konto byter databasen länken
 * (byt_lank_vid_borttagning), så då står det också.
 */
export function borttagningsfraga(d: { namn: string; user_id: string | null }, mittUserId: string): string {
  if (d.user_id === mittUserId) return 'Vill du lämna turen? Du behöver en ny inbjudan för att komma tillbaka.'
  const fraga = `Ta bort ${d.namn} från turen?`
  return d.user_id === null ? fraga : `${fraga} Inbjudningslänken byts, så att ${d.namn} inte kan gå med igen. Har du skickat länken till fler behöver de den nya.`
}
