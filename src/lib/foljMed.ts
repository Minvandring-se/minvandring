/**
 * Fälten i ett formulär när uppgifterna under det ändras, till exempel av någon annan i turen. Det man själv har ändrat
 * står kvar, och resten följer med till det nya. fore är uppgifterna som formuläret visade, nu är de nya.
 */
export function foljMed<T extends object>(falt: T, fore: T, nu: T): T {
  const ut = { ...falt }
  for (const k of Object.keys(nu) as (keyof T)[]) if (falt[k] === fore[k]) ut[k] = nu[k]
  return ut
}

/** Om två uppsättningar fält har samma värden. */
export function sammaFalt<T extends object>(a: T, b: T): boolean {
  return (Object.keys(b) as (keyof T)[]).every((k) => a[k] === b[k])
}
