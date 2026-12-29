import type { ComponentProps } from 'react'
import { SakFormular } from '@/moduler/utrustning/komponenter/SakFormular'
import { Panel } from '@/components/ui/panel'

/**
 * Formuläret för en sak i förrådet i en panel, i samma skal som de andra panelerna: rubriken överst, fälten i
 * innehållet och Spara i foten. Krysset stänger, så det finns ingen Avbryt. Används för Skapa egen produkt, Lägg i Mitt
 * förråd och Ändra saken.
 */
export function SakPanel({ rubrik, onStang, ...formular }: { rubrik: string; onStang: () => void } & Omit<ComponentProps<typeof SakFormular>, 'ram'>) {
  return (
    <SakFormular
      {...formular}
      ram={(falt, spara, vakt) => (
        <Panel {...vakt} etikett={rubrik} rubrik={<h2 className="text-2xl">{rubrik}</h2>} onStang={onStang} fot={spara}>
          {falt}
        </Panel>
      )}
    />
  )
}
