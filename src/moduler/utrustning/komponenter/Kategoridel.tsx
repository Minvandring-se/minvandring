import { useId, useState } from 'react'
import { Listkort } from '@/moduler/utrustning/komponenter/Listkort'
import { radkolumner } from '@/moduler/utrustning/komponenter/Listrad'
import { Sakrader, type Radhjalp } from '@/moduler/utrustning/komponenter/Sakrader'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import type { KategoriNyckel, Listdel } from '@/moduler/utrustning/logik/forrad'
import { delasIGrupper, sortera, type Listval } from '@/moduler/utrustning/logik/forradslista'
import { grupperaKategori } from '@/moduler/utrustning/logik/plaggtyp'
import type { Forradssak } from '@/lib/typer'
import { cn } from '@/lib/utils'

/** Kolumnrubrikerna en gång ovanför listan, när den är så bred att allt har en egen kolumn. Raderna läser upp sina egna etiketter. */
export function Kolumnrubriker() {
  return (
    <div aria-hidden className={cn(radkolumner, 'hidden border-x border-transparent text-sm text-muted-foreground @4xl:grid')}>
      <span>Utrustning</span>
      <span>Underkategori</span>
      <span>Variant</span>
      <span className="text-right">Antal</span>
      <span className="text-right">Vikt</span>
    </div>
  )
}

/**
 * En kategori i listan: ett kort med ikonen, namnet, antalet och vikten, som fäller ihop och ut sakerna under. Vikten
 * syns också när den är stängd. Stora kategorier delas upp med små rubriker (kläderna efter plaggtyp, annat efter
 * underkategori), andra är en enda lista i vald ordning.
 */
export function Kategoridel({
  del,
  helaKategorin,
  sortering,
  oppenFranBorjan,
  onOppen,
  ...radhjalp
}: {
  del: Listdel
  /** Alla saker i kategorin, även de som sök och filter döljer. */
  helaKategorin: Forradssak[]
  sortering: Listval['sortering']
  oppenFranBorjan: boolean
  onOppen: (oppen: boolean) => void
} & Radhjalp) {
  const id = useId()
  const [utfalld, setUtfalld] = useState(oppenFranBorjan)
  const { kategori, grupp } = del
  if (!grupp) return null
  // Formuläret för en sak som ändras står i listan, så dess kategori är alltid öppen.
  const andras = grupp.saker.some((s) => s.id === radhjalp.oppenSak)
  const oppen = utfalld || andras
  const lista = sortera(grupp.saker, sortering)
  const delad = delasIGrupper(grupperaKategori(kategori.nyckel, helaKategorin))
  const valda = grupp.saker.filter((s) => radhjalp.valda.has(s.id)).length
  // Valda räknas bara upp i en stängd kategori. I en öppen syns bockarna, och då ändrar huvudet inte höjd.
  const antal = valda > 0 && !oppen ? `(${lista.length}, ${valda}\u00a0valda)` : `(${lista.length})`
  return (
    <Listkort
      id={id}
      ikon={kategori.nyckel as KategoriNyckel}
      etikett={kategori.etikett}
      antal={antal}
      vikt={<Viktsumma saker={grupp.saker} />}
      oppen={oppen}
      onVaxla={() => {
        if (andras) return
        setUtfalld(!oppen)
        onOppen(!oppen)
      }}
    >
      {delad ? (
        grupperaKategori(kategori.nyckel, lista).map((g) => (
          <div key={g.nyckel}>
            <h3 id={`${id}-${g.nyckel}`} className="px-3.5 pt-5 font-sans text-sm font-semibold tracking-normal text-muted-foreground in-[div:first-child>&]:pt-3">
              {g.etikett}
            </h3>
            <Sakrader saker={g.saker} etikett={`${id}-${g.nyckel}`} {...radhjalp} />
          </div>
        ))
      ) : (
        <Sakrader saker={lista} etikett={`${id}-rubrik`} {...radhjalp} />
      )}
    </Listkort>
  )
}
