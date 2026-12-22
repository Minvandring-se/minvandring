import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import { Kategoriikon } from '@/moduler/utrustning/komponenter/Kategoriikon'
import { radkolumner } from '@/moduler/utrustning/komponenter/Sakrad'
import { Sakrader, type Radhjalp } from '@/moduler/utrustning/komponenter/Sakrader'
import { Viktsumma } from '@/moduler/utrustning/komponenter/Viktsumma'
import type { KategoriNyckel, Listdel } from '@/moduler/utrustning/logik/forrad'
import { namnMedSlut } from '@/moduler/utrustning/logik/forradsrad'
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
  const { borjan, slut } = namnMedSlut(kategori.etikett)
  return (
    <section aria-labelledby={`${id}-rubrik`} className="overflow-hidden rounded-lg border border-border bg-card">
      <h2 id={`${id}-rubrik`} className="font-sans text-[0.96875rem] leading-snug tracking-normal">
        <button
          type="button"
          aria-expanded={oppen}
          aria-controls={`${id}-saker`}
          onClick={() => {
            if (andras) return
            setUtfalld(!oppen)
            onOppen(!oppen)
          }}
          className="grid min-h-13 w-full cursor-pointer grid-cols-[1.25rem_minmax(0,1fr)_auto_1.375rem] items-center gap-x-1.75 bg-muted/50 py-2 pr-3 pl-3.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring max-[359px]:grid-cols-[1.25rem_minmax(0,1fr)_1.375rem] @4xl:min-h-12"
        >
          <span className="max-[359px]:row-span-2">
            <Kategoriikon kategori={kategori.nyckel as KategoriNyckel} storlek={21} />
          </span>
          <span className="min-w-0 pl-0.5 font-semibold">
            {borjan}
            <span className={cn(antal.length < 6 && 'whitespace-nowrap')}>
              {slut} <span className="font-normal whitespace-nowrap text-muted-foreground tabular-nums">{antal}</span>
            </span>
          </span>
          <span className="text-right text-[0.90625rem] leading-tight font-semibold tabular-nums max-[359px]:col-start-2 max-[359px]:row-start-2 max-[359px]:pl-0.5 max-[359px]:text-left">
            <Viktsumma saker={grupp.saker} />
          </span>
          <ChevronDown
            className={cn('size-5 justify-self-end text-muted-foreground transition-transform max-[359px]:col-start-3 max-[359px]:row-span-2 max-[359px]:row-start-1', oppen && 'rotate-180')}
            aria-hidden
          />
        </button>
      </h2>
      <div id={`${id}-saker`} hidden={!oppen}>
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
      </div>
    </section>
  )
}
