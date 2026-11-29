import { textdelar } from '@/moduler/mat/logik/torkasjalv'

/**
 * Text med fetstil. Länkarna till källorna i texten visas som vanlig text: matdelen länkar inte bort, och källorna står
 * på sidan Källor.
 */
export function Torktext({ text }: { text: string }) {
  return (
    <>
      {textdelar(text).map((d, i) => (d.typ === 'fet' ? <strong key={i}>{d.text}</strong> : <span key={i}>{d.text}</span>))}
    </>
  )
}
