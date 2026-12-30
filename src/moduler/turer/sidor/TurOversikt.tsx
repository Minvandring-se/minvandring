import { Printer, Send, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { knappStil } from '@/components/ui/knappStil'
import { useApp } from '@/hooks/useApp'
import { glomTurlistan } from '@/moduler/turer/komponenter/turlistaMinne'
import { Deltagarlista } from '@/moduler/turer/komponenter/Deltagarlista'
import { AttGoraITuren } from '@/moduler/turer/komponenter/AttGoraITuren'
import { EfterTuren } from '@/moduler/turer/komponenter/EfterTuren'
import { EtapperIOversikten } from '@/moduler/turer/komponenter/EtapperIOversikten'
import { OversiktKarta } from '@/moduler/turer/komponenter/OversiktKarta'
import { MinaPaminnelser } from '@/moduler/turer/komponenter/MinaPaminnelser'
import { DetHarKommer } from '@/moduler/turer/komponenter/DetHarKommer'
import { Omrostningar } from '@/moduler/turer/komponenter/Omrostningar'
import { NastaSteg } from '@/moduler/turer/komponenter/NastaSteg'
import { useEtapper } from '@/moduler/turer/hookar/useEtapper'
import { useUppgifter } from '@/moduler/turer/hookar/useUppgifter'
import { etappdagar, etappsumma } from '@/moduler/turer/logik/etapper'
import { lage as turlage, lokaltDatum } from '@/moduler/turer/logik/turlista'
import { minaKvar } from '@/moduler/turer/logik/uppgifter'
import { arPackvecka, nastaSteg } from '@/moduler/turer/logik/nastaSteg'
import { MatIKorthet } from '@/moduler/turer/komponenter/MatIKorthet'
import { DinVikt, GemensamUtrustning, ViktPerPerson } from '@/moduler/turer/komponenter/OversiktSiffror'
import { KomIhagIOversikten } from '@/moduler/turer/komponenter/KomIhagIOversikten'
import { useTur } from '@/moduler/turer/komponenter/turKontext'
import { KopieraTur } from '@/moduler/turer/komponenter/KopieraTur'
import { Button } from '@/components/ui/button'
import { useMatplan, matIOversikten, matviktPerDeltagare, matdagar, matstatus } from '@/moduler/mat'
import { packat, privataVikter, statusKarta, useAlltidMed, useAlltidMedITur, usePacklista, utanBarare, type Matbord } from '@/moduler/packning'
import { useProfilbilder } from '@/moduler/konto'
import { gemensamUtrustning, viktPerDeltagare } from '@/moduler/turer/logik/oversikt'
import { arAgare, kanAndra } from '@/moduler/turer/logik/roller'
import { dagarFran } from '@/lib/datum'
import { supabase } from '@/lib/supabase'

// Från xl två staplar: de breda delarna över två kolumner och de smala i den tredje. Under xl är staplarna bara
// grupperingar (contents), och delarna står i en kolumn i ordningen från order-klasserna. Innehållet är högst 1200 px
// brett (AppSkal), så samma rutnät räcker även på stora skärmar.
const VANSTER = 'contents xl:col-span-2 xl:flex xl:flex-col xl:gap-5'
const HOGER = 'contents xl:flex xl:flex-col xl:gap-5'

/** En del i översikten med sin plats i mobil. En del som inte visar något tar ingen plats. */
function Del({ ordning, children }: { ordning: string; children: ReactNode }) {
  return <div className={`${ordning} empty:hidden xl:order-none`}>{children}</div>
}

/**
 * Turens översikt: de tre frågorna när turen är slut, Nästa steg, sedan kartan och maten i korthet, deltagarna, Kom ihåg, omröstningarna, Att göra, etapperna (när de inte syns på kartan), och vikten (din, per
 * person och den gemensamma utrustningen). Bara turens egna uppgifter, inga exempel. Det som kommer
 * står samlat längst ner under Det här kommer. En kolumn upp till xl, sedan två staplar.
 */
export function TurOversikt() {
  const navigate = useNavigate()
  const { tur, deltagare, minRoll, mittUserId, uppdateraDeltagare } = useTur()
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
      <EfterTuren />
      {/* Det gruppen behöver göra härnäst står först, före allt annat i turen. */}
      <NastaSteg steg={siffror.steg} />
      <OversiktKarta tur={tur} etapper={siffror.etapper} />
      <MatIKorthet turId={tur.id} avresa={tur.avresa} kanAndra={kanAndra(minRoll)} lage={siffror.mat} />
      {/* En kolumn upp till xl (1280 px), med delarna i ordningen order-1 till order-10. Från xl två staplar: de breda
          delarna till vänster och de smala till höger, så att det aldrig blir hål när en del saknas eller är kort. */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3 xl:items-start">
        <div className={VANSTER}>
          {/* Deltagarna får två kolumner på xl, så att namn och roller ryms. */}
          <div id="deltagare" className="order-1 scroll-mt-4 xl:order-none">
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
          {/* Samma plats som Att göra i mobil, strax före. */}
          <Del ordning="order-3">
            <Omrostningar rullaDit={hash === '#omrostningar' && hamtad} />
          </Del>
          <div id="att-gora" className="order-3 scroll-mt-4 xl:order-none">
            <AttGoraITuren
              turId={tur.id}
              deltagare={deltagare}
              mittId={deltagare.find((d) => d.user_id === mittUserId)?.id ?? null}
              kanAndra={kanAndra(minRoll)}
            />
          </div>
          <Del ordning="order-4">
            <MinaPaminnelser turId={tur.id} />
          </Del>
          <Del ordning="order-5">
            <EtapperIOversikten tur={tur} kanAndra={kanAndra(minRoll)} etapper={siffror.etapper} />
          </Del>
          <Del ordning="order-9">
            <GemensamUtrustning turId={tur.id} lage={siffror.gemensam} namnFor={siffror.namnFor} />
          </Del>
        </div>
        <div className={HOGER}>
          <Del ordning="order-2">
            <KomIhagIOversikten turId={tur.id} />
          </Del>
          <Del ordning="order-6">
            <DinVikt turId={tur.id} lage={siffror.dinVikt} gransKg={deltagare.find((d) => d.user_id === mittUserId)?.max_barvikt_kg ?? null} matnot={siffror.matnot} />
          </Del>
          <Del ordning="order-8">
            <ViktPerPerson lage={siffror.perPerson} matnot={siffror.matnot} />
          </Del>
        </div>
        <DetHarKommer className="order-10 xl:order-none xl:col-span-3" />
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
  const pack = usePacklista(tur.id, mittUserId)
  const mat = useMatplan(tur.id)
  const mittDeltagare = deltagare.find((d) => d.user_id === mittUserId)?.id ?? null
  const alltidMed = useAlltidMed()
  const alltidMedITur = useAlltidMedITur(tur.id, mittDeltagare)
  const etapper = useEtapper(tur.id)
  const uppgifter = useUppgifter(tur.id)
  return useMemo(() => {
    const dagar = matdagar(tur.dagar, tur.reservdagar)
    const mittDeltagarId = deltagare.find((d) => d.user_id === mittUserId)?.id ?? null
    const personer = deltagare.filter((d) => d.typ === 'person')
    // Nästa steg väntar tills allt är hämtat, så att inget steg blinkar förbi. Det som inte gick att hämta hoppas över.
    // Alltid med behövs bara i packveckan, när packningen står bland stegen.
    const idag = lokaltDatum()
    const packvecka = arPackvecka(tur.avresa, idag) && mittDeltagarId !== null
    const laddar = [pack.lage, mat.lage, etapper.lage, uppgifter.lage, ...(packvecka ? [alltidMed.lage, alltidMedITur.lage] : [])].some((l) => l.lage === 'laddar')
    const minPackning = () => {
      if (!packvecka || pack.lage.lage !== 'klar') return null
      const lista = packat(pack.lage.lista.rader, statusKarta(pack.lage.lista.status), { id: mittDeltagarId, typ: 'person' })
      // Som i Packa räknas ens egna saker i Alltid med. Gick de inte att hämta räknas bara packlistan.
      if (alltidMed.lage.lage !== 'klar' || alltidMedITur.lage.lage !== 'klar') return lista
      return { packat: lista.packat + alltidMedITur.lage.data.packade.size, totalt: lista.totalt + alltidMed.lage.data.length }
    }
    const personIds = personer.map((d) => d.id)
    // Samma räkning som på fliken Mat: en måltid är planerad när alla som deltar har mat i den.
    const plan = mat.lage.lage === 'klar' ? mat.lage.plan : null
    const matlaget = plan && dagar.length > 0 ? matstatus(dagar, plan.maltider.filter((m) => plan.ratter.some((r) => r.id === m.ratt_id)), { atare: plan.atare, personer: personIds }) : null
    const steg = laddar
      ? null
      : nastaSteg({
          turId: tur.id,
          avslutad: turlage(tur, idag) === 'tidigare',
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
          mat: matlaget,
          minaUppgifter: uppgifter.lage.lage === 'klar' ? minaKvar(uppgifter.lage.uppgifter, mittDeltagarId) : 0,
          dagarKvar: tur.avresa ? dagarFran(idag, tur.avresa) : null,
          packning: minPackning(),
        })
    const namn = new Map(deltagare.map((d) => [d.id, d.namn]))
    const namnFor = (id: string) => namn.get(id)
    const packfel = { lage: 'fel' as const, laddaOm: () => void pack.laddaOm() }
    const matlage =
      plan
        ? { lage: 'klar' as const, data: { dagar: matIOversikten(plan, dagar, personIds), status: matlaget ?? matstatus(dagar, []) } }
        : mat.lage.lage === 'fel'
          ? { lage: 'fel' as const, laddaOm: () => void mat.laddaOm() }
          : { lage: 'laddar' as const }
    if (pack.lage.lage !== 'klar') {
      const lage = pack.lage.lage === 'fel' ? packfel : { lage: 'laddar' as const }
      return { matnot: null, dinVikt: lage, perPerson: lage, gemensam: lage, mat: matlage, namnFor, steg, etapper }
    }
    const matvikt = mat.lage.lage === 'klar' ? matviktPerDeltagare(mat.lage.plan, mat.lage.plan.matdeltagare, dagar) : new Map<string, Matbord>()
    const mittId = deltagare.find((d) => d.user_id === mittUserId)?.id
    const privat = privataVikter(alltidMedITur.lage.lage === 'klar' ? alltidMedITur.lage.data.summor : new Map(), mittId ?? null, alltidMed.lage.lage === 'klar' ? alltidMed.lage.data : null)
    const vikter = viktPerDeltagare(pack.lage.lista.rader, pack.lage.lista.status, deltagare, matvikt, privat)
    const perPerson = deltagare
      .filter((d) => d.typ === 'person' || (vikter.get(d.id)?.vikt.start ?? 0) > 0)
      .map((d) => ({ id: d.id, namn: d.id === mittId ? `${d.namn} (du)` : d.namn, startG: vikter.get(d.id)?.vikt.start ?? 0, saknas: vikter.get(d.id)?.vikt.saknas ?? 0, andelG: vikter.get(d.id)?.vikt.matAndel ?? 0, gransKg: d.max_barvikt_kg }))
    return {
      matnot: mat.lage.lage === 'klar' ? null : mat.lage.lage === 'fel' ? 'Maten är inte med, den gick inte att hämta.' : 'Maten är inte med än, den hämtas.',
      dinVikt: { lage: 'klar' as const, data: mittId ? (vikter.get(mittId) ?? null) : null },
      perPerson: { lage: 'klar' as const, data: perPerson },
      gemensam: { lage: 'klar' as const, data: gemensamUtrustning(pack.lage.lista.rader) },
      mat: matlage,
      namnFor,
      steg,
      etapper,
    }
  }, [tur, deltagare, mittUserId, minRoll, pack, mat, etapper, uppgifter, alltidMed.lage, alltidMedITur.lage])
}
