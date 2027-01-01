import { useState } from 'react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { ProduktSok } from '@/moduler/utrustning/komponenter/ProduktSok'
import { SakPanel } from '@/moduler/utrustning/komponenter/SakPanel'
import { arKategori, arUnderkategori, type Forval } from '@/moduler/utrustning/logik/forrad'
import type { Forradssak } from '@/lib/typer'

/**
 * Välj en ny sak till något som väntar på en, till exempel en rad i turens packlista: sök i katalogen i radens kategori,
 * eller skriv in saken själv. Saken läggs i förrådet och skickas direkt vidare med onVald.
 */
export function ValjSak({
  rubrik,
  kategori,
  underkategori,
  forrad,
  onVald,
  aterfokus,
  onStang,
}: {
  rubrik: string
  kategori: string
  underkategori: string | null
  forrad: readonly Forradssak[]
  /** Tar emot saken i förrådet. Falskt när den inte gick att spara, och då kan man försöka igen. */
  onVald: (sakId: string) => Promise<boolean>
  /** Vart fokus går när panelen stängs. */
  aterfokus?: () => HTMLElement | null
  onStang: () => void
}) {
  const [egen, setEgen] = useState<Forval | null>(null)
  // Saken som valdes. Den ligger redan i förrådet, så ett nytt försök får aldrig lägga dit den en gång till.
  const [vald, setVald] = useState<{ sakId: string; fel: boolean } | null>(null)

  async function valj(sakId: string) {
    setVald({ sakId, fel: false })
    if (!(await onVald(sakId))) setVald({ sakId, fel: true })
  }

  if (egen && !vald) return <SakPanel rubrik="Skapa egen produkt" forval={egen} onStang={onStang} onKlar={(sakId) => (sakId ? void valj(sakId) : onStang())} />

  return (
    <Panel etikett={rubrik} rubrik={<h2 className="text-2xl break-words">{rubrik}</h2>} aterfokus={aterfokus} onStang={onStang}>
      {vald?.fel ? (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-destructive">
            Saken ligger i ditt förråd, men sparades inte på raden. Kontrollera uppkopplingen och försök igen.
          </p>
          <Button onClick={() => void valj(vald.sakId)}>Försök igen</Button>
        </div>
      ) : vald ? (
        <Laddar text="Sparar ditt val" className="space-y-2">
          <Skelett className="h-14 rounded-lg" />
        </Laddar>
      ) : (
        <ProduktSok
          startKategori={arKategori(kategori) ? kategori : undefined}
          startUnderkategori={arUnderkategori(kategori, underkategori) ? underkategori : undefined}
          finnsRedan={new Set(forrad.flatMap((s) => (s.produkt_id ? [s.produkt_id] : [])))}
          forrad={forrad}
          onTillagd={(sakId) => void valj(sakId)}
          onValjBefintlig={(produktId) => {
            const sak = forrad.find((s) => s.produkt_id === produktId)
            if (sak) void valj(sak.id)
          }}
          onEgen={(namn, k, u) => setEgen({ namn, kategori: k, underkategori: u })}
        />
      )}
    </Panel>
  )
}
