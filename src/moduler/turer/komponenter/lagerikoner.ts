import type { IkonNamn } from '@/components/ikoner/Ikon'
import type { Lagertyp } from '@/moduler/turer/logik/kartlager'

/** Ikonen för varje lager, på kartan och i valen under den. */
export const LAGERIKONER: Record<Lagertyp, IkonNamn> = {
  leder: 'ledkryss',
  stugor: 'hem',
  vindskydd: 'vindskydd',
  talt: 'talt',
  vatten: 'droppe',
  eld: 'lagereld',
  rast: 'rastplats',
  topp: 'fjall',
  utsikt: 'utsikt',
  vad: 'back',
  toalett: 'toalett',
}
