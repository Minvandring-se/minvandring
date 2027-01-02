import { Kategoriikon } from '@/moduler/utrustning/komponenter/Kategoriikon'
import type { KategoriNyckel } from '@/moduler/utrustning/logik/forrad'
import type { Bildval, ZonNyckel } from '@/moduler/utrustning/logik/zoner'
import { cn } from '@/lib/utils'

/** Kategoriikonen för zonerna som har en som passar. */
const LANAD: Partial<Record<ZonNyckel, KategoriNyckel>> = { overkropp: 'klader', ovriga_klader: 'klader', fotter: 'skor', ryggsackar: 'packning' }

/** Fyllda former för resten, samma plagg som vandraren har på sig. */
const FORMER: Partial<Record<ZonNyckel, string>> = {
  huvud: 'M12 2.5a1.8 1.8 0 0 1 1.5 2.8c3.6.7 5.7 3.6 5.7 7.700H4.800c0-4.1 2.1-7 5.7-7.700A1.8 1.8 0 0 1 12 2.500ZM4.5 14.500h15a1.5 1.5 0 0 1 1.5 1.500v2.500a1.5 1.5 0 0 1-1.5 1.500h-15A1.5 1.5 0 0 1 3 18.500V16a1.5 1.5 0 0 1 1.5-1.500Z',
  hander: 'M8 17.500h9V21a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1ZM8 16v-1.800l-3.4-3.700a1.7 1.7 0 0 1 2.4-2.400L8 9V6.500a4.5 4.5 0 0 1 9 0V16Z',
  ben: 'M6.5 2h11l2 18.800a1 1 0 0 1-1 1.200h-3.800a1 1 0 0 1-1-.9L12 9.500l-1.7 11.600a1 1 0 0 1-1 .9H5.500a1 1 0 0 1-1-1.200Z',
  packpasar: 'M9 2h6l1.2 1.500L15 6c3.2 1.8 5 5.2 5 9 0 4.5-2.8 7-8 7s-8-2.5-8-7c0-3.8 1.8-7.2 5-9L7.8 3.500Z',
}

/** Ikonen för ett val i kategorimenyn: kategorins egen, eller plagget för en zon på kroppen. Dekor, eftersom namnet står bredvid. */
export function Zonikon({ val, storlek = 20, className }: { val: Bildval; storlek?: number; className?: string }) {
  const kategori = 'kategori' in val ? val.kategori : LANAD[val.zon]
  if (kategori) return <Kategoriikon kategori={kategori} storlek={storlek} className={className} />
  return (
    <svg viewBox="0 0 24 24" width={storlek} height={storlek} aria-hidden focusable="false" className={cn('shrink-0 fill-current text-primary', className)}>
      <path d={'zon' in val ? FORMER[val.zon] : undefined} />
    </svg>
  )
}
