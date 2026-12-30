import { useState } from 'react'
import { Panel } from '@/components/ui/panel'
import { Valchips } from '@/components/ui/valchips'
import { Viktgrans } from '@/moduler/packning/komponenter/Viktgrans'
import { formateraVikt, kategoriFor, listnamn, versionstext } from '@/moduler/utrustning'
import { inteMed, vikterSaknas, type Kategorivikt, type Startvikt } from '@/moduler/packning/logik/vikt'
import { harPlats, overGrans } from '@/moduler/packning/logik/viktgrans'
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
  /** Hens egen gräns för startvikten i kilo. */
  grans?: number | null
  /** Får den inloggade sätta gränsen? */
  kanSattaGrans?: boolean
  /** Det gemensamma hen bär som någon annan kan ta, tyngst först. */
  kanLamnas?: readonly { rad: PackradRad; vikt: number }[]
}

export type Matlage = 'laddar' | 'fel' | 'klar'

interface Props {
  personer: readonly Personvikt[]
  mat: Matlage
  reservmat: boolean
  /** Det gemensamma som ingen tar med än, som inte räknas i någons vikt. */
  utanBarare: readonly PackradRad[]
  onOppnaRad: (rad: PackradRad) => void
  /** Sparar en gräns, eller tar bort den med null. */
  onSattGrans?: (id: string, kg: number | null) => Promise<boolean>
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
export function Viktuppgifter({ personer, mat, reservmat, utanBarare, onOppnaRad, onSattGrans }: Props) {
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
  const over = overGrans(vikt.start, p.grans) > 0
  const lamnas = over && personer.length > 1 ? (p.kanLamnas ?? []) : []
  const plats = lamnas.length > 0 ? harPlats(personer, p.id) : null
  const tyngstaKategori = p.kategorier[0]?.vikt ?? 0

  return (
    <div className="space-y-5">
      {personer.length > 1 && (
        <Valchips etikett="Vems vikt" val={personer.map((x) => ({ nyckel: x.id, namn: `${x.jag ? 'Du' : x.namn}, ${x.vikt.saknas > 0 ? 'minst ' : ''}${formateraVikt(x.vikt.start)}${overGrans(x.vikt.start, x.grans) > 0 ? ', över maxvikten' : ''}` }))} vald={p.id} onValj={(id) => setVald(id || p.id)} />
      )}

      <div>
        <p className="flex flex-wrap items-baseline gap-x-1.5">
          {vikt.saknas > 0 && <span className="text-muted-foreground">minst</span>}
          <span className="font-heading text-3xl font-semibold tabular-nums">{formateraVikt(vikt.start)}</span>
        </p>
        {vikt.saknas > 0 && <p className="text-sm font-medium text-accent-strong">{vikterSaknas(vikt.saknas)}</p>}
        <Viktgrans key={p.id} person={p} ofullstandig={vikt.saknas > 0 || mat !== 'klar'} onSatt={onSattGrans} />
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

      {lamnas.length > 0 && (
        <div>
          <h3 className="text-base font-semibold">Kan någon annan ta något?</h3>
          <p className="text-sm text-muted-foreground">
            {p.jag ? 'Det här bär du åt gruppen.' : `Det här bär ${p.namn} åt gruppen.`}
            {plats && ` ${plats.person.jag ? 'Du har' : `${plats.person.namn} har`} ${hallIhop(formateraVikt(plats.kvar))} kvar till ${plats.person.jag ? 'din' : 'sin'} maxvikt.`}
          </p>
          <Viktrader rader={lamnas} onOppnaRad={onOppnaRad} />
        </div>
      )}

      {p.tyngst.length > 0 && (
        <div>
          <h3 className="text-base font-semibold">Tyngst i ryggsäcken</h3>
          <Viktrader rader={p.tyngst} onOppnaRad={onOppnaRad} />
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

/** Saker med sin vikt, där ett tryck öppnar raden i packlistan. */
function Viktrader({ rader, onOppnaRad }: { rader: readonly { rad: PackradRad; vikt: number }[]; onOppnaRad: (rad: PackradRad) => void }) {
  return (
    <ul className="divide-y divide-border">
      {rader.map(({ rad, vikt }) => (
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
            <span className="shrink-0 text-sm tabular-nums">{formateraVikt(vikt)}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
