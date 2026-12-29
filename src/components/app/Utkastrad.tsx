import { Button } from '@/components/ui/button'

/** Raden under ett textfält vars text ligger på telefonen tills den är sparad (useUtkast). */
export function Utkastrad({ onTom }: { onTom?: () => void }) {
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3">
      <p className="text-sm text-muted-foreground">Utkastet är sparat på telefonen.</p>
      {onTom && (
        <Button type="button" variant="ghost" className="-mr-3 px-3" onClick={onTom}>
          Töm
        </Button>
      )}
    </div>
  )
}
