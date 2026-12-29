import { hojdText, type Hojdprofil } from '@/moduler/turer/logik/ledhojd'
import { TAL } from '@/moduler/turer/komponenter/etappstil'
import { cn } from '@/lib/utils'

/** Hur mycket det går upp och ner, bredvid sträckan. */
export function Hojdmeter({ profil }: { profil: Hojdprofil }) {
  return (['upp', 'ner'] as const).map((k) => (
    <p key={k} className="whitespace-nowrap">
      <span className="sr-only">ungefär </span>
      <span className={cn(TAL, 'text-2xl')}>{hojdText(profil[k])}</span> <span className="text-muted-foreground">{k}</span>
    </p>
  ))
}
