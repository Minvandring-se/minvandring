import { Kategoriikon } from '@/components/forrad/Kategoriikon'
import { Ikon } from '@/components/ikoner/Ikon'
import type { KategoriNyckel } from '@/lib/forrad'
import type { Jamforsort } from '@/lib/jamfor'

/** En liten ikon för sorten: kategorins ikon för en produkt, påsen för en påse. Dekor, eftersom namnet står bredvid. */
export function Sortikon({ sort, storlek = 24 }: { sort: Jamforsort; storlek?: number }) {
  if (sort.typ === 'pase') return <Ikon namn="matpase" storlek={storlek} className="text-muted-foreground" />
  return <Kategoriikon kategori={sort.kategori as KategoriNyckel} storlek={storlek} className="text-muted-foreground" />
}
