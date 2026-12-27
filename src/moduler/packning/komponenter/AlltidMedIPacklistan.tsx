import { Lock } from 'lucide-react'
import { Link } from 'react-router'
import { textlankStil } from '@/components/ui/knappStil'
import { formateraVikt } from '@/moduler/utrustning'
import { Kategoriband } from '@/moduler/packning/komponenter/Kategoriband'
import type { AlltidMedSak } from '@/moduler/packning/logik/alltidMed'
import { summaMedLuckor } from '@/moduler/packning/logik/packlista'

/** Ens egna saker i Alltid med, sist i ens egen packlista. Läses direkt från profilen och syns bara för en själv. */
export function AlltidMedIPacklistan({ saker }: { saker: readonly AlltidMedSak[] }) {
  return (
    <div className="break-inside-avoid">
      <Kategoriband kategori="ovrigt" ikon={<Lock className="size-4 shrink-0" aria-hidden />} hoger={summaMedLuckor(saker.map((s) => s.vikt_g))}>
        Alltid med, bara du ser dem
      </Kategoriband>
      <ul className="mx-4 divide-y divide-border sm:mx-6">
        {saker.map((s) => (
          <li key={s.id} className="flex min-h-12 items-center justify-between gap-3 py-1.5">
            <span className="min-w-0 break-words">{s.namn}</span>
            <span className="shrink-0 text-sm tabular-nums">{s.vikt_g === null ? 'Ingen vikt' : formateraVikt(s.vikt_g)}</span>
          </li>
        ))}
        <li>
          <Link to="/installningar" className={textlankStil + ' text-sm'}>
            Ändra under Inställningar
          </Link>
        </li>
      </ul>
    </div>
  )
}
