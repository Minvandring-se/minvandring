import type { KategoriNyckel } from '@/moduler/utrustning/logik/forrad'

/** En nyans ur fjällnaturen: ytan i kategorins huvud och cirkeln bakom ikonen. Färgerna står i src/index.css. */
const FARG = {
  barrskog: { yta: 'bg-kat-barrskog', marke: 'bg-katmarke-barrskog' },
  fjallhed: { yta: 'bg-kat-fjallhed', marke: 'bg-katmarke-fjallhed' },
  fjallsjo: { yta: 'bg-kat-fjallsjo', marke: 'bg-katmarke-fjallsjo' },
  hjortron: { yta: 'bg-kat-hjortron', marke: 'bg-katmarke-hjortron' },
  fjallback: { yta: 'bg-kat-fjallback', marke: 'bg-katmarke-fjallback' },
  lav: { yta: 'bg-kat-lav', marke: 'bg-katmarke-lav' },
  sandsten: { yta: 'bg-kat-sandsten', marke: 'bg-katmarke-sandsten' },
  skiffer: { yta: 'bg-kat-skiffer', marke: 'bg-katmarke-skiffer' },
  sten: { yta: 'bg-kat-sten', marke: 'bg-katmarke-sten' },
} as const

/** Närliggande kategorier delar färg, så att listan inte blir en regnbåge. Grannar i listan har aldrig samma. */
const KATEGORIFARG: Record<KategoriNyckel, keyof typeof FARG> = {
  packning: 'barrskog',
  talt: 'fjallhed',
  sova: 'fjallsjo',
  kok: 'hjortron',
  vatten: 'fjallback',
  klader: 'lav',
  skor: 'sandsten',
  prylar: 'skiffer',
  sakerhet: 'fjallhed',
  verktyg: 'skiffer',
  medicin: 'sandsten',
  vinter: 'fjallsjo',
  hygien: 'fjallback',
  ovrigt: 'sten',
}

/** Kategorins färg. En kategori som appen inte känner till är stengrå. */
export function kategorifarg(kategori: string): { yta: string; marke: string } {
  return FARG[KATEGORIFARG[kategori as KategoriNyckel] ?? 'sten']
}
