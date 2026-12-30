// Turen som en GPX-fil för klockan eller en kartapp: ett spår per dag och en punkt där varje dag slutar. Rena funktioner.
import { arVila, etapprubrik } from '@/moduler/turer/logik/etapper'
import { dagmarken, perioder } from '@/moduler/turer/logik/etappvy'
import { kmLangs, type Dagslinje } from '@/moduler/turer/logik/karta'
import type { Hojdprofil } from '@/moduler/turer/logik/ledhojd'

const xml = (text: string) =>
  text
    // Styrtecken får inte finnas i XML.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const plats = ([lng, lat]: readonly [number, number]) => `lat="${lat.toFixed(5)}" lon="${lng.toFixed(5)}"`

/** Filens namn: turens namn utan å, ä, ö och tecken som inte går i ett filnamn. */
export function gpxFilnamn(turnamn: string): string {
  const kort = turnamn
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
  return `${kort || 'tur'}.gpx`
}

/** Dagarna som har en linje, i ordning. Höjderna följer med för dagar som har en höjdkurva. */
export function skrivGpx(turnamn: string, alla: readonly Dagslinje[], profiler: ReadonlyMap<number, Hojdprofil>): string {
  const linjer = alla.filter((l) => !l.vila && !arVila(l.dag.etapp))
  const namn = (dag: number) => linjer.find((l) => l.dag.dag === dag)?.dag.etapp?.till ?? null
  const rader = ['<?xml version="1.0" encoding="UTF-8"?>', '<gpx version="1.1" creator="MinVandring" xmlns="http://www.topografix.com/GPX/1/1">', '  <metadata>', `    <name>${xml(turnamn)}</name>`]
  // Ledernas linjer är från OpenStreetMap, och licensen ska följa med när de lämnar appen.
  if (linjer.some((l) => l.efterLed)) rader.push('    <copyright author="OpenStreetMap contributors"><license>https://opendatacommons.org/licenses/odbl/1-0/</license></copyright>')
  rader.push('  </metadata>')
  for (const m of dagmarken(alla, linjer[0]?.dag.etapp?.fran ?? null, namn)) {
    const vad = m.dag === 0 ? 'Start' : `${m.dagar.length > 1 ? 'Dagarna' : 'Dag'} ${perioder(m.dagar)}`
    rader.push(`  <wpt ${plats(m.punkt)}><name>${xml(m.text ? `${m.text} (${vad.toLowerCase()})` : vad)}</name></wpt>`)
  }
  for (const { dag, linje, lage, vag } of linjer) {
    const rubrik = etapprubrik(dag.etapp)
    const profil = profiler.get(dag.dag)
    const km = lage?.km ?? vag?.km ?? kmLangs(linje)
    const slut = km[km.length - 1] || 1
    rader.push('  <trk>', `    <name>${xml(`Dag ${dag.dag}${rubrik ? `: ${rubrik}` : ''}`)}</name>`, '    <trkseg>')
    linje.forEach((p, i) => {
      const hojd = profil?.hojder[Math.round((km[i] / slut) * (profil.hojder.length - 1))]
      rader.push(hojd === undefined ? `      <trkpt ${plats(p)}/>` : `      <trkpt ${plats(p)}><ele>${Math.round(hojd)}</ele></trkpt>`)
    })
    rader.push('    </trkseg>', '  </trk>')
  }
  return [...rader, '</gpx>', ''].join('\n')
}
