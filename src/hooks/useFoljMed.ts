import { useState, type Dispatch, type SetStateAction } from 'react'
import { foljMed, sammaFalt } from '@/lib/foljMed'

/**
 * Fälten i ett formulär för något som andra i turen kan ändra under tiden. Kommer nya uppgifter står det man har
 * skrivit kvar, och de andra fälten följer med (foljMed).
 */
export function useFoljMed<T extends object>(nu: T): [T, Dispatch<SetStateAction<T>>] {
  const [fore, setFore] = useState(nu)
  const [falt, setFalt] = useState(nu)
  if (sammaFalt(fore, nu)) return [falt, setFalt]
  const nya = foljMed(falt, fore, nu)
  setFore(nu)
  setFalt(nya)
  return [nya, setFalt]
}
