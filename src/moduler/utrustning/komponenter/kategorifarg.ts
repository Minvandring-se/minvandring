import type { KategoriNyckel } from '@/moduler/utrustning/logik/forrad'

/** En kall nyans bredvid appens mörkblå: ytan i kategorins huvud och en svagare ton för underrubrikerna. Färgerna står i src/index.css. */
const FARG = {
  fjallsjo: { yta: 'bg-kat-fjallsjo', ton: 'bg-kat-fjallsjo/45' },
  skiffer: { yta: 'bg-kat-skiffer', ton: 'bg-kat-skiffer/45' },
  fjallback: { yta: 'bg-kat-fjallback', ton: 'bg-kat-fjallback/45' },
  ljung: { yta: 'bg-kat-ljung', ton: 'bg-kat-ljung/45' },
  sten: { yta: 'bg-kat-sten', ton: 'bg-kat-sten/45' },
} as const

/** Närliggande kategorier delar färg, så att listan inte blir en regnbåge. Grannar i listan har aldrig samma. */
const KATEGORIFARG: Record<KategoriNyckel, keyof typeof FARG> = {
  packning: 'fjallsjo',
  talt: 'skiffer',
  sova: 'ljung',
  kok: 'fjallback',
  vatten: 'fjallsjo',
  klader: 'skiffer',
  skor: 'fjallback',
  prylar: 'ljung',
  sakerhet: 'fjallsjo',
  verktyg: 'skiffer',
  medicin: 'ljung',
  vinter: 'fjallsjo',
  hygien: 'fjallback',
  ovrigt: 'sten',
}

/** Kategorins färg. En kategori som appen inte känner till är grå. */
export function kategorifarg(kategori: string): { yta: string; ton: string } {
  return FARG[KATEGORIFARG[kategori as KategoriNyckel] ?? 'sten']
}
