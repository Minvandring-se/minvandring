import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * Skriv ut bara innehållet i detaljvyn: en kopia av det som har data-utskrift läggs i #utskrift, och utskriftsstilen i
 * index.css döljer allt annat (appens ram, slöjan, bilden, foten och knapparna). Kopian tas bort när utskriften är klar.
 */
function skrivUtInnehall(fran: HTMLElement | null) {
  const innehall = fran?.closest('dialog')?.querySelector('[data-utskrift]')
  if (!innehall) return
  document.getElementById('utskrift')?.remove()
  const utskrift = document.createElement('div')
  utskrift.id = 'utskrift'
  utskrift.innerHTML = innehall.innerHTML
  document.body.append(utskrift)
  document.documentElement.classList.add('skriver-ut')
  const stada = () => {
    utskrift.remove()
    document.documentElement.classList.remove('skriver-ut')
    window.removeEventListener('afterprint', stada)
  }
  window.addEventListener('afterprint', stada)
  window.print()
}

/** Knappen Skriv ut med kant, för en detaljvy. Skriver ut bara vyns innehåll. */
export function SkrivUt() {
  return (
    <Button variant="outline" onClick={(e) => skrivUtInnehall(e.currentTarget)}>
      <Printer className="size-4" aria-hidden />
      Skriv ut
    </Button>
  )
}
