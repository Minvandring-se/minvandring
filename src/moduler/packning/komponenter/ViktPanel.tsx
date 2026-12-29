import { useState } from 'react'
import { Panel } from '@/components/ui/panel'
import { Valchips } from '@/components/ui/valchips'
import { formateraVikt, kategoriFor, listnamn, versionstext } from '@/moduler/utrustning'
import { inteMed, vikterSaknas, type Kategorivikt, type Startvikt } from '@/moduler/packning/logik/vikt'
import type { PackradRad } from '@/lib/typer'
import { hallIhop } from '@/lib/texter'

export interface Personvikt {
  id: string
  namn: string
  /** Den inloggades egen vikt. */
  jag: boolean
  vikt: Startvikt
  /** Basvikten per kategori, tyngst först. */
  kategorier: readonly Kategorivikt[]
  /** Det tyngsta i ryggsäcken, tyngst först. */
  tyngst: readonly { rad: PackradRad; vikt: number }[]
  packat: { packat: number; totalt: number }
  /** Alltid med i gram, som ingår i basvikten. Bara summan visas, även för en själv. */
  privat?: number
}

export type Matlage = 'laddar' | 'fel' | 'klar'

interface Props {
  personer: readonly Personvikt[]
  mat: Matlage
  reservmat: boolean
  /** Det gemensamma som ingen tar med än, som inte räknas i någons vikt. */
  utanBarare: readonly PackradRad[]
  onOppnaRad: (rad: PackradRad) => void
}

/** Vikterna i en panel, i mobil och på smalare skärmar. */
export function ViktPanel({ onStang, ...props }: Props & { onStang: () => void }) {
  return (
    <Panel etikett="Startvikt" onStang={onStang} rubrik={<h2 className="text-2xl">Startvikt</h2>}>
      <Viktuppgifter {...props} />
    </Panel>
  )
}

/** Startvikten och vad den består av för en person i taget: delarna, det tyngsta i ryggsäcken och basvikten per kategori. */
export function Viktuppgifter({ personer, mat, reservmat, utanBarare, onOppnaRad }: Props) {
  const [vald, setVald] = useState(personer[0]?.id ?? '')
  const p = personer.find((x) => x.id === vald) ?? personer[0]
  if (!p) return null
  const { vikt } = p

  const matnot = [
    vikt.matAndel > 0 && `Varav ${p.jag ? 'din' : 'en'} del av det ingen bär än, ${hallIhop(formateraVikt(vikt.matAndel))}`,
    vikt.matSaknas > 0 && (vikt.matSaknas === 1 ? '1 rätt saknar vikt' : `${vikt.matSaknas} rätter saknar vikt`),
  ]
    .filter(Boolean)
    .join('. ')
  const delar: { etikett: string; varde: string; under?: string; varning?: boolean }[] = [
    { etikett: 'Bas', varde: formateraVikt(vikt.bas), under: p.privat ? `${p.jag ? 'Varav Alltid med' : 'Varav privat'} ${formateraVikt(p.privat)}` : undefined },
    { etikett: 'Förbrukning', varde: formateraVikt(vikt.forbrukas) },
    { etikett: 'Mat', varde: mat === 'klar' ? formateraVikt(vikt.mat) : mat === 'laddar' ? 'Hämtas' : 'Saknas', under: matnot || undefined },
    ...(vikt.kropp > 0 ? [{ etikett: 'På kroppen', varde: formateraVikt(vikt.kropp), under: 'Räknas inte i startvikten' }] : []),
    ...(p.packat.totalt > 0 ? [{ etikett: 'Packat', varde: `${p.packat.packat} av ${p.packat.totalt}` }] : []),
  ]
  const tyngstaKategori = p.kategorier[0]?.vikt ?? 0

  return (
    <div className="space-y-5">
      {personer.length > 1 && (
        <Valchips etikett="Vems vikt" val={personer.map((x) => ({ nyckel: x.id, namn: `${x.jag ? 'Du' : x.namn}, ${x.vikt.saknas > 0 ? 'minst ' : ''}${formateraVikt(x.vikt.start)}` }))} vald={p.id} onValj={(id) => setVald(id || p.id)} />
      )}

      <div>
        <p className="flex flex-wrap items-baseline gap-x-1.5">
          {vikt.saknas > 0 && <span className="text-muted-foreground">minst</span>}
          <span className="font-heading text-3xl font-semibold tabular-nums">{formateraVikt(vikt.start)}</span>
        </p>
        {vikt.saknas > 0 && <p className="text-sm font-medium text-accent-strong">{vikterSaknas(vikt.saknas)}</p>}
        <dl className="mt-1 divide-y divide-border">
          {delar.map((d) => (
            <div key={d.etikett} className="flex min-h-11 items-center justify-between gap-3 py-1.5">
              <dt className="min-w-0">
                {d.etikett}
                {d.under && <span className="block text-sm text-muted-foreground">{d.under}</span>}
              </dt>
              <dd className="shrink-0 tabular-nums">{d.varde}</dd>
            </div>
          ))}
        </dl>
        <p className="pt-2 text-sm text-muted-foreground">{hallIhop(inteMed(vikt.mat > 0, utanBarare))}</p>
      </div>

      {p.tyngst.length > 0 && (
        <div>
          <h3 className="text-base font-semibold">Tyngst i ryggsäcken</h3>
          <ul className="divide-y divide-border">
            {p.tyngst.map(({ rad, vikt: g }) => (
              <li key={rad.id}>
                <button
                  type="button"
                  onClick={() => onOppnaRad(rad)}
                  className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="line-clamp-2 min-w-0 [overflow-wrap:normal]">
                    {rad.antal > 1 && `${rad.antal} × `}
                    {hallIhop([listnamn(rad), versionstext(rad)].filter(Boolean).join(', ').replaceAll('-', '‑'))}
                  </span>
                  <span className="shrink-0 text-sm tabular-nums">{formateraVikt(g)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {p.kategorier.length > 0 && (
        <div>
          <h3 className="text-base font-semibold">Basvikten per kategori</h3>
          <ul className="space-y-2 pt-2">
            {p.kategorier.map((k) => (
              <li key={k.kategori} className="space-y-1 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 break-words">{kategoriFor(k.kategori).etikett}</span>
                  <span className="shrink-0 tabular-nums">{formateraVikt(k.vikt)}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(2, (k.vikt / tyngstaKategori) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        {mat === 'fel'
          ? 'Matplanen gick inte att hämta, så maten ingår inte i startvikten.'
          : `Startvikten är det som bärs i ryggsäcken vid start. Maten kommer från matplanen${reservmat ? ', inklusive reservmat' : ''}.`}
      </p>
    </div>
  )
}
