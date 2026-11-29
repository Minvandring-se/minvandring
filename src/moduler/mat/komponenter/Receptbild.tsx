import { kategoribildKlass, RECEPTBILD } from '@/lib/kategoribilder'
import { STORA_RECEPTBILDER } from '@/moduler/mat/logik/receptbilderstora'
import type { Receptkatalogrecept } from '@/lib/typer'
import { cn } from '@/lib/utils'

// Bilderna görs med npm run receptbilder och ligger i public/recept/.
const STORLEKAR = {
  kort: { bredder: [600, 1200], sizes: '(min-width: 1280px) 400px, (min-width: 640px) 50vw, 100vw' },
  vy: { bredder: [900, 1800], sizes: '(min-width: 768px) 768px, 100vw' },
  stor: { bredder: [600, 1200], sizes: '40vw' },
} as const

const fil = (id: string, typ: 'kort' | 'vy' | 'stor', bredd: number) => `/recept/${id}-${typ}-${bredd}.webp`
const srcSet = (id: string, typ: 'kort' | 'vy' | 'stor') => STORLEKAR[typ].bredder.map((b) => `${fil(id, typ, b)} ${b}w`).join(', ')

/**
 * Bilden till ett av MinVandrings recept, på receptkortet (kort), överst i receptvyn (vy) eller i den stora vyn (stor).
 * I kortbilden (600 × 288) ligger motivet i den övre delen och nederkanten är tom, så kortet visar bilden från överkanten
 * i en ruta som är 5:2 (kortets bildKlass): inget klipps upptill och den tomma nederkanten skärs bort. Receptvyn är 5:2
 * som bilden och visar hela. Den stora vyn har bilden i en hög kolumn från lg: där används den höga bilden
 * (<id>-stor, 2:3) när den finns, hel (object-contain) och centrerad på receptytan (bg-receptyta, samma färg som
 * bildens kant), så att den aldrig beskärs och ingen kant syns. Annars den breda. Under lg är det samma ark som förut,
 * med den breda.
 * Recept utan bild visar Astras receptbild på en platta.
 */
export function Receptbild({ recept, typ, className }: { recept: Pick<Receptkatalogrecept, 'id' | 'namn' | 'bild'>; typ: 'kort' | 'vy' | 'stor'; className?: string }) {
  if (!recept.bild)
    return (
      <span className={cn('block bg-muted', className)}>
        {RECEPTBILD && (
          <img
            src={`/katalog/${RECEPTBILD}-960.webp`}
            srcSet={`/katalog/${RECEPTBILD}-480.webp 480w, /katalog/${RECEPTBILD}-960.webp 960w`}
            sizes={STORLEKAR[typ].sizes}
            alt=""
            loading={typ === 'kort' ? 'lazy' : 'eager'}
            decoding="async"
            className={cn('size-full object-cover', kategoribildKlass(RECEPTBILD))}
          />
        )}
      </span>
    )
  const bas = typ === 'stor' ? 'vy' : typ
  const hog = typ === 'stor' && STORA_RECEPTBILDER.has(recept.id)
  const img = (
    <img
      src={fil(recept.id, bas, STORLEKAR[bas].bredder[0])}
      srcSet={srcSet(recept.id, bas)}
      sizes={STORLEKAR[bas].sizes}
      alt={recept.namn}
      loading={typ === 'kort' ? 'lazy' : 'eager'}
      decoding="async"
      className={cn('object-cover', typ === 'kort' ? 'object-top' : 'object-center', hog && 'lg:bg-receptyta lg:object-contain', className)}
    />
  )
  if (!hog) return img
  return (
    <picture>
      <source media="(min-width: 64rem)" srcSet={srcSet(recept.id, 'stor')} sizes={STORLEKAR.stor.sizes} />
      {img}
    </picture>
  )
}
