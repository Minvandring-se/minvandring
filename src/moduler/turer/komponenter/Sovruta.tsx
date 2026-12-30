import { House, MapPin, Tent } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { Avbockning } from '@/components/ui/avbockning'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Segmentval, type Segment } from '@/components/ui/segmentval'
import type { Bytesrad } from '@/moduler/turer/logik/bytstuga'
import { nattrader, vistelsen, type Nattval } from '@/moduler/turer/logik/dagval'
import { bokningslage, BOKNINGSTEXT, kanBokas, MAX_TEXT, type Etappdag } from '@/moduler/turer/logik/etapper'
import { stangdStuga } from '@/moduler/turer/logik/stugtider'
import { datumText } from '@/lib/datum'
import { cn } from '@/lib/utils'

/** Svarar med ett fel att visa, eller null när det gick. text är det som visas med Ångra, eller null. */
export type SparaNatt = (rader: Bytesrad[], text: string | null) => Promise<string | null>

const VAL: readonly Segment<Nattval['boende']>[] = [
  { varde: 'stuga', namn: 'Stuga', ikon: <House className="size-4 shrink-0" aria-hidden /> },
  { varde: 'talt', namn: 'Tält', ikon: <Tent className="size-4 shrink-0" aria-hidden /> },
  { varde: 'annat', namn: 'Annat', ikon: <MapPin className="size-4 shrink-0" aria-hidden /> },
]

/** Var man sover den här natten. Den som får ändra turen väljer stuga, tält eller annat och bockar i Bokad direkt här. */
export function Sovruta({
  dag,
  dagar,
  avresa,
  kanAndra,
  sista,
  onSpara,
}: {
  dag: Etappdag
  dagar: readonly Etappdag[]
  avresa: string | null
  kanAndra: boolean
  /** Turens sista planerade dag, då man oftast åker hem. */
  sista: boolean
  onSpara: SparaNatt
}) {
  const id = useId()
  const { etapp } = dag
  // Det man just tryckte på visas direkt, medan det sparas.
  const [nytt, setNytt] = useState<Nattval | null>(null)
  const [fel, setFel] = useState<string | null>(null)
  // Stugans namn, så att det kommer tillbaka när man har provat Annat.
  const [stugan, setStugan] = useState<string | null>(null)
  if (!etapp || etapp.boende === 'ingen') return null
  const nu = { ...etapp, ...nytt }
  const sovtext = nu.boende === 'talt' ? 'Sov i tält' : nu.natt ? (nu.boende === 'annat' ? nu.natt : `Sov i ${nu.natt}`) : nu.boende === 'stuga' ? 'Sov i stuga' : nu.boende === 'annat' ? 'Annat boende' : null
  if (!sovtext && (!kanAndra || sista)) return null

  const natter = vistelsen(dagar, dag.dag).length
  const bokning = bokningslage(nu)
  const stangt = stangdStuga(avresa, { ...dag, etapp: nu })

  async function spara(val: Nattval) {
    setNytt(val)
    setFel(null)
    const bokat = etapp!.bokad && val.boende !== etapp!.boende
    const text = bokat ? `Ni hade bokat ${etapp!.natt ?? etapp!.till ?? 'natten'}. Avboka själva om ni inte ska sova där.` : null
    setFel(await onSpara(nattrader(dagar, dag.dag, val), text))
    setNytt(null)
  }

  function byt(boende: Nattval['boende']) {
    if (boende === nu.boende) return
    if (nu.boende === 'stuga') setStugan(nu.natt)
    void spara({
      boende,
      bokad: false,
      // Man kan tälta vid stugan, men annat boende är ett annat ställe.
      ...(boende === 'annat' && (nu.boende === 'stuga' || nu.natt === stugan) && { natt: null }),
      ...(boende === 'stuga' && stugan && { natt: stugan }),
    })
  }

  return (
    <div className="mt-4 space-y-3 rounded-ruta bg-primary-soft px-4 py-3">
      <div>
        <p id={`${id}-rubrik`} className="text-lg font-semibold break-words first-letter:uppercase">
          {sovtext ?? 'Hur sover ni?'}
        </p>
        {nu.boende === 'talt' && nu.natt && <p className="break-words">Vid {nu.natt}</p>}
        {!nu.boende && nu.natt && kanAndra && <p className="text-muted-foreground">Välj hur ni sover</p>}
        {bokning && (!kanAndra || bokning === 'gar-inte') && (
          <p className={cn(bokning === 'inte-bokad' && 'font-semibold text-accent-strong')}>{BOKNINGSTEXT[bokning]}</p>
        )}
      </div>
      {kanAndra && (
        <Segmentval aria-labelledby={`${id}-rubrik`} segment={VAL} vald={nu.boende as Nattval['boende'] | null} disabled={nytt !== null} onValj={byt} className="bg-card" />
      )}
      {kanAndra && nu.boende === 'annat' && !nu.natt && <Boendenamn disabled={nytt !== null} onSpara={(natt) => void spara({ boende: 'annat', bokad: nu.bokad, natt })} />}
      {kanAndra && kanBokas(nu.boende) && bokning !== 'gar-inte' && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <Avbockning checked={nu.bokad} disabled={nytt !== null} onChange={(e) => void spara({ boende: nu.boende as Nattval['boende'], bokad: e.target.checked })} />
          <span>
            <span className="font-semibold">Bokad</span>
            {natter > 1 && <span className="text-muted-foreground">, gäller {natter} nätter</span>}
          </span>
        </label>
      )}
      {stangt && (
        <p className="text-pretty">
          <span className="font-semibold text-accent-strong">{stangt.stuga} är stängd den natten</span>
          {stangt.oppnar ? `, och öppnar ${datumText(stangt.oppnar)}` : ' och öppnar inte mer det året'}.{' '}
          <a href={stangt.adress} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:no-underline">
            Tider hos STF
            <span className="sr-only"> (öppnas i ny flik)</span>
          </a>
        </p>
      )}
      {fel && (
        <p role="alert" className="font-semibold text-accent-strong">
          {fel}
        </p>
      )}
    </div>
  )
}

function Boendenamn({ disabled, onSpara }: { disabled: boolean; onSpara: (namn: string) => void }) {
  const id = useId()
  const [namn, setNamn] = useState('')
  function skicka(e: FormEvent) {
    e.preventDefault()
    if (namn.trim()) onSpara(namn)
  }
  return (
    <form onSubmit={skicka} className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        Var sover ni?
      </label>
      <div className="flex gap-2">
        <Input id={id} maxLength={MAX_TEXT} value={namn} onChange={(e) => setNamn(e.target.value)} placeholder="T.ex. vår stuga" />
        <Button type="submit" variant="outline" disabled={disabled || !namn.trim()}>
          Spara
        </Button>
      </div>
    </form>
  )
}
