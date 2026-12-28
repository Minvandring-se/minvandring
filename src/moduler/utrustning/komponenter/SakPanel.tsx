import type { ComponentProps } from 'react'
import { SakFormular } from '@/moduler/utrustning/komponenter/SakFormular'
import { Panel } from '@/components/ui/panel'

/**
 * Formuläret för en sak i förrådet i en panel, i samma skal som de andra panelerna: rubriken överst, fälten i
 * innehållet och Spara i foten. Krysset stänger, så det finns ingen Avbryt. Används för Skapa egen produkt och Lägg i Mitt
 * förråd. Att ändra en sak sker fortfarande i listan.
 */
export function SakPanel({ rubrik, onStang, ...formular }: { rubrik: string; onStang: () => void } & Omit<ComponentProps<typeof SakFormular>, 'ram'>) {
  return (
    <SakFormular
      {...formular}
      ram={(falt, spara) => (
        <Panel etikett={rubrik} rubrik={<h2 className="text-2xl">{rubrik}</h2>} onStang={onStang} fot={spara}>
          {falt}
        </Panel>
      )}
    />
  )
}
