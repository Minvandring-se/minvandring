import { Backpack } from 'lucide-react'
import { Bricka } from '@/components/ui/bricka'
import { Initial } from '@/moduler/mat/komponenter/Initial'
import type { Atarvisning } from '@/moduler/mat/logik/matsedel'
import { ALLA_DELAR } from '@/moduler/mat/logik/mat'
import { cn } from '@/lib/utils'

/** Storleken på initialerna: liten i rutnätets rutor, större i dagvyns och bladets rader. */
type Storlek = 'liten' | 'stor'
const CIRKEL: Record<Storlek, string> = { liten: 'size-[18px] text-[10px]', stor: 'size-6 text-[11px]' }

/**
 * Vilka som äter, till vänster i en rad: initialerna i personfärgen för en eller två, eller "3 av 4". Var och en äter
 * flera: "3 var" efter. Att alla äter är det vanliga: i rutnätets små rutor står då ingenting (eller bara "2 var"), i
 * dagvyns rader en liten etikett "Alla". Dekoration: raden säger samma sak för skärmläsare.
 */
export function Atare({
  visning,
  namnFor,
  farger,
  storlek = 'liten',
}: {
  visning: Atarvisning
  namnFor: (id: string) => string
  farger: ReadonlyMap<string, string>
  storlek?: Storlek
}) {
  return (
    <span aria-hidden className="flex shrink-0 items-center gap-1 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
      {visning.typ === 'alla' && storlek === 'stor' && <Bricka className="px-2 py-0 text-xs">Alla</Bricka>}
      {visning.typ === 'personer' && (
        <span className="flex gap-0.5">
          {visning.personer.map((id) => (
            <Initial key={id} namn={namnFor(id)} farg={farger.get(id)} title={`${namnFor(id)} äter`} className={CIRKEL[storlek]} />
          ))}
        </span>
      )}
      {visning.typ === 'antal' && <span className="font-medium">{visning.antal}</span>}
      {visning.typ === 'ingen' && <span>Ingen</span>}
      {visning.per && <span>{visning.per}</span>}
    </span>
  )
}

/**
 * Vem som bär, till höger i en rad: bärarens initial i personfärgen, "Alla delar" med en liten ryggsäck när var och en
 * bär sin del, eller en streckad ring med "?" när ingen bär. I dagvyns rader står ryggsäcken alltid. Hovring säger
 * "Adde bär". Dekoration: raden säger samma sak för skärmläsare.
 */
export function Barare({
  barare,
  utanBarare = false,
  namnFor,
  farger,
  storlek = 'liten',
}: {
  /** De som bär, i turens ordning, och ALLA_DELAR när var och en bär sin del. Visar högst två. */
  barare: readonly string[]
  /** Någon av raderna har ingen som bär. */
  utanBarare?: boolean
  namnFor: (id: string) => string
  farger: ReadonlyMap<string, string>
  storlek?: Storlek
}) {
  const ingen = barare.length === 0 || utanBarare
  const title = [...barare.slice(0, 2).map((id) => (id === ALLA_DELAR ? 'Var och en bär sin del' : `${namnFor(id)} bär`)), ...(ingen ? ['Ingen bär än'] : [])].join(', ')
  return (
    <span aria-hidden title={title} className="flex shrink-0 items-center gap-0.5">
      {(storlek === 'stor' || barare.includes(ALLA_DELAR)) && <Backpack className={cn('shrink-0 text-muted-foreground', storlek === 'liten' ? 'size-3.5' : 'size-4')} />}
      {barare.slice(0, 2).map((id) =>
        id === ALLA_DELAR ? (
          // I rutnätets små rutor står orden på två rader, så att rättens namn får plats.
          <span key={id} className={cn('font-medium text-muted-foreground', storlek === 'liten' ? 'w-min text-center text-[10px] leading-[1.1]' : 'text-xs whitespace-nowrap')}>
            Alla delar
          </span>
        ) : (
          <Initial key={id} namn={namnFor(id)} farg={farger.get(id)} className={CIRKEL[storlek]} />
        ),
      )}
      {ingen && (
        <span className={cn('flex items-center justify-center rounded-full border border-dashed border-muted-foreground text-muted-foreground', CIRKEL[storlek])}>?</span>
      )}
    </span>
  )
}
