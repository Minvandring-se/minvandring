import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'

const LANGT_MS = 480

/** Ett långt tryck på en knapp, till exempel för att börja markera. Det korta trycket efter räknas då inte. */
export function useLangtryck(aktiv: boolean, onLangt: () => void) {
  const timer = useRef<number | undefined>(undefined)
  const langt = useRef(false)
  const pekskarm = useRef(false)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const avbryt = () => window.clearTimeout(timer.current)
  return {
    onPointerDown: (e: PointerEvent) => {
      avbryt()
      langt.current = false
      pekskarm.current = e.pointerType !== 'mouse'
      if (!aktiv || e.button !== 0) return
      timer.current = window.setTimeout(() => {
        langt.current = true
        onLangt()
      }, LANGT_MS)
    },
    onPointerUp: avbryt,
    // Skrollar man avbryter webbläsaren trycket.
    onPointerCancel: avbryt,
    onPointerLeave: avbryt,
    // Telefonens egen meny vid ett långt tryck. Högerklick med musen lämnas i fred.
    onContextMenu: (e: MouseEvent) => {
      if (pekskarm.current) e.preventDefault()
    },
    onClickCapture: (e: MouseEvent) => {
      if (!langt.current) return
      langt.current = false
      e.preventDefault()
      e.stopPropagation()
    },
  }
}
