import { ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Ikon } from '@/components/ikoner/Ikon'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { MALTIDSIKON } from '@/moduler/mat/komponenter/maltidsikon'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { MALTIDER, type Matdag } from '@/moduler/mat/logik/mat'
import { baraMinMat, rutinnehall } from '@/moduler/mat/logik/matsedel'
import type { Maltid } from '@/lib/typer'

interface Props {
  dagar: readonly Matdag[]
  oppen: { dag: Matdag; maltid: Maltid }
  data: Matsedelsdata
  datum: string | null
  onByt: (dag: Matdag, maltid: Maltid) => void
}

/** Dagens namn med pilar för att byta dag. Samma måltid är utfälld på den nya dagen. */
export function Dagbyte({ dagar, oppen, datum, onByt }: Omit<Props, 'data'>) {
  const i = dagar.findIndex((d) => d.dag === oppen.dag.dag)
  return (
    <div className="flex items-center gap-1">
      <IkonKnapp etikett="Föregående dag" disabled={i <= 0} onClick={() => onByt(dagar[i - 1], oppen.maltid)} className="disabled:opacity-40">
        <ChevronLeft className="size-5" aria-hidden />
      </IkonKnapp>
      <div className="min-w-0 flex-1 text-center" aria-live="polite">
        <h2 className="text-xl">{oppen.dag.namn}</h2>
        {datum && <p className="text-sm text-muted-foreground first-letter:uppercase">{datum}</p>}
      </div>
      <IkonKnapp etikett="Nästa dag" disabled={i >= dagar.length - 1} onClick={() => onByt(dagar[i + 1], oppen.maltid)} className="disabled:opacity-40">
        <ChevronRight className="size-5" aria-hidden />
      </IkonKnapp>
    </div>
  )
}

/** Dagens fyra måltider: den valda utfälld med sitt innehåll, de andra på en rad var. */
export function Dagmaltider({ oppen, data, onByt, children }: Pick<Props, 'oppen' | 'data' | 'onByt'> & { children: ReactNode }) {
  const ids = data.personer.map((p) => p.id)
  // Knappen man trycker på blir måltidens rubrik, så fokus följer med dit.
  const bytt = useRef(false)
  useEffect(() => {
    if (bytt.current) document.getElementById('oppen-maltid')?.focus()
    bytt.current = false
  }, [oppen.maltid])
  return (
    <ul className="space-y-2.5">
      {MALTIDER.map(({ nyckel, etikett }) => {
        const alla = data.maltider.filter((m) => m.dag === oppen.dag.dag && m.maltid === nyckel)
        const ruta = rutinnehall(data.baraMin ? baraMinMat(alla, data.atare, ids, data.baraMin) : alla, data.uppslag, data.atare, ids)
        const text = ruta.fler !== null ? `${ruta.fler} olika rätter` : ruta.rader.map((r) => r.text).join(', ') || 'Inget planerat'
        return (
          <li key={nyckel}>
            {nyckel === oppen.maltid ? (
              <section aria-labelledby="oppen-maltid" className="space-y-3 rounded-ruta border border-primary p-3.5">
                <h3 id="oppen-maltid" tabIndex={-1} className="flex items-center gap-2 text-lg outline-none">
                  <Ikon namn={MALTIDSIKON[nyckel]} className="text-primary" />
                  {etikett}
                </h3>
                {children}
              </section>
            ) : (
              <button
                type="button"
                onClick={() => {
                  bytt.current = true
                  onByt(oppen.dag, nyckel)
                }}
                className="flex min-h-12 w-full items-center gap-2.5 rounded-ruta bg-muted/60 px-3.5 py-2 text-left text-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <Ikon namn={MALTIDSIKON[nyckel]} className="text-primary" />
                <span className="w-20 shrink-0 text-muted-foreground">{etikett}</span>
                <span className="line-clamp-2 min-w-0 flex-1 wrap-anywhere">{text}</span>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Dagen bredvid rutnätet på breda skärmar. En vanlig yta och inte en dialog, så att rutnätet går att använda samtidigt.
 * Esc stänger, och Matsedel flyttar fokus tillbaka till rutan.
 */
export function Dagpanel({ onStang, children, ...props }: Props & { onStang: () => void; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  // Panelen är aldrig högre än det som syns av den, också när den börjar en bit ner på sidan. Då kan den alltid rulla
  // för sig själv, och sidan behöver inte rulla för att visa det som står längst ner.
  const [hojd, setHojd] = useState<number | null>(null)
  useEffect(() => {
    let ram = 0
    const mat = () => {
      cancelAnimationFrame(ram)
      ram = requestAnimationFrame(() => {
        const topp = ref.current?.getBoundingClientRect().top ?? 0
        setHojd(Math.max(240, window.innerHeight - Math.max(topp, 16) - 16))
      })
    }
    mat()
    window.addEventListener('scroll', mat, { passive: true })
    window.addEventListener('resize', mat)
    return () => {
      cancelAnimationFrame(ram)
      window.removeEventListener('scroll', mat)
      window.removeEventListener('resize', mat)
    }
  }, [])
  const stang = useRef(onStang)
  useEffect(() => {
    stang.current = onStang
  })
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      // En dialog ovanpå (Välj rätt, Vem bär och äter) tar Esc själv.
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) stang.current()
    }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [])
  return (
    <aside
      ref={ref}
      aria-label={`${props.oppen.dag.namn}, måltiderna`}
      style={hojd === null ? undefined : { maxHeight: hojd }}
      className="tunn-scroll sticky top-4 max-h-[calc(100dvh-2rem)] space-y-4 overflow-y-auto rounded-yta border border-border bg-card p-4"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <Dagbyte {...props} />
        </div>
        <IkonKnapp etikett="Stäng" onClick={onStang}>
          <X className="size-5" aria-hidden />
        </IkonKnapp>
      </div>
      <Dagmaltider oppen={props.oppen} data={props.data} onByt={props.onByt}>
        {children}
      </Dagmaltider>
    </aside>
  )
}
