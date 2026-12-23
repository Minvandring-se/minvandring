import { useId, useState } from 'react'
import { kategorifarg } from '@/moduler/utrustning/komponenter/kategorifarg'
import { Listkort } from '@/moduler/utrustning/komponenter/Listkort'
import { radkolumner } from '@/moduler/utrustning/komponenter/Listrad'
import { Sakrader, type Radhjalp } from '@/moduler/utrustning/komponenter/Sakrader'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import type { KategoriNyckel, Listdel } from '@/moduler/utrustning/logik/forrad'
import { harUnderrubrik, listform, sortera, type Listval } from '@/moduler/utrustning/logik/forradslista'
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
 * syns också när den är stängd. Sakerna grupperas efter sort (kläderna efter plaggtyp, annat efter underkategori).
 * En grupp med flera saker får en liten underrubrik med antal och vikt, och en sak som är ensam i sin grupp har
 * underkategorin ovanför namnet. Grupperna skiljs åt av en tunn rand i kategorins färg. Har varje grupp en enda sak blir
 * det en lista med tunna linjer, och hör allt till en grupp är det en enda lista.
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
  const hela = grupperaKategori(kategori.nyckel, helaKategorin)
  const form = listform(hela)
  const grupper = grupperaKategori(kategori.nyckel, lista)
  const sortFor = new Map(grupper.flatMap((g) => g.saker.map((sak) => [sak.id, g.etikett] as const)))
  const rand = cn('h-1', kategorifarg(kategori.nyckel).yta, 'mork:brightness-125')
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
      {form === 'delad' ? (
        grupper.map((g, i) => {
          const rubrik = harUnderrubrik(hela.find((h) => h.nyckel === g.nyckel)?.saker.length ?? 0)
          return (
            <div key={g.nyckel}>
              {i > 0 && <div aria-hidden className={rand} />}
              {rubrik ? (
                <>
                  <h3
                    id={`${id}-${g.nyckel}`}
                    className={cn(radkolumner, 'items-baseline pt-3 font-sans text-[0.8125rem] leading-snug font-semibold tracking-normal text-foreground')}
                  >
                    <span className="col-[1/-3] min-w-0">
                      {g.etikett} <span className="font-normal whitespace-nowrap text-muted-foreground tabular-nums">({g.saker.length})</span>
                    </span>
                    <span className="col-[-3/-2] text-right font-normal whitespace-nowrap text-muted-foreground tabular-nums">
                      <Viktsumma saker={g.saker} enRad utanAntal />
                    </span>
                  </h3>
                  <Sakrader saker={g.saker} etikett={`${id}-${g.nyckel}`} {...radhjalp} />
                </>
              ) : (
                <Sakrader saker={g.saker} radetikett={() => g.etikett} {...radhjalp} />
              )}
            </div>
          )
        })
      ) : (
        <Sakrader saker={lista} etikett={`${id}-rubrik`} radetikett={form === 'enstaka' ? (sak) => sortFor.get(sak.id) : undefined} {...radhjalp} />
      )}
    </Listkort>
  )
}
