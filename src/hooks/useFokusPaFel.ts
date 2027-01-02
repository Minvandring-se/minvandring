import { useEffect } from 'react'

/**
 * Sparar man ett formulär med ett fält som saknas eller är fel flyttas fokus till det första av dem, så att man ser
 * vad som ska rättas. Gäller alla formulär som märker sina fel med aria-invalid. Används en gång, i appens ram.
 */
export function useFokusPaFel() {
  useEffect(() => {
    const vidSubmit = (e: Event) => {
      const formular = e.target
      if (!(formular instanceof HTMLFormElement)) return
      // Formuläret märker sina fel när det sparas, så fälten läses av när sidan har ritats om.
      requestAnimationFrame(() => formular.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
    }
    document.addEventListener('submit', vidSubmit, true)
    return () => document.removeEventListener('submit', vidSubmit, true)
  }, [])
}
