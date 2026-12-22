/**
 * Samlar många anrop tätt efter varandra till ett: kor körs när det varit lugnt i vantaMs, men senast efter hogstMs.
 * Används när Realtime skickar en ändring i taget och varje ändring annars skulle hämta allt igen.
 */
export function samla(kor: () => void, vantaMs = 500, hogstMs = 3000): { anropa: () => void; avbryt: () => void } {
  let timer: ReturnType<typeof setTimeout> | undefined
  let forsta: number | null = null

  function avbryt() {
    clearTimeout(timer)
    forsta = null
  }

  function anropa() {
    const nu = Date.now()
    forsta ??= nu
    clearTimeout(timer)
    timer = setTimeout(
      () => {
        forsta = null
        kor()
      },
      Math.max(0, Math.min(vantaMs, forsta + hogstMs - nu)),
    )
  }

  return { anropa, avbryt }
}
