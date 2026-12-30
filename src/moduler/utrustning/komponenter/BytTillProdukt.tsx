import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { ProduktSok } from '@/moduler/utrustning/komponenter/ProduktSok'
import { arKategori, arUnderkategori, katalogvikt } from '@/moduler/utrustning/logik/forrad'
import { sakMedProdukt, startsokning } from '@/moduler/utrustning/logik/produktmatch'
import { supabase } from '@/lib/supabase'
import type { Forradssak, Produkt } from '@/lib/typer'

/**
 * Välj märke och modell till en egen sak i förrådet. Man ser vad som byts innan det sparas, eftersom det egna namnet och
 * de egna egenskaperna ersätts av katalogens.
 */
export function BytTillProdukt({ sak, forrad, onKlar, onStang }: { sak: Forradssak; forrad: readonly Forradssak[]; onKlar: () => void; onStang: () => void }) {
  const [vald, setVald] = useState<{ produkt: Produkt; storlek: string | null } | null>(null)
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState(false)
  const ny = vald && sakMedProdukt(sak, vald.produkt, vald.storlek)

  async function spara() {
    if (!supabase || !ny) return
    setSparar(true)
    setFel(false)
    const { data, error } = await supabase.from('forradssaker').update(ny).eq('id', sak.id).select('id')
    setSparar(false)
    if (error || !data?.length) return setFel(true)
    onKlar()
  }

  return (
    <Panel
      etikett="Välj märke och modell"
      rubrik={<h2 className="text-2xl">Välj märke och modell</h2>}
      onStang={onStang}
      fot={
        ny && (
          <Button className="w-full" disabled={sparar} onClick={() => void spara()}>
            {sparar ? 'Sparar …' : 'Spara'}
          </Button>
        )
      }
    >
      {vald && ny ? (
        <div className="space-y-4">
          <Button variant="ghost" className="-ml-3" disabled={sparar} onClick={() => setVald(null)}>
            <ArrowLeft className="size-4" aria-hidden />
            Välj en annan
          </Button>
          <div className="space-y-1">
            <p className="text-sm break-words text-muted-foreground">{sak.namn} blir</p>
            <p className="font-heading text-xl font-semibold break-words">{ny.namn}</p>
            {(vald.produkt.version || ny.storlek) && <p>{[vald.produkt.version, ny.storlek && `Storlek ${ny.storlek}`].filter(Boolean).join(' · ')}</p>}
          </div>
          <p className="text-sm">
            {sak.vikt_g !== null ? `Din vikt ${katalogvikt(sak.vikt_g)} är kvar. Katalogen: ${katalogvikt(vald.produkt.packvikt_g)}.` : `Vikt från katalogen: ${katalogvikt(vald.produkt.packvikt_g)}.`}
          </p>
          <p className="text-sm text-muted-foreground">Uppgifterna hämtas från katalogen och ersätter namnet och egenskaperna du har skrivit. Antalet och din anteckning är kvar.</p>
          {fel && (
            <p role="alert" className="text-sm text-destructive">
              Det gick inte att spara. Kontrollera uppkopplingen och försök igen.
            </p>
          )}
        </div>
      ) : (
        <ProduktSok
          startText={startsokning(sak.namn, sak.underkategori ?? '')}
          startKategori={arKategori(sak.kategori) ? sak.kategori : undefined}
          startUnderkategori={arUnderkategori(sak.kategori, sak.underkategori) ? sak.underkategori : undefined}
          finnsRedan={new Set(forrad.flatMap((s) => (s.produkt_id ? [s.produkt_id] : [])))}
          forrad={forrad}
          onValjProdukt={(produkt, storlek) => setVald({ produkt, storlek })}
        />
      )}
    </Panel>
  )
}
