// Mejl om notiser: valen under Inställningar. Mejlen själva byggs i supabase/functions/skicka-mejl/mejl.ts.

/** Valen som går att ändra, i samma ordning som under Inställningar. Kolumnerna finns i notisinstallningar. */
export const MEJLVAL = [
  { nyckel: 'mejl_tillagd_i_tur', etikett: 'Någon lägger till mig i en tur' },
  { nyckel: 'mejl_vanforfragan', etikett: 'Någon skickar en vänförfrågan' },
  { nyckel: 'mejl_paminnelser', etikett: 'Mina egna påminnelser' },
  { nyckel: 'mejl_auto_paminnelser', etikett: 'En vecka och en dag före avresan' },
] as const

/** Valen för den som inte har ändrat något (ingen rad i notisinstallningar), samma som databasens standardvärden. */
export const MEJL_STANDARD: Mejlinstallningar = {
  mejl_tillagd_i_tur: true,
  mejl_vanforfragan: true,
  mejl_paminnelser: true,
  mejl_auto_paminnelser: true,
  avregistrerad: null,
}

export type Mejlval = (typeof MEJLVAL)[number]['nyckel']

export type Mejlinstallningar = Record<Mejlval, boolean> & {
  /** När man avregistrerade sig via länken i ett mejl. Då går inga mejl alls. */
  avregistrerad: string | null
}
