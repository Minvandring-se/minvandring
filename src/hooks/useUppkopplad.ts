import { useEffect, useRef, useSyncExternalStore } from 'react'

function lyssna(l: () => void) {
  window.addEventListener('online', l)
  window.addEventListener('offline', l)
  return () => {
    window.removeEventListener('online', l)
    window.removeEventListener('offline', l)
  }
}

/** Om telefonen säger att den har nät. Kan vara sant fast täckningen är för dålig, men falskt betyder säkert utan nät. */
export function useUppkopplad(): boolean {
  return useSyncExternalStore(
    lyssna,
    () => navigator.onLine,
    () => true,
  )
}

/** Så ofta provar appen igen medan den visar något sparat. */
const PROVA_VAR_MS = 20_000

/** Medan aktiv: försöker igen när nätet kommer tillbaka, när man kommer tillbaka till appen och med jämna mellanrum. */
export function useProvaIgen(aktiv: boolean, prova: () => void) {
  const senaste = useRef(prova)
  useEffect(() => {
    senaste.current = prova
  })
  useEffect(() => {
    if (!aktiv) return
    const kor = () => {
      if (navigator.onLine && document.visibilityState === 'visible') senaste.current()
    }
    window.addEventListener('online', kor)
    document.addEventListener('visibilitychange', kor)
    const timer = window.setInterval(kor, PROVA_VAR_MS)
    return () => {
      window.removeEventListener('online', kor)
      document.removeEventListener('visibilitychange', kor)
      window.clearInterval(timer)
    }
  }, [aktiv])
}

/** Hämtar igen när man kommer tillbaka till appen eller får nät. Telefonen tar inte emot andras ändringar medan den vilar. */
export function useHamtaIgen(hamta: () => void, aktiv = true) {
  useEffect(() => {
    if (!aktiv) return
    const kor = () => {
      if (navigator.onLine && document.visibilityState === 'visible') hamta()
    }
    window.addEventListener('online', kor)
    document.addEventListener('visibilitychange', kor)
    return () => {
      window.removeEventListener('online', kor)
      document.removeEventListener('visibilitychange', kor)
    }
  }, [hamta, aktiv])
}
