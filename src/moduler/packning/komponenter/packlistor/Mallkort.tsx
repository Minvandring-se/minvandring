import { formateraVikt } from '@/moduler/utrustning'
import { sakerText, sammanfatta, type Packmall } from '@/moduler/packning/logik/packmallar'
import { Listkort } from './Listkort'

/** En egen packlista som kort: namn, var den kom ifrån, antal saker och vikt. Ett tryck öppnar den. */
export function Mallkort({ mall }: { mall: Packmall }) {
  const s = sammanfatta(mall.packmallrader)
  const fakta = [sakerText(s.saker), s.basvikt_g > 0 ? `Basvikt ${formateraVikt(s.basvikt_g)}` : null, s.gemensamt_g > 0 ? `Gemensamt ${formateraVikt(s.gemensamt_g)}` : null]
  return (
    <Listkort
      till={`/packlistor/${mall.id}`}
      ikon="packlistor"
      namn={mall.namn}
      text={mall.fran_tur_namn ? `Från ${mall.fran_tur_namn}. Bara du ser den.` : 'Bara du ser den.'}
      fakta={fakta.filter((f): f is string => f !== null)}
    />
  )
}
