import { useEffect, useRef, type KeyboardEvent } from 'react'

/**
 * Fokus för ett formulär som öppnas i sidan i stället för knappen som öppnade det (till exempel Ändra uppgifter).
 * Knappen finns inte medan formuläret visas, så webbläsaren tappar fokus när formuläret stängs. När oppen går från ett
 * värde till null eller false får det som hitta svarar fokus, oftast knappen som nu visas igen. hitta får det som var
 * öppet, så att en lista med flera rader hittar rätt knapp.
 */
export function useFokusTillbaka<T>(oppen: T | null | false, hitta: (forra: T) => HTMLElement | null | undefined) {
  const forra = useRef(oppen)
  const senasteHitta = useRef(hitta)
  useEffect(() => {
    senasteHitta.current = hitta
  })
  useEffect(() => {
    const f = forra.current
    forra.current = oppen
    if (f !== null && f !== false && (oppen === null || oppen === false)) senasteHitta.current(f)?.focus()
  }, [oppen])
}

/**
 * Escape i ett formulär i sidan gör samma sak som Avbryt. Ett fält som själv använder Escape (till exempel en lista
 * med förslag som stängs) markerar händelsen med preventDefault, och då händer inget mer.
 */
export function avbrytMedEscape(onAvbryt: () => void) {
  return (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return
    e.preventDefault()
    onAvbryt()
  }
}
