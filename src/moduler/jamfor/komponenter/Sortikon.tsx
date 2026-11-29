import { Kategoriikon } from '@/components/forrad/Kategoriikon'
import { Ikon } from '@/components/ikoner/Ikon'
import type { KategoriNyckel } from '@/lib/forrad'
import type { Jamforsort } from '@/moduler/jamfor/logik/jamfor'

/** En liten ikon för sorten: kategorins ikon för en produkt, och en egen för påsar, butiksvaror och livsmedel. Dekor. */
export function Sortikon({ sort, storlek = 24 }: { sort: Jamforsort; storlek?: number }) {
  if (sort.typ === 'pase') return <Ikon namn="matpase" storlek={storlek} className="text-muted-foreground" />
  if (sort.typ === 'vara') return <Ikon namn="inkopslista" storlek={storlek} className="text-muted-foreground" />
  if (sort.typ === 'livsmedel') return <Ikon namn="matplanering" storlek={storlek} className="text-muted-foreground" />
  return <Kategoriikon kategori={sort.kategori as KategoriNyckel} storlek={storlek} className="text-muted-foreground" />
}
