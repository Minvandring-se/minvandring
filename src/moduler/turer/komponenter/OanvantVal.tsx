import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import { Avbockning } from '@/components/ui/avbockning'
import { cn } from '@/lib/utils'
import { Kategoriikon } from '@/moduler/utrustning'
import { perKategori, type Medsak } from '@/moduler/turer/logik/efterTuren'

/**
 * Sakerna man hade med sig, för att bocka i det man inte använde. Kategorierna är stängda från start och visar hur många
 * som är valda. I en öppen kategori står underkategorierna med en textrad per sak.
 */
export function OanvantVal({ saker, valda, onAndra }: { saker: readonly Medsak[]; valda: readonly string[]; onAndra: (valda: string[]) => void }) {
  const id = useId()
  const kategorier = perKategori(saker)
  const [oppna, setOppna] = useState<readonly string[]>(kategorier.length === 1 ? [kategorier[0].nyckel] : [])
  return (
    <ul className="border-t border-border">
      {kategorier.map((k) => {
        const oppen = oppna.includes(k.nyckel)
        const antal = k.namn.filter((n) => valda.includes(n)).length
        return (
          <li key={k.nyckel} className="border-b border-border">
            <button
              type="button"
              aria-expanded={oppen}
              aria-controls={`${id}-${k.nyckel}`}
              onClick={() => setOppna(oppen ? oppna.filter((o) => o !== k.nyckel) : [...oppna, k.nyckel])}
              className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-md py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary">
                <Kategoriikon kategori={k.nyckel} storlek={18} className="text-primary-foreground" />
              </span>
              <span className="min-w-0 flex-1 font-semibold">{k.etikett}</span>
              <span className={cn('shrink-0 text-sm tabular-nums', antal > 0 ? 'rounded-full bg-primary-soft px-3 py-0.5 font-semibold' : 'text-muted-foreground')}>
                {antal > 0 ? `${antal} ${antal === 1 ? 'vald' : 'valda'}` : `${k.namn.length} ${k.namn.length === 1 ? 'sak' : 'saker'}`}
              </span>
              <ChevronDown className={cn('mr-1 size-5 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none', oppen && 'rotate-180')} aria-hidden />
            </button>
            <div id={`${id}-${k.nyckel}`} hidden={!oppen} className="space-y-3 pb-4 pl-11">
              {k.under.map((u) => (
                <div key={u.nyckel} role="group" aria-label={u.etikett ?? k.etikett}>
                  {u.etikett && <p className="border-b border-border pb-1 text-sm font-semibold text-primary">{u.etikett}</p>}
                  <ul>
                    {u.namn.map((n) => (
                      <li key={n}>
                        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-md py-1.5 transition-colors hover:bg-muted">
                          <span className={cn('min-w-0 break-words', valda.includes(n) && 'font-semibold')}>{n}</span>
                          <Avbockning className="mr-1" checked={valda.includes(n)} onChange={(e) => onAndra(e.target.checked ? [...valda, n] : valda.filter((v) => v !== n))} />
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
