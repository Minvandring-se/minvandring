import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { Sidflikar } from '@/components/app/Sidflikar'
import { SidRubrik } from '@/components/app/SidRubrik'
import { TomtLage } from '@/components/app/TomtLage'
import { LardomFormular } from '@/moduler/komihag/komponenter/LardomFormular'
import { Lardomsrad } from '@/moduler/komihag/komponenter/Lardomsrad'
import { Sektion } from '@/components/ui/sektion'
import { useLardomar } from '@/moduler/komihag/hookar/useLardomar'
import { useApp } from '@/hooks/useApp'
import { useSidtitel } from '@/hooks/useSidtitel'
import { perAmne } from '@/moduler/komihag/logik/lardomar'

/** Kom ihåg till nästa tur: alla dina lärdomar, sorterade efter ämne. Bara du ser dem. */
export function KomIhag() {
  useSidtitel('Kom ihåg till nästa tur')
  const { anvandarId } = useApp()
  const { lage, laddaOm } = useLardomar()

  return (
    <div className="space-y-6">
      <Sidflikar sida="turer" />
      <SidRubrik
        rubrik="Kom ihåg till nästa tur"
        text="Det du har lärt dig på dina turer, sorterat efter ämne. Bara du ser det, och det visas i dina nästa turer under Anteckningar."
      />
      <Sektion rubrik="Ny lärdom">
        <LardomFormular anvandarId={anvandarId} turId={null} onSparad={laddaOm} />
      </Sektion>
      {lage.lage === 'laddar' && (
        <Laddar text="Hämtar lärdomarna">
          <Skelett className="h-32 rounded-ruta" />
        </Laddar>
      )}
      {lage.lage === 'fel' && <Laddfel vad="lärdomarna" onForsokIgen={laddaOm} />}
      {lage.lage === 'klar' &&
        (lage.lardomar.length === 0 ? (
          <TomtLage kompakt rubrik="Inga lärdomar än" text="Skriv ner det du vill göra annorlunda nästa gång, här eller under Anteckningar i en tur." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {perAmne(lage.lardomar).map((g) => (
              <Sektion key={g.amne} rubrik={g.etikett} rubrikniva={2}>
                <ul className="divide-y divide-border">
                  {g.lardomar.map((l) => (
                    <Lardomsrad key={l.id} lardom={l} visa="tur" onAndrad={laddaOm} />
                  ))}
                </ul>
              </Sektion>
            ))}
          </div>
        ))}
    </div>
  )
}
