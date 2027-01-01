// Stugan och tältet på 3D-kartan, som trianglar: läge, normal och färg för varje hörn. Ungefär en enhet stora, och
// står på marken vid -0,5.
type Trea = readonly [number, number, number]

function modell(rita: (yta: (horn: readonly Trea[], farg: Trea) => void) => void): Float32Array {
  const ut: number[] = []
  rita((horn, farg) => {
    const [a, b, c] = horn
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const normal = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
    for (let i = 1; i < horn.length - 1; i++) for (const q of [horn[0], horn[i], horn[i + 1]]) ut.push(...q, ...normal, ...farg)
  })
  return new Float32Array(ut)
}

const MARKEN = -0.5
const ROD: Trea = [0.66, 0.2, 0.15]
const TAK: Trea = [0.16, 0.2, 0.25]
const VIT: Trea = [0.98, 0.97, 0.93]
const LJUS: Trea = [1, 0.84, 0.45]
const DUK: Trea = [0.9, 0.5, 0.27]
const DUK_MORK: Trea = [0.6, 0.25, 0.12]

/** En röd stuga med sadeltak och ljus i fönstren. */
export const STUGA = modell((yta) => {
  const [X, Z, VAGG, NOCK] = [0.62, 0.42, 0.5, 0.95]
  for (const t of [1, -1]) {
    const [x, z] = [X * t, Z * t]
    yta([[-x, MARKEN, z], [x, MARKEN, z], [x, VAGG, z], [-x, VAGG, z]], ROD)
    yta([[x, MARKEN, z], [x, MARKEN, -z], [x, VAGG, -z], [x, NOCK, 0], [x, VAGG, z]], ROD)
    yta([[x * 1.02, 0.12, 0.15 * t], [x * 1.02, 0.12, -0.15 * t], [x * 1.02, 0.42, -0.15 * t], [x * 1.02, 0.42, 0.15 * t]], LJUS)
    yta([[-0.78 * t, 0.4, 0.56 * t], [0.78 * t, 0.4, 0.56 * t], [0.78 * t, NOCK + 0.05, 0], [-0.78 * t, NOCK + 0.05, 0]], TAK)
    for (const f of [-0.34, 0.34]) yta([[(f - 0.11) * t, 0.08, z * 1.03], [(f + 0.11) * t, 0.08, z * 1.03], [(f + 0.11) * t, 0.34, z * 1.03], [(f - 0.11) * t, 0.34, z * 1.03]], LJUS)
    yta([[-0.1 * t, MARKEN, z * 1.03], [0.1 * t, MARKEN, z * 1.03], [0.1 * t, 0.34, z * 1.03], [-0.1 * t, 0.34, z * 1.03]], VIT)
  }
})

/** Ett rostfärgat tält med öppning i båda ändarna. */
export const TALT = modell((yta) => {
  const [X, Z, NOCK] = [0.78, 0.55, 0.62]
  for (const t of [1, -1]) {
    const [x, z] = [X * t, Z * t]
    yta([[-x, MARKEN, z], [x, MARKEN, z], [x * 0.5, NOCK, 0], [-x * 0.5, NOCK, 0]], DUK)
    yta([[x, MARKEN, z], [x, MARKEN, -z], [x * 0.5, NOCK, 0]], DUK_MORK)
    yta([[x * 1.01, MARKEN, 0.2 * t], [x * 1.01, MARKEN, -0.2 * t], [x * 0.72, 0.2, 0]], TAK)
  }
})
