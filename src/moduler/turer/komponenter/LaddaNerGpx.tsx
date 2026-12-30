import { Download } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { gpxFilnamn, skrivGpx } from '@/moduler/turer/logik/gpxfil'
import type { Dagslinje } from '@/moduler/turer/logik/karta'
import type { Hojdprofil } from '@/moduler/turer/logik/ledhojd'

const TYP = 'application/gpx+xml'

/**
 * Turen som GPX-fil. I mobilen öppnas delningen när den går, så att filen kan skickas direkt till en kartapp eller
 * klockans app, och annars laddas den ner.
 */
export function LaddaNerGpx({ turnamn, linjer, profiler }: { turnamn: string; linjer: readonly Dagslinje[]; profiler: ReadonlyMap<number, Hojdprofil> }) {
  const [fel, setFel] = useState(false)
  async function ladda() {
    setFel(false)
    try {
      const fil = new File([skrivGpx(turnamn, linjer, profiler)], gpxFilnamn(turnamn), { type: TYP })
      if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [fil] })) {
        try {
          await navigator.share({ files: [fil] })
          return
        } catch (e) {
          // Stänger man delningen är det inget fel. Nekas den laddas filen ner i stället.
          if (e instanceof DOMException && e.name === 'AbortError') return
        }
      }
      const adress = URL.createObjectURL(fil)
      const a = document.createElement('a')
      a.href = adress
      a.download = fil.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(adress), 60_000)
    } catch {
      setFel(true)
    }
  }
  return (
    <>
      <Button variant="outline" onClick={ladda}>
        <Download className="size-4" aria-hidden />
        Ladda ner GPX
      </Button>
      {fel && (
        <p role="alert" className="w-full font-semibold text-accent-strong">
          Filen gick inte att göra. Försök igen.
        </p>
      )}
    </>
  )
}
