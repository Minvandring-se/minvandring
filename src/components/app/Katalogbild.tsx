import { kategoribildKlass } from '@/lib/kategoribilder'
import { cn } from '@/lib/utils'


/**
 * Bilden överst i detaljvyn för en sak i katalogerna (public/katalog/<namn>-480.webp och -960.webp), som fyller sin
 * ruta. Astras kategoribilder (kort/) är genomskinliga och ligger på detaljvyns platta. Dekor, eftersom namnet står i
 * rubriken.
 */
export function Katalogbild({ namn, className }: { namn: string; className?: string }) {
  return (
    <img
      src={`/katalog/${namn}-960.webp`}
      srcSet={`/katalog/${namn}-480.webp 480w, /katalog/${namn}-960.webp 960w`}
      sizes="(min-width: 768px) 560px, 100vw"
      alt=""
      className={cn('absolute inset-0 size-full object-cover', kategoribildKlass(namn), className)}
    />
  )
}
