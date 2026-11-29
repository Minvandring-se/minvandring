import { Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useApp } from '@/hooks/useApp'
import { glomTurlistan } from '@/moduler/turer/komponenter/turlistaMinne'
import { Deltagarlista } from '@/moduler/turer/komponenter/Deltagarlista'
import { AttGoraITuren } from '@/moduler/turer/komponenter/AttGoraITuren'
import { EtapperIOversikten } from '@/moduler/turer/komponenter/EtapperIOversikten'
import { MinaPaminnelser } from '@/moduler/turer/komponenter/MinaPaminnelser'
import {
  DelaOchSpara,
  DeladeKostnader,
  EfterTuren,
  Fardplan,
  KartaOchHojdprofil,
  Omrostning,
  Packlage,
  RedoForAvfard,
  ResanDitOchHem,
  SenasteIGruppen,
} from '@/moduler/turer/komponenter/Exempelsektioner'
import { DinVikt, GemensamUtrustning, MatPerDag, ViktPerPerson } from '@/moduler/turer/komponenter/OversiktSiffror'
import { KomIhagIOversikten } from '@/moduler/turer/komponenter/KomIhagIOversikten'
import { useTur } from '@/moduler/turer/komponenter/turKontext'
import { TurUppgifter } from '@/moduler/turer/komponenter/TurUppgifter'
import { Button } from '@/components/ui/button'
import { useMatplan, matviktPerDeltagare, dagssummor, matdagar } from '@/moduler/mat'
import { usePacklista } from '@/moduler/packning'
import { useProfilbilder } from '@/moduler/konto'
import { gemensamUtrustning, viktPerDeltagare } from '@/moduler/turer/logik/oversikt'
import { arAgare, kanAndra } from '@/moduler/turer/logik/roller'
import { supabase } from '@/lib/supabase'

// Från lg tre kolumner med de breda delarna över två. Innehållet är högst 1200 px brett (AppSkal), så samma
// rutnät räcker även på stora skärmar.
const BRED = 'lg:col-span-2'
const HEL = 'lg:col-span-3'

/**
 * Turens översikt, enligt skissen Dator-v3 och Mobil-v2. Riktiga delar: deltagarna, turens uppgifter, Att göra,
 * etapperna, vikten (din, per person och den gemensamma utrustningen) och maten per dag. Resten visar hur delarna
 * kommer att se ut, med etiketten "Kommer snart" (se Exempelsektioner.tsx).
 * I mobil en kolumn, på dator tre.
 */
export function TurOversikt() {
  const navigate = useNavigate()
  const { tur, deltagare, minRoll, mittUserId, setTur, uppdateraDeltagare } = useTur()
  const [raderfel, setRaderfel] = useState(false)
  const { bildUppdaterad } = useApp()
  const bilder = useProfilbilder(deltagare.map((d) => d.user_id), bildUppdaterad)
  const siffror = useSiffror()

  async function radera() {
    if (!supabase) return
    if (!window.confirm(`Radera ${tur.namn}? Allt i turen försvinner för alla och går inte att få tillbaka.`)) return
    setRaderfel(false)
    const { error } = await supabase.from('turer').delete().eq('id', tur.id)
    if (error) return setRaderfel(true)
    glomTurlistan()
    navigate('/turer', { replace: true, state: { besked: `${tur.namn} är raderad.` } })
  }

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 lg:items-start">
        {/* Deltagarna får två kolumner på lg, så att namn och roller ryms. Uppgifterna är korta och får en. */}
        <div id="deltagare" className={`scroll-mt-4 ${BRED}`}>
          <Deltagarlista
            tur={tur}
            deltagare={deltagare}
            bilder={bilder}
            minRoll={minRoll}
            mittUserId={mittUserId}
            onAndrad={uppdateraDeltagare}
            onLamnat={() => {
              glomTurlistan()
              navigate('/turer', { replace: true })
            }}
          />
        </div>
        <TurUppgifter key={tur.id} tur={tur} kanAndra={kanAndra(minRoll)} onSparad={setTur} />
        <KomIhagIOversikten turId={tur.id} />

        <RedoForAvfard className={BRED} />
        <AttGoraITuren
          turId={tur.id}
          deltagare={deltagare}
          mittId={deltagare.find((d) => d.user_id === mittUserId)?.id ?? null}
          kanAndra={kanAndra(minRoll)}
          className={BRED}
        />
        <MinaPaminnelser turId={tur.id} className={BRED} />
        <ResanDitOchHem />
        <EtapperIOversikten tur={tur} kanAndra={kanAndra(minRoll)} className={BRED} />
        <DinVikt turId={tur.id} lage={siffror.dinVikt} />
        <MatPerDag turId={tur.id} lage={siffror.mat} className={BRED} />
        <ViktPerPerson lage={siffror.perPerson} />
        <GemensamUtrustning turId={tur.id} lage={siffror.gemensam} namnFor={siffror.namnFor} className={BRED} />
        <DeladeKostnader />
        <KartaOchHojdprofil className={BRED} />
        <SenasteIGruppen />
        <Omrostning />
        <Packlage />
        <DelaOchSpara />
        <Fardplan className={HEL} />
        <EfterTuren className={HEL} />
      </div>

      {arAgare(minRoll) && (
        <div className="space-y-2 border-t border-border pt-4">
          <Button variant="ghost" className="text-destructive" onClick={radera}>
            <Trash2 className="size-4" aria-hidden />
            Radera turen
          </Button>
          {raderfel && (
            <p role="alert" className="text-sm text-destructive">
              Det gick inte att radera turen. Kontrollera uppkopplingen och försök igen.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Översiktens siffror från packlistan och matplanen, räknade som i packlistan och matplanen. Vikten väntar inte på
 * maten: tills matplanen är hämtad räknas vikten utan mat.
 */
function useSiffror() {
  const { tur, deltagare, mittUserId } = useTur()
  const pack = usePacklista(tur.id)
  const mat = useMatplan(tur.id)
  return useMemo(() => {
    const dagar = matdagar(tur.dagar, tur.reservdagar)
    const namn = new Map(deltagare.map((d) => [d.id, d.namn]))
    const namnFor = (id: string) => namn.get(id)
    const packfel = { lage: 'fel' as const, laddaOm: () => void pack.laddaOm() }
    const matlage =
      mat.lage.lage === 'klar'
        ? { lage: 'klar' as const, data: dagssummor(mat.lage.plan, dagar, deltagare.filter((d) => d.typ === 'person').map((d) => d.id)) }
        : mat.lage.lage === 'fel'
          ? { lage: 'fel' as const, laddaOm: () => void mat.laddaOm() }
          : { lage: 'laddar' as const }
    if (pack.lage.lage !== 'klar') {
      const lage = pack.lage.lage === 'fel' ? packfel : { lage: 'laddar' as const }
      return { dinVikt: lage, perPerson: lage, gemensam: lage, mat: matlage, namnFor }
    }
    const matvikt = mat.lage.lage === 'klar' ? matviktPerDeltagare(mat.lage.plan, mat.lage.plan.matdeltagare, dagar) : new Map<string, number>()
    const vikter = viktPerDeltagare(pack.lage.lista.rader, pack.lage.lista.status, deltagare, matvikt)
    const mittId = deltagare.find((d) => d.user_id === mittUserId)?.id
    const perPerson = deltagare
      .filter((d) => d.typ === 'person' || (vikter.get(d.id)?.vikt.start ?? 0) > 0)
      .map((d) => ({ id: d.id, namn: d.id === mittId ? `${d.namn} (du)` : d.namn, startG: vikter.get(d.id)?.vikt.start ?? 0 }))
    return {
      dinVikt: { lage: 'klar' as const, data: mittId ? (vikter.get(mittId) ?? null) : null },
      perPerson: { lage: 'klar' as const, data: perPerson },
      gemensam: { lage: 'klar' as const, data: gemensamUtrustning(pack.lage.lista.rader) },
      mat: matlage,
      namnFor,
    }
  }, [tur.dagar, tur.reservdagar, deltagare, mittUserId, pack, mat])
}
