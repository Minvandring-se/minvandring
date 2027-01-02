import type { IkonNamn } from '@/components/ikoner/Ikon'
import { PLATSSORTER, type Lagertyp, type Platssort } from '@/moduler/turer/logik/kartlager'

/** Ikonen för varje lager, på kartan och i valen under den. */
export const LAGERIKONER: Record<Lagertyp, IkonNamn> = {
  leder: 'ledkryss',
  stugor: 'hem',
  parkering: 'parkering',
  hallplats: 'buss',
  vagar: 'bilvag',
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

/** Ikonen för en plats. Tåg, buss och båt är samma lager men har var sin. */
export const platsikon = (sort: Platssort): IkonNamn => (sort === 'tag' || sort === 'bat' ? sort : LAGERIKONER[PLATSSORTER[sort].lager])
