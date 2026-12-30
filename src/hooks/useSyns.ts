import { useEffect, useRef, useState } from 'react'

/**
 * Sant från första gången elementet syns i bild, för det som fylls eller växer en gång när man kommer dit (staplarna och
 * maten i översikten). Utan IntersectionObserver är det sant direkt, så att inget står tomt.
 */
export function useSyns<T extends HTMLElement>(andel = 0.35) {
  const ref = useRef<T>(null)
  const [syns, setSyns] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = ref.current
    if (!el || syns) return
    const vakt = new IntersectionObserver(
      ([post]) => {
        if (post.isIntersecting) setSyns(true)
      },
      { threshold: andel },
    )
    vakt.observe(el)
    return () => vakt.disconnect()
  }, [syns, andel])
  return [ref, syns] as const
}
