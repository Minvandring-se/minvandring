import { Printer, Send, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { knappStil } from '@/components/ui/knappStil'
import { useApp } from '@/hooks/useApp'
import { glomTurlistan } from '@/moduler/turer/komponenter/turlistaMinne'
import { Deltagarlista } from '@/moduler/turer/komponenter/Deltagarlista'
import { AttGoraITuren } from '@/moduler/turer/komponenter/AttGoraITuren'
import { EtapperIOversikten } from '@/moduler/turer/komponenter/EtapperIOversikten'
import { MinaPaminnelser } from '@/moduler/turer/komponenter/MinaPaminnelser'
import { DetHarKommer } from '@/moduler/turer/komponenter/DetHarKommer'
import { NastaSteg } from '@/moduler/turer/komponenter/NastaSteg'
import { DatumDialog } from '@/moduler/turer/komponenter/DatumDialog'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { useEtapper } from '@/moduler/turer/hookar/useEtapper'
import { useUppgifter } from '@/moduler/turer/hookar/useUppgifter'
import { etappdagar, etappsumma } from '@/moduler/turer/logik/etapper'
import { lage as turlage, lokaltDatum } from '@/moduler/turer/logik/turlista'
import { minaKvar } from '@/moduler/turer/logik/uppgifter'
import { nastaSteg } from '@/moduler/turer/logik/nastaSteg'
import { DinVikt, GemensamUtrustning, MatPerDag, ViktPerPerson } from '@/moduler/turer/komponenter/OversiktSiffror'
import { KomIhagIOversikten } from '@/moduler/turer/komponenter/KomIhagIOversikten'
import { useTur } from '@/moduler/turer/komponenter/turKontext'
import { KopieraTur } from '@/moduler/turer/komponenter/KopieraTur'
import { TurUppgifter } from '@/moduler/turer/komponenter/TurUppgifter'
import { Button } from '@/components/ui/button'
import { useMatplan, matviktPerDeltagare, dagssummor, matdagar, matstatus } from '@/moduler/mat'
import { usePacklista, utanBarare } from '@/moduler/packning'
import { useProfilbilder } from '@/moduler/konto'
import { gemensamUtrustning, viktPerDeltagare } from '@/moduler/turer/logik/oversikt'
import { arAgare, kanAndra } from '@/moduler/turer/logik/roller'
import { supabase } from '@/lib/supabase'

// Från lg tre kolumner med de breda delarna över två. Innehållet är högst 1200 px brett (AppSkal), så samma
// rutnät räcker även på stora skärmar.
const BRED = 'xl:col-span-2'
const HEL = 'xl:col-span-3'

/**
 * Turens översikt: Nästa steg överst, sedan deltagarna, turens uppgifter, Att göra, etapperna, vikten (din, per
 * person och den gemensamma utrustningen) och maten per dag. Bara turens egna uppgifter, inga exempel. Det som kommer
 * står samlat längst ner under Det här kommer. En kolumn upp till xl, sedan tre.
 */
export function TurOversikt() {
  const navigate = useNavigate()
  const { tur, deltagare, minRoll, mittUserId, setTur, uppdateraDeltagare } = useTur()
  const [raderfel, setRaderfel] = useState(false)
  const { bildUppdaterad } = useApp()
  const bilder = useProfilbilder(deltagare.map((d) => d.user_id), bildUppdaterad)
  const siffror = useSiffror()
  // Ett steg i Nästa steg kan leda till en del av översikten (#att-gora). Sidan rullas dit när översikten är hämtad,
  // så att delarna ovanför inte flyttar den efteråt.
  const { hash, key } = useLocation()
  const hamtad = siffror.steg !== null
  useEffect(() => {
    if (hash === '#att-gora' && hamtad) document.getElementById('att-gora')?.scrollIntoView({ block: 'start' })
  }, [hash, key, hamtad])
  // Välj datum i Nästa steg öppnar en liten ruta med bara datumen (?datum=1).
  const datum = useDetaljParam('datum')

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
      {/* Det gruppen behöver göra härnäst står först, före allt annat i turen. */}
      <NastaSteg steg={siffror.steg} />
      {datum.id && kanAndra(minRoll) && <DatumDialog tur={tur} onSparad={setTur} onStang={datum.stang} />}
      {/* En kolumn upp till xl (1280 px). Med sidomenyn blir högerkolumnen annars för smal vid 1024 px. */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3 xl:items-start">
        {/* Deltagarna får två kolumner på xl, så att namn och roller ryms. Uppgifterna är korta och får en. */}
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
        <div id="turens-uppgifter" className="scroll-mt-4">
          <TurUppgifter key={tur.id} tur={tur} kanAndra={kanAndra(minRoll)} onSparad={setTur} />
        </div>
        <KomIhagIOversikten turId={tur.id} />

        <div id="att-gora" className={`scroll-mt-4 ${BRED}`}>
          <AttGoraITuren
            turId={tur.id}
            deltagare={deltagare}
            mittId={deltagare.find((d) => d.user_id === mittUserId)?.id ?? null}
            kanAndra={kanAndra(minRoll)}
          />
        </div>
        <MinaPaminnelser turId={tur.id} className={BRED} />
        <EtapperIOversikten tur={tur} kanAndra={kanAndra(minRoll)} etapper={siffror.etapper} className={BRED} />
        <DinVikt turId={tur.id} lage={siffror.dinVikt} />
        <MatPerDag turId={tur.id} lage={siffror.mat} className={BRED} />
        <ViktPerPerson lage={siffror.perPerson} />
        <GemensamUtrustning turId={tur.id} lage={siffror.gemensam} namnFor={siffror.namnFor} className={BRED} />
        <DetHarKommer className={HEL} />
      </div>

      <div className="space-y-2 border-t border-border pt-4">
        <div className="flex flex-wrap gap-2">
          {/* Turen som en daterad kopia att skriva ut eller spara som PDF, till exempel för fjället utan täckning. */}
          <Link to={`/tur/${tur.id}/utskrift`} className={knappStil({ variant: 'ghost' })}>
            <Printer className="size-4" aria-hidden />
            Skriv ut eller spara som PDF
          </Link>
          <Link to={`/tur/${tur.id}/fardplan`} className={knappStil({ variant: 'ghost' })}>
            <Send className="size-4" aria-hidden />
            Färdplan till någon hemma
          </Link>
          <KopieraTur tur={tur} />
          {arAgare(minRoll) && (
            <Button variant="ghost" className="text-destructive" onClick={radera}>
              <Trash2 className="size-4" aria-hidden />
              Radera turen
            </Button>
          )}
        </div>
        {raderfel && (
          <p role="alert" className="text-sm text-destructive">
            Det gick inte att radera turen. Kontrollera uppkopplingen och försök igen.
          </p>
        )}
      </div>
    </div>
  )
}

/**
 * Översiktens siffror från packlistan och matplanen, räknade som i packlistan och matplanen. Vikten väntar inte på
 * maten: tills matplanen är hämtad räknas vikten utan mat.
 */
function useSiffror() {
  const { tur, deltagare, mittUserId, minRoll } = useTur()
  const pack = usePacklista(tur.id)
  const mat = useMatplan(tur.id)
  const etapper = useEtapper(tur.id)
  const uppgifter = useUppgifter(tur.id)
  return useMemo(() => {
    const dagar = matdagar(tur.dagar, tur.reservdagar)
    const mittDeltagarId = deltagare.find((d) => d.user_id === mittUserId)?.id ?? null
    const personer = deltagare.filter((d) => d.typ === 'person')
    // Nästa steg väntar tills allt är hämtat, så att inget steg blinkar förbi. Det som inte gick att hämta hoppas över.
    const laddar = [pack.lage, mat.lage, etapper.lage, uppgifter.lage].some((l) => l.lage === 'laddar')
    const steg = laddar
      ? null
      : nastaSteg({
          turId: tur.id,
          avslutad: turlage(tur, lokaltDatum()) === 'tidigare',
          harDatum: !!tur.avresa,
          kanAndra: kanAndra(minRoll),
          personerMedKonto: personer.filter((d) => d.user_id).length,
          personerUtanKonto: personer.filter((d) => !d.user_id).length,
          etapper:
            etapper.lage.lage === 'klar'
              ? (() => {
                  const s = etappsumma(etappdagar(tur.dagar, etapper.lage.etapper))
                  return { antal: s.planerade, obokadeNatter: s.obokade.length }
                })()
              : null,
          packrader: pack.lage.lage === 'klar' ? pack.lage.lista.rader.length : null,
          utanBarare: pack.lage.lage === 'klar' ? utanBarare(pack.lage.lista.rader).map((r) => r.namn) : null,
          mat: mat.lage.lage === 'klar' && dagar.length > 0 ? matstatus(dagar, mat.lage.plan.maltider.filter((m) => mat.lage.lage === 'klar' && mat.lage.plan.ratter.some((r) => r.id === m.ratt_id))) : null,
          minaUppgifter: uppgifter.lage.lage === 'klar' ? minaKvar(uppgifter.lage.uppgifter, mittDeltagarId) : 0,
        })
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
      return { dinVikt: lage, perPerson: lage, gemensam: lage, mat: matlage, namnFor, steg, etapper }
    }
    const matvikt = mat.lage.lage === 'klar' ? matviktPerDeltagare(mat.lage.plan, mat.lage.plan.matdeltagare, dagar) : new Map<string, number>()
    const vikter = viktPerDeltagare(pack.lage.lista.rader, pack.lage.lista.status, deltagare, matvikt)
    const mittId = deltagare.find((d) => d.user_id === mittUserId)?.id
    const perPerson = deltagare
      .filter((d) => d.typ === 'person' || (vikter.get(d.id)?.vikt.start ?? 0) > 0)
      .map((d) => ({ id: d.id, namn: d.id === mittId ? `${d.namn} (du)` : d.namn, startG: vikter.get(d.id)?.vikt.start ?? 0, saknas: vikter.get(d.id)?.vikt.saknas ?? 0 }))
    return {
      dinVikt: { lage: 'klar' as const, data: mittId ? (vikter.get(mittId) ?? null) : null },
      perPerson: { lage: 'klar' as const, data: perPerson },
      gemensam: { lage: 'klar' as const, data: gemensamUtrustning(pack.lage.lista.rader) },
      mat: matlage,
      namnFor,
      steg,
      etapper,
    }
  }, [tur, deltagare, mittUserId, minRoll, pack, mat, etapper, uppgifter])
}
