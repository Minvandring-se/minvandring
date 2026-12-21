/** Vikt i gram, eller i kilo från 1000 g: "850 g", "1 kg", "1,25 kg". */
export function formateraVikt(g: number): string {
  if (g < 1000) return `${Math.round(g)} g`
  const kg = (g / 1000).toFixed(2).replace(/\.?0+$/, '')
  return `${kg.replace('.', ',')} kg`
}
