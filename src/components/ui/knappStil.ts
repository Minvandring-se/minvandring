import { cva } from 'class-variance-authority'

/**
 * Knappens utseende. Används av Button och av länkar som ska se ut som knappar:
 * `<Link className={knappStil({ variant: 'outline' })}>`. Alla storlekar är minst 44 px höga.
 * Högst en fylld knapp per del (default, eller ljus på den mörkblåa ytan). Det andra valet har kant, länkar är understrukna.
 */
export const knappStil = cva(
  'inline-flex items-center justify-center gap-2 rounded-knapp font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        outline: 'border-[1.5px] border-kontroll bg-transparent hover:bg-muted',
        /** Tar bort något. Aldrig fylld, och man får alltid en fråga först. */
        'ta-bort': 'border-[1.5px] border-destructive text-destructive hover:bg-destructive/10',
        ghost: 'hover:bg-muted',
        /** Den fyllda knappen på den mörkblåa ytan (yta-stark). */
        ljus: 'bg-yta-stark-foreground font-semibold text-yta-stark hover:bg-yta-stark-muted focus-visible:outline-yta-stark-foreground',
        /** Hjortron på den mörkblåa ytan, för det som lägger till något (Ny tur på Hem). Sparsamt. */
        hjortron: 'bg-hjortron font-semibold text-yta-stark hover:bg-hjortron/90 focus-visible:outline-yta-stark-foreground',
        /** Knapp med kant på den mörkblåa ytan. */
        'kant-stark': 'border border-yta-stark-muted/60 text-yta-stark-muted hover:bg-yta-stark-linje/40 hover:text-yta-stark-foreground focus-visible:outline-yta-stark-foreground',
      },
      size: {
        default: 'h-11 px-5 text-[0.9375rem]',
        lg: 'h-13 px-6 text-lg',
        /** Kvadratisk knapp med bara en ikon. Kräver aria-label. */
        ikon: 'size-11 shrink-0',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

const fokusring = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/**
 * En knapp med bara en ikon (kryss, pilar, stjärna, plus och minus, papperskorg): rund, 44 px och med hovring och
 * fokus. Kräver aria-label. Används av IkonKnapp och av länkar med bara en ikon: `<Link className={ikonKnappStil()}>`.
 * - vanlig: på en vanlig yta.
 * - paBild: ovanpå en bild, som krysset i detaljvyn och knapparna i turens huvud.
 * - mork: på den mörkblåa ytan (yta-stark).
 */
export const ikonKnappStil = cva(
  `inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors ${fokusring} disabled:pointer-events-none disabled:opacity-50`,
  {
    variants: {
      yta: {
        vanlig: 'text-muted-foreground hover:bg-muted hover:text-foreground',
        paBild: 'bg-card/90 text-foreground shadow-soft hover:bg-muted',
        mork: 'text-yta-stark-muted hover:bg-yta-stark-linje/40 hover:text-yta-stark-foreground focus-visible:outline-yta-stark-foreground',
      },
    },
    defaultVariants: { yta: 'vanlig' },
  },
)

/** En understruken länk eller textknapp som står för sig själv (Till Sparade listor, Visa receptet). Byter färg vid hovring. */
export const textlankStil = `inline-flex min-h-11 items-center gap-1.5 font-bold text-primary underline decoration-[1.5px] underline-offset-4 transition-colors hover:text-primary-hover ${fokusring}`

/** En textknapp med pil, utan understrykning (Visa alla, Tillbaka till …). Får understrykning och en annan färg vid hovring. */
export const textknappStil = `inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 transition-colors hover:text-primary-hover hover:underline ${fokusring}`
