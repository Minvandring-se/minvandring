import { useId, useState } from 'react'
import { kategorifarg } from '@/moduler/utrustning/komponenter/kategorifarg'
import { Listkort } from '@/moduler/utrustning/komponenter/Listkort'
import { radkolumner } from '@/moduler/utrustning/komponenter/Listrad'
import { Sakrader, type Radhjalp } from '@/moduler/utrustning/komponenter/Sakrader'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import type { KategoriNyckel, Listdel } from '@/moduler/utrustning/logik/forrad'
import { visaSummering, sortera, type Listval } from '@/moduler/utrustning/logik/forradslista'
import { grupperaKategori } from '@/moduler/utrustning/logik/plaggtyp'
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
 * syns också när den är stängd. Sakerna grupperas efter sort (kläderna efter plaggtyp, annat efter underkategori), och
 * varje grupp har en underrubrik på ett band i en mycket svag ton av kategorins färg. Alla underrubriker ser likadana
 * ut. En grupp med flera saker visar antal och vikt, en med en enda sak bara namnet.
 */
export function Kategoridel({
  del,
  sortering,
  oppenFranBorjan,
  onOppen,
  ...radhjalp
}: {
  del: Listdel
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
  const grupper = grupperaKategori(kategori.nyckel, lista)
  const ton = kategorifarg(kategori.nyckel).ton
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
      {grupper.map((g) => {
        const summering = visaSummering(g.saker.length)
        return (
          <div key={g.nyckel}>
            <h3
              id={`${id}-${g.nyckel}`}
              className={cn(radkolumner, 'min-h-7.5 py-1 font-sans text-[0.84375rem] leading-snug font-semibold tracking-normal text-primary', ton)}
            >
              <span className="col-[1/-3] min-w-0">
                {g.etikett}
                {summering && <span className="font-normal whitespace-nowrap text-muted-foreground tabular-nums"> ({g.saker.length})</span>}
              </span>
              {summering && (
                <span className="col-[-3/-2] text-right font-normal whitespace-nowrap text-muted-foreground tabular-nums">
                  <Viktsumma saker={g.saker} enRad utanAntal />
                </span>
              )}
            </h3>
            <Sakrader saker={g.saker} etikett={`${id}-${g.nyckel}`} {...radhjalp} />
          </div>
        )
      })}
    </Listkort>
  )
}
