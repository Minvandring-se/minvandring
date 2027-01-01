import { useId } from 'react'
import { Forradsdel } from '@/moduler/utrustning/komponenter/Forradsdel'
import { Sakrader, type Radhjalp } from '@/moduler/utrustning/komponenter/Sakrader'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import { summeraVikt, underkategorierFor, type Kategorigrupp } from '@/moduler/utrustning/logik/forrad'
import { sortera, visaSummering, type Listval } from '@/moduler/utrustning/logik/forradslista'
import { grupperaKategori } from '@/moduler/utrustning/logik/plaggtyp'

/**
 * En kategori i listan, med sakerna grupperade efter sort: kläderna efter plaggtyp och annat efter underkategori. Varje
 * sort har en underrubrik. En kategori utan underkategorier visar sakerna i en följd.
 */
export function Kategoridel({
  grupp,
  sortering,
  plats,
  ensam,
  oppen,
  onVaxlaOppen,
  ...radhjalp
}: {
  grupp: Kategorigrupp
  sortering: Listval['sortering']
  plats: number
  ensam: boolean
  oppen: boolean
  onVaxlaOppen?: () => void
} & Radhjalp) {
  const id = useId()
  const { kategori } = grupp
  const lista = sortera(grupp.saker, sortering)
  const grupper = grupperaKategori(kategori.nyckel, lista)
  return (
    <Forradsdel nyckel={kategori.nyckel} etikett={kategori.etikett} antal={lista.length} vikt={summeraVikt(grupp.saker).allaSaknas ? null : <Viktsumma saker={grupp.saker} utanAntal />} plats={plats} ensam={ensam} oppen={oppen} onVaxlaOppen={onVaxlaOppen}>
      {underkategorierFor(kategori.nyckel).length > 0 ? (
        grupper.map((g) => (
          <div key={g.nyckel} className="mt-2 not-first:mt-5">
            <h3 id={`${id}-${g.nyckel}`} className="flex justify-between gap-4 border-b border-border pb-1 text-[0.9375rem] leading-snug font-semibold tracking-normal text-muted-foreground">
              <span className="min-w-0">{g.etikett}</span>
              {visaSummering(g.saker.length) && !summeraVikt(g.saker).allaSaknas && (
                <span className="shrink-0 font-normal tabular-nums">
                  <Viktsumma saker={g.saker} enRad utanAntal />
                </span>
              )}
            </h3>
            <Sakrader saker={g.saker} etikett={`${id}-${g.nyckel}`} {...radhjalp} />
          </div>
        ))
      ) : (
        <Sakrader saker={lista} {...radhjalp} />
      )}
    </Forradsdel>
  )
}
