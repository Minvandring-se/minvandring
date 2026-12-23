import type { KategoriNyckel } from '@/moduler/utrustning/logik/forrad'

/** En nyans ur fjällnaturen: ytan i kategorins huvud, en mycket svagare ton för underrubrikerna och cirkeln bakom ikonen. Färgerna står i src/index.css. */
const FARG = {
  barrskog: { yta: 'bg-kat-barrskog', ton: 'bg-kat-barrskog/40 mork:bg-kat-barrskog/45', marke: 'bg-katmarke-barrskog' },
  fjallhed: { yta: 'bg-kat-fjallhed', ton: 'bg-kat-fjallhed/40 mork:bg-kat-fjallhed/45', marke: 'bg-katmarke-fjallhed' },
  fjallsjo: { yta: 'bg-kat-fjallsjo', ton: 'bg-kat-fjallsjo/40 mork:bg-kat-fjallsjo/45', marke: 'bg-katmarke-fjallsjo' },
  hjortron: { yta: 'bg-kat-hjortron', ton: 'bg-kat-hjortron/40 mork:bg-kat-hjortron/45', marke: 'bg-katmarke-hjortron' },
  fjallback: { yta: 'bg-kat-fjallback', ton: 'bg-kat-fjallback/40 mork:bg-kat-fjallback/45', marke: 'bg-katmarke-fjallback' },
  lav: { yta: 'bg-kat-lav', ton: 'bg-kat-lav/40 mork:bg-kat-lav/45', marke: 'bg-katmarke-lav' },
  sandsten: { yta: 'bg-kat-sandsten', ton: 'bg-kat-sandsten/40 mork:bg-kat-sandsten/45', marke: 'bg-katmarke-sandsten' },
  skiffer: { yta: 'bg-kat-skiffer', ton: 'bg-kat-skiffer/40 mork:bg-kat-skiffer/45', marke: 'bg-katmarke-skiffer' },
  sten: { yta: 'bg-kat-sten', ton: 'bg-kat-sten/40 mork:bg-kat-sten/45', marke: 'bg-katmarke-sten' },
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
export function kategorifarg(kategori: string): { yta: string; ton: string; marke: string } {
  return FARG[KATEGORIFARG[kategori as KategoriNyckel] ?? 'sten']
}
