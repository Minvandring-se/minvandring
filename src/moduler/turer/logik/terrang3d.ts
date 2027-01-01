// Höjderna, vattnet och ljuset i kartrutorna till Visa i 3D. Rena funktioner som körs i bakgrunden när kartan öppnas.

/** Så många gånger högre än i verkligheten är bergen. Annars ser fjället platt ut från håll. */
export const HOJNING = 1.5

export interface Terrang3D {
  /** Meter över havet, rad för rad från nordväst. */
  hojder: Float32Array<ArrayBuffer>
  /** 0 är land och 255 är vatten. */
  vatten: Uint8Array<ArrayBuffer>
}

/** Hela tal som är sparade som skillnaden mot det grannarna säger: först den låga byten för alla, sedan den höga. */
export function packaUppSkillnader(bytes: Uint8Array, bredd: number, hojd: number): Int32Array {
  const antal = bredd * hojd
  const rutor = new Int32Array(antal)
  for (let y = 0, i = 0; y < hojd; y++) {
    for (let x = 0; x < bredd; x++, i++) {
      const z = bytes[i] | (bytes[antal + i] << 8)
      const skillnad = (z >>> 1) ^ -(z & 1)
      const gissning = x && y ? rutor[i - 1] + rutor[i - bredd] - rutor[i - bredd - 1] : x ? rutor[i - 1] : y ? rutor[i - bredd] : 0
      rutor[i] = gissning + skillnad
    }
  }
  return rutor
}

/** Höjderna och vattnet ur en ruta, när den är uppackad ur gzip. Höjderna är i halvmeter. */
export function packaUppTerrang(bytes: Uint8Array, bredd: number, hojd: number): Terrang3D {
  const antal = bredd * hojd
  if (bytes.length !== antal * 3) throw new Error('Kartrutan har fel storlek')
  const hojder = Float32Array.from(packaUppSkillnader(bytes, bredd, hojd), (v) => v / 2)
  return { hojder, vatten: new Uint8Array(bytes.subarray(antal * 2)) }
}

/**
 * Ljuset på varje ruta, från nordväst som på vanliga kartor, i rött, och vattnet i grönt. breddKm och hojdKm är måtten på
 * hela ytan.
 */
export function ljusbild({ hojder: h, vatten: v }: Terrang3D, w: number, rader: number, breddKm: number, hojdKm: number): Uint8Array<ArrayBuffer> {
  const ut = new Uint8Array(w * rader * 4)
  const [dx, dz] = [(2000 * breddKm) / w / HOJNING, (2000 * hojdKm) / rader / HOJNING]
  for (let y = 0, i = 0; y < rader; y++) {
    const [upp, ner] = [y ? -w : 0, y < rader - 1 ? w : 0]
    for (let x = 0; x < w; x++, i++) {
      const nx = (h[x ? i - 1 : i] - h[x < w - 1 ? i + 1 : i]) / dx
      const nz = (h[i + upp] - h[i + ner]) / dz
      ut[i * 4] = Math.min(1, Math.max(0, (nx * -0.58 + 0.62 + nz * -0.53) / Math.sqrt(nx * nx + 1 + nz * nz))) * 255
      ut[i * 4 + 1] = v[i]
      ut[i * 4 + 3] = 255
    }
  }
  return ut
}

/** En fil att hämta och var den hamnar i fönstret, i fönstrets egna bildpunkter. */
export interface Rutfil {
  adress: string
  x: number
  y: number
  bredd: number
  hojd: number
}

/** En yta i grader, [väst, syd, öst, nord], och hur många höjdvärden den har. */
export interface Yta {
  bredd: number
  hojd: number
  ram: [number, number, number, number]
}

/** Höjderna i en yta ur en grövre, för rutor som inte finns i den skarpa. */
export function urGrovre(f: Yta, grov: Yta & Terrang3D): Terrang3D {
  const hojder = new Float32Array(f.bredd * f.hojd)
  const vatten = new Uint8Array(f.bredd * f.hojd)
  const [v, , , n] = f.ram
  const [dx, dy] = [(f.ram[2] - v) / f.bredd, (n - f.ram[1]) / f.hojd]
  const [gx, gy] = [grov.bredd / (grov.ram[2] - grov.ram[0]), grov.hojd / (grov.ram[3] - grov.ram[1])]
  for (let y = 0, i = 0; y < f.hojd; y++) {
    const b = Math.min(Math.max((grov.ram[3] - n + (y + 0.5) * dy) * gy - 0.5, 0), grov.hojd - 1.001)
    for (let x = 0; x < f.bredd; x++, i++) {
      const a = Math.min(Math.max((v + (x + 0.5) * dx - grov.ram[0]) * gx - 0.5, 0), grov.bredd - 1.001)
      const [p, q, k] = [a % 1, b % 1, Math.floor(b) * grov.bredd + Math.floor(a)]
      const blanda = (t: Float32Array | Uint8Array) => (t[k] * (1 - p) + t[k + 1] * p) * (1 - q) + (t[k + grov.bredd] * (1 - p) + t[k + grov.bredd + 1] * p) * q
      hojder[i] = blanda(grov.hojder)
      vatten[i] = blanda(grov.vatten)
    }
  }
  return { hojder, vatten }
}

/** Sätter ihop rutorna till hela ytan. Där det inte finns någon ruta används den grövre terrängen, och utan en sådan är det hav. */
export function sattIhop(f: Yta, rutor: readonly (Rutfil & { bytes: Uint8Array })[], grov?: Yta & Terrang3D): Terrang3D {
  const tackt = rutor.reduce((s, r) => s + Math.max(0, Math.min(r.x + r.bredd, f.bredd) - Math.max(r.x, 0)) * Math.max(0, Math.min(r.y + r.hojd, f.hojd) - Math.max(r.y, 0)), 0)
  const { hojder, vatten } = grov && tackt < f.bredd * f.hojd ? urGrovre(f, grov) : { hojder: new Float32Array(f.bredd * f.hojd), vatten: new Uint8Array(f.bredd * f.hojd).fill(255) }
  for (const r of rutor) {
    const t = packaUppTerrang(r.bytes, r.bredd, r.hojd)
    const [fran, till] = [Math.max(0, -r.x), Math.min(r.bredd, f.bredd - r.x)]
    for (let y = Math.max(0, -r.y); y < Math.min(r.hojd, f.hojd - r.y); y++) {
      const [rad, mal] = [y * r.bredd, (y + r.y) * f.bredd + r.x + fran]
      hojder.set(t.hojder.subarray(rad + fran, rad + till), mal)
      vatten.set(t.vatten.subarray(rad + fran, rad + till), mal)
    }
  }
  return { hojder, vatten }
}
