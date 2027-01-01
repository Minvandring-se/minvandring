import { useId, useState } from 'react'
import { Split } from 'lucide-react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Select } from '@/components/ui/select'
import type { Delbar } from '@/moduler/turer/hookar/useBytStuga'
import { useDelaDag } from '@/moduler/turer/hookar/useDelaDag'
import { Foljder, type SparaTurandring } from '@/moduler/turer/komponenter/Vistelse'
import { LANG_DAG_KM, type Delning } from '@/moduler/turer/logik/bytstuga'
import { kmFran, kmText, nyDag, type Etappdag } from '@/moduler/turer/logik/etapper'
import type { Dagslinje } from '@/moduler/turer/logik/karta'
import type { Tur } from '@/lib/typer'

const avrundad = (km: number) => kmText(Math.round(km * 10) / 10).replace(' ', '\u00a0')

/** Välj stugan på vägen där man sover, och se de två dagarna och vad som händer med resten av turen. */
export function Delningsval({ delbar, tur, dagar, knapp, sparar, onSpara, onAvbryt }: { delbar: Delbar; tur: Tur; dagar: readonly Etappdag[]; knapp: (ort: string) => string; sparar: boolean; onSpara: (delning: Delning) => void; /** I en egen ruta: huvudknapp med Avbryt bredvid. */ onAvbryt?: () => void }) {
  const id = useId()
  const [valt, setValt] = useState(0)
  const delning = delbar.val[valt] ?? delbar.val[0]
  const andring = delbar.andring(delning)
  if (!andring) return null
  const { plats, forst, sedan } = delning
  const antal = dagar.filter((d) => !d.efterTuren).length
  return (
    <div className="space-y-3 text-pretty">
      {delbar.val.length > 1 && (
        <div className="space-y-1">
          <label htmlFor={id} className="block font-medium">
            Sov på vägen i
          </label>
          <Select id={id} value={valt} onChange={(e) => setValt(Number(e.target.value))}>
            {delbar.val.map((d, i) => (
              <option key={d.plats.punkt.join()} value={i}>
                {d.plats.ort}, {avrundad(d.forst.langd)} + {avrundad(d.sedan.langd)}
              </option>
            ))}
          </Select>
        </div>
      )}
      <p>
        {delbar.val.length > 1 ? 'Då går ni' : `Sov i ${plats.ort} på vägen. Då går ni`} {avrundad(forst.langd)} dag {delbar.dag} och {avrundad(sedan.langd)} dag {delbar.dag + 1}.
      </p>
      <Foljder tur={tur} dagar={antal} nya={andring.dagar} bokningar={andring.bokningar} flyttas={delbar.dag < antal} />
      <div className="flex flex-wrap gap-2">
        <Button variant={onAvbryt ? undefined : 'outline'} disabled={sparar} onClick={() => onSpara(delning)}>
          {knapp(plats.ort)}
        </Button>
        {onAvbryt && (
          <Button variant="outline" disabled={sparar} onClick={onAvbryt}>
            Avbryt
          </Button>
        )}
      </div>
    </div>
  )
}

/** Delar en lång dag i två, med natten i en stuga på vägen. Visas bara på långa dagar som följer en led. */
export function DelaDag({ dagar, linje, tur, onSpara }: { dagar: readonly Etappdag[]; linje: Dagslinje | undefined; tur: Tur; onSpara: SparaTurandring }) {
  const [oppen, setOppen] = useState(false)
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState<string | null>(null)
  const lage = useDelaDag(dagar, oppen && linje ? linje : null)
  const etapp = linje?.dag.etapp
  if (!linje?.efterLed || !etapp || linje.dag.efterTuren || (kmFran(etapp.km) ?? 0) <= LANG_DAG_KM || !nyDag(dagar)) return null
  const { dag } = linje.dag
  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setFel(null)
          setOppen(true)
        }}
      >
        <Split className="size-4" aria-hidden />
        Dela upp dagen
      </Button>
      {oppen && (
        <Dialog etikett={`Dela upp dag ${dag}`} onStang={() => setOppen(false)} className="w-[min(100%-2rem,28rem)]">
          <div className="space-y-4 rounded-yta bg-card p-5">
            <h2 className="text-xl">Dela upp dag {dag}</h2>
            {lage.lage === 'laddar' && (
              <Laddar text="Letar efter stugor på vägen">
                <Skelett className="h-24 rounded-ruta" />
              </Laddar>
            )}
            {lage.lage === 'fel' && <p role="status">Det gick inte att hämta stugorna. Kontrollera uppkopplingen och försök igen.</p>}
            {lage.lage === 'klar' && lage.delbar.val.length === 0 && <p role="status">Vi hittar ingen stuga på vägen som delar dagen bra.</p>}
            {lage.lage === 'klar' && lage.delbar.val.length > 0 && (
              <Delningsval
                delbar={lage.delbar}
                tur={tur}
                dagar={dagar}
                sparar={sparar}
                onAvbryt={() => setOppen(false)}
                knapp={(ort) => (sparar ? 'Sparar …' : `Sov i ${ort}`)}
                onSpara={async (d) => {
                  const andring = lage.delbar.andring(d)
                  if (!andring) return
                  setSparar(true)
                  setFel(null)
                  const svar = await onSpara(andring, `Dag ${dag} är delad. Ni sover i ${d.plats.ort}.`)
                  setSparar(false)
                  setFel(svar)
                  if (svar === null) setOppen(false)
                }}
              />
            )}
            {fel && (
              <p role="alert" className="font-semibold text-accent-strong">
                {fel}
              </p>
            )}
            {!(lage.lage === 'klar' && lage.delbar.val.length > 0) && (
              <Button variant="outline" onClick={() => setOppen(false)}>
                Stäng
              </Button>
            )}
          </div>
        </Dialog>
      )}
    </>
  )
}
