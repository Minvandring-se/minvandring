import { useId, useState, type FormEvent } from 'react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { Avbockning } from '@/components/ui/avbockning'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { Segmentval } from '@/components/ui/segmentval'
import { usePanelvakt } from '@/hooks/useUtkast'
import { lasMinne } from '@/lib/utkast'
import { laggTillLardomar } from '@/moduler/komihag'
import { statusKarta, usePacklista } from '@/moduler/packning'
import { useTur } from '@/moduler/turer/komponenter/turKontext'
import { INGA_SVAR, MATSVAR, sakerJagHade, SVAR_MAX, svarSomLardomar, type Efterfragor } from '@/moduler/turer/logik/efterTuren'

/** Så många saker visas innan man trycker på Visa alla. De tyngsta står först. */
const VISAS = 10

/** De tre frågorna efter turen. Alla är frivilliga, och svaren sparas som ens egna lärdomar. */
export function EfterTurenPanel({ onSparat, onStang }: { onSparat: () => void; onStang: () => void }) {
  const id = useId()
  const { tur, deltagare, mittUserId, sparad } = useTur()
  const { lage, laddaOm } = usePacklista(tur.id, mittUserId, sparad !== null)
  const minnesnyckel = `efter-turen:${tur.id}`
  const [svar, setSvar] = useState<Efterfragor>(() => lasMinne<Efterfragor>(minnesnyckel) ?? INGA_SVAR)
  const [visaAlla, setVisaAlla] = useState(false)
  const [fel, setFel] = useState<string | null>(null)
  const [sparar, setSparar] = useState(false)
  const lardomar = svarSomLardomar(svar)
  const vakt = usePanelvakt(minnesnyckel, lardomar.length > 0, svar)

  const mittId = deltagare.find((d) => d.user_id === mittUserId)?.id ?? null
  const saker = lage.lage === 'klar' && mittId ? sakerJagHade(lage.lista.rader, statusKarta(lage.lista.status), mittId) : []
  // Det man har bockat i syns alltid, också när listan är hopfälld.
  const synliga = visaAlla ? saker : saker.filter((s, i) => i < VISAS || svar.anvandeInte.includes(s))

  function andra(nytt: Partial<Efterfragor>) {
    setSvar((s) => ({ ...s, ...nytt }))
    setFel(null)
  }

  async function spara(e: FormEvent) {
    e.preventDefault()
    if (lardomar.length === 0) return setFel('Svara på minst en fråga först.')
    setSparar(true)
    const ok = await laggTillLardomar(tur.id, lardomar)
    setSparar(false)
    if (!ok) return setFel('Det gick inte att spara svaren. Kontrollera uppkopplingen och försök igen.')
    vakt.onSlang()
    onSparat()
    onStang()
  }

  return (
    <Panel
      {...vakt}
      etikett="Frågor efter turen"
      rubrik={<h2 className="text-2xl break-words">Hur gick det på {tur.namn}?</h2>}
      onStang={onStang}
      fot={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="submit" form={`${id}-formular`} disabled={sparar} className="w-full sm:w-auto">
            {sparar ? 'Sparar …' : 'Spara svaren'}
          </Button>
          {fel && (
            <p role="alert" className="text-sm text-destructive">
              {fel}
            </p>
          )}
        </div>
      }
    >
      <form id={`${id}-formular`} onSubmit={spara} noValidate className="space-y-7">
        <p className="text-sm text-muted-foreground">Hoppa över det du inte vill svara på. Bara du ser svaren.</p>
        <fieldset className="space-y-2">
          <legend className="font-semibold">Vad använde du aldrig?</legend>
          {lage.lage === 'laddar' && (
            <Laddar text="Hämtar din packlista" className="space-y-2">
              <Skelett className="h-11" />
              <Skelett className="h-11" />
            </Laddar>
          )}
          {lage.lage === 'fel' && <Laddfel vad="din packlista" onForsokIgen={laddaOm} />}
          {lage.lage === 'klar' && saker.length === 0 && <p className="text-sm text-muted-foreground">Du hade inget i turens packlista.</p>}
          {saker.length > 0 && (
            <ul className="divide-y divide-border border-y border-border">
              {synliga.map((s) => (
                <li key={s}>
                  <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md px-1 py-2 transition-colors hover:bg-muted">
                    <Avbockning
                      checked={svar.anvandeInte.includes(s)}
                      onChange={(e) => andra({ anvandeInte: e.target.checked ? [...svar.anvandeInte, s] : svar.anvandeInte.filter((x) => x !== s) })}
                    />
                    <span className="min-w-0 break-words">{s}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {synliga.length < saker.length && (
            <Button type="button" variant="ghost" onClick={() => setVisaAlla(true)}>
              Visa alla {saker.length} saker
            </Button>
          )}
        </fieldset>
        <div className="space-y-2">
          <label htmlFor={`${id}-saknade`} className="block font-semibold">
            Vad saknade du?
          </label>
          <Input id={`${id}-saknade`} value={svar.saknade} maxLength={SVAR_MAX} placeholder="Till exempel myggnät och tofflor" onChange={(e) => andra({ saknade: e.target.value })} />
        </div>
        <div className="space-y-2">
          <p id={`${id}-mat`} className="font-semibold">
            Räckte maten och gasen?
          </p>
          <Segmentval aria-labelledby={`${id}-mat`} segment={MATSVAR} vald={svar.mat} onValj={(mat) => andra({ mat })} />
          <label htmlFor={`${id}-matkommentar`} className="block pt-1 text-sm font-medium">
            Något att komma ihåg? (frivilligt)
          </label>
          <Input id={`${id}-matkommentar`} value={svar.matkommentar} maxLength={SVAR_MAX} placeholder="Till exempel en extra gaspatron" onChange={(e) => andra({ matkommentar: e.target.value })} />
        </div>
      </form>
    </Panel>
  )
}
