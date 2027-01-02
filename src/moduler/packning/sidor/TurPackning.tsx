import { ListFilter, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Angrarad } from '@/components/app/Angrarad'
import { Kvittorad } from '@/components/app/Kvittorad'
import { Laddfel } from '@/components/app/Laddfel'
import { SparatNotis } from '@/components/app/SparatNotis'
import { Gasbehov } from '@/moduler/packning/komponenter/Gasbehov'
import { Gruppbehov } from '@/moduler/packning/komponenter/Gruppbehov'
import { MinLista } from '@/moduler/packning/komponenter/MinLista'
import { LaggTillFranMall } from '@/moduler/packning/komponenter/LaggTillFranMall'
import { LaggTillUtrustning } from '@/moduler/packning/komponenter/LaggTillUtrustning'
import type { Merrad } from '@/moduler/packning/komponenter/Merrader'
import { Packlistval } from '@/moduler/packning/komponenter/Packlistval'
import { PackaVy } from '@/moduler/packning/komponenter/PackaVy'
import { PlaneraVy, type Packpanel } from '@/moduler/packning/komponenter/PlaneraVy'
import { useProvaIgen, useUppkopplad } from '@/hooks/useUppkopplad'
import { useAlltidMed, useAlltidMedITur } from '@/moduler/packning/hookar/useAlltidMed'
import { hamtaKoppling, hamtaTurfraga, useKoppling } from '@/moduler/packning/hookar/kopplingar'
import type { Turfraga } from '@/moduler/packning/logik/sakensTurer'
import { useBockar } from '@/moduler/packning/hookar/useBockar'
import { alltidMedNyckel, antalAndringar, arBockad, bockfelText, medBockar } from '@/moduler/packning/logik/bockar'
import { dagsAttPacka, LAGE_PARAM, lagesrad, lasPacklage, packaText, sparaPacklage, valtLage, type Packningslage } from '@/moduler/packning/logik/packlage'
import { gasIPacklistan, gaslage } from '@/moduler/packning/logik/gaslage'
import { kanLamnas } from '@/moduler/packning/logik/viktgrans'
import { privataVikter } from '@/moduler/packning/logik/alltidMed'
import { UppdateraTurer } from '@/moduler/packning/komponenter/UppdateraTurer'
import { UppdateratFranForrad } from '@/moduler/packning/komponenter/UppdateratFranForrad'
import { ViktPanel, type Matlage } from '@/moduler/packning/komponenter/ViktPanel'
import { tyngst } from '@/moduler/packning/logik/vikt'
import { packadtext, PACKLISTRUBRIK_ID, radknappId } from '@/moduler/packning/logik/radandring'
import { RadPanel } from '@/moduler/packning/komponenter/RadPanel'
import { SparaSomMall } from '@/moduler/packning/komponenter/SparaSomMall'
import { Bytlista } from '@/moduler/packning/komponenter/Bytlista'
import { TaMedSak } from '@/moduler/packning/komponenter/TaMedSak'
import { medSaken, nyRadFranVarden } from '@/moduler/packning/logik/behov'
import { harSak, byteTill, kanByta, kanFylla, skillnadstext, type Bytesval } from '@/moduler/packning/logik/byt'
import { LardomarFran } from '@/moduler/komihag'
import { listnamn, ValjSak } from '@/moduler/utrustning'
import { lage as turlage, lokaltDatum, useTur, viktPerDeltagare, kanAndra as rollKanAndra } from '@/moduler/turer'
import { Button } from '@/components/ui/button'
import { Delval, type Del } from '@/components/ui/delval'
import { Framsteg } from '@/components/ui/framsteg'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Panel } from '@/components/ui/panel'
import { BAR_MATEN_PARAM, barlage, harReservmat, matdagar, matviktPerDeltagare, useMatplan, VEM_BAR_MATEN, VemBarMaten } from '@/moduler/mat'
import {
  dubbletterBehovs,
  laggTillNyaRader,
  laggTillPackrader,
  sparaVemandring,
  hamtaSak,
  sparaByte,
  sparaIForradet,
  sparaRadOchSak,
  taBortPackrad,
  sattBehovsInte,
  sattViktgrans,
  taMedGemensam,
  useMittForrad,
  usePacklista,
  type Packlista,
} from '@/moduler/packning/hookar/usePacklista'
import {
  attPacka,
  behovstext,
  detSomSaknas,
  dubbletter,
  iPacklistan,
  forslagSomSaknas,
  medGas,
  packat,
  packradFranForslag,
  behoverInte,
  somPackar,
  statusKarta,
  statusnyckel,
  tolkaPackordning,
  utanBarare,
  viktrader,
} from '@/moduler/packning/logik/packlista'
import type { Forradssak, PackradRad } from '@/lib/typer'
import { arstidFor } from '@/lib/arstid'
import { lasTur, sparaDel, telefonen } from '@/lib/utanNat'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { useAngra } from '@/hooks/useAngra'
import { useMinBredd } from '@/hooks/useMinBredd'
import { cn } from '@/lib/utils'

const FELTEXT = 'Det gick inte att spara. Kontrollera uppkopplingen och försök igen.'
const UTAN_MODELL = 'Raderna ligger i packlistan, men din egen sak sparades inte. Tryck på raden och välj din.'
const TAMED_FEL = 'Det gick inte att ta med saken. Kanske har någon annan redan tagit den. Kontrollera uppkopplingen och försök igen.'

/** Turens packlista i två lägen: Planera (vikterna, listan och vem som bär vad) och Packa (bocka av det man själv ska packa). */
export function TurPackning() {
  const { tur, mittUserId, sparad } = useTur()
  const { lage, laddaOm } = usePacklista(tur.id, mittUserId, sparad !== null)

  if (lage.lage === 'laddar')
    return (
      <Laddar text="Hämtar packlistan" className="space-y-4">
        <Skelett className="h-32 rounded-lg" />
        <Skelett className="h-72 rounded-lg" />
      </Laddar>
    )
  if (lage.lage === 'fel') return <Laddfel vad="packlistan" onForsokIgen={laddaOm} />
  return (
    <>
      {/* Visar redan turens ram det sparade säger den det. */}
      {lage.sparad && !sparad && (
        <div className="pb-4 sm:pb-5">
          <SparatNotis hamtad={lage.sparad} />
        </div>
      )}
      <Packvy lista={lage.lista} hamtad={lage.hamtad} sparad={lage.sparad !== null} laddaOm={laddaOm} />
    </>
  )
}

function Packvy({ lista, hamtad, sparad, laddaOm }: { lista: Packlista; hamtad: number; sparad: boolean; laddaOm: () => Promise<void> }) {
  const { tur, deltagare, minRoll, mittUserId, uppdateraDeltagare } = useTur()
  const mittId = deltagare.find((d) => d.user_id === mittUserId)?.id ?? null
  const mat = useMatplan(tur.id)
  const forrad = useMittForrad()
  const alltidMed = useAlltidMed()
  const alltidMedITur = useAlltidMedITur(tur.id, mittId)
  const egnaSaker = alltidMed.lage.lage === 'klar' ? alltidMed.lage.data : null
  const [panel, setPanel] = useState<Packpanel | null>(null)
  const [fel, setFel] = useState<string | null>(null)
  /** Räknas upp när en packlista har lagts in, så att raden om uppdaterade saker hämtas. */
  const [inlagda, setInlagda] = useState(0)
  const [sparar, setSparar] = useState(false)
  // Packa visar bara det som är kvar. Knappen står vid valet av läge i mobil och ovanför listan från sm.
  const [baraKvar, setBaraKvar] = useState(false)
  /** Mina andra turer med saken som nyss ändrades i förrådet härifrån. */
  const [turfraga, setTurfraga] = useState<Turfraga | null>(null)
  // Bockarna syns direkt och sparas i bakgrunden, så de låser inget och väntar inte på varandra. Utan nät väntar de.
  const { bockar, bocka, vantar, fel: bockfel, stangFel: stangBockfel } = useBockar(mittUserId, tur.id)
  // Bara bockarna går att spara senare. Allt annat är stängt tills nätet är tillbaka och bockarna är sparade.
  const uppkopplad = useUppkopplad()
  const utanNat = sparad || !uppkopplad || vantar.length > 0
  const kanAndra = rollKanAndra(minRoll) && !utanNat

  const angraByte = useAngra()
  /** Vad som hände när saker lades till ur förrådet. */
  const [kvitto, setKvitto] = useState<string | null>(null)
  /** Min sak på väg till raden som är öppen (TaMedSak). Den hör till raden och försvinner när raden stängs. */
  const [tillRaden, setTillRaden] = useState<Forradssak | null>(null)

  const { rader } = lista
  const status = useMemo(() => medBockar(lista.status, bockar, hamtad, tur.id, rader, mittId), [lista.status, bockar, hamtad, tur.id, rader, mittId])
  const dagar = useMemo(() => matdagar(tur.dagar, tur.reservdagar), [tur.dagar, tur.reservdagar])
  // Det gruppen behöver öppnas från packlistan och står i adressen, så att bakåtknappen stänger.
  const behov = useDetaljParam('saknas')
  // Saken som är öppen i Planera. Finns den inte kvar, till exempel när någon tog bort den, visas ingen panel.
  const radParam = useDetaljParam('rad')
  /** Knappen som öppnade raden. */
  const oppnadFran = useRef<HTMLElement | null>(null)
  // Katalogen för raden som är öppen, med radens id, när man inte har saken i förrådet.
  const valjParam = useDetaljParam('valj')
  // Vikterna, från startvikten i Planera. Öppnas en sak därifrån går bakåtknappen tillbaka till vikterna.
  const viktParam = useDetaljParam('vikt')
  // Raderna under listan. Matfliken leder också till Vem bär maten.
  const barmat = useDetaljParam(BAR_MATEN_PARAM)
  const gas = useDetaljParam('gas')
  // Läget står i adressen, och valet sparas per tur på enheten. Utan något att packa finns bara Planera.
  const [parametrar, setParametrar] = useSearchParams()
  const { hash, state } = useLocation()
  const [sparatLage] = useState(() => lasPacklage(() => window.localStorage, tur.id))
  const statusMap = useMemo(() => statusKarta(status), [status])
  const kanPacka = mittId !== null && (rader.length > 0 || (egnaSaker?.length ?? 0) > 0)
  const dags = dagsAttPacka(tur.avresa, lokaltDatum())
  const harAttPacka = mittId !== null && (attPacka(rader, mittId, statusMap).length > 0 || (egnaSaker?.length ?? 0) > 0)
  const lage = kanPacka ? valtLage(parametrar.get(LAGE_PARAM), hash, sparatLage, dags && harAttPacka) : 'planera'
  const antalPersoner = deltagare.filter((d) => d.typ === 'person').length
  const vinter = arstidFor(tur.avresa) === 'vinter'
  const namn = useMemo(() => new Map(deltagare.map((d) => [d.id, d.namn])), [deltagare])

  const packadeEgna = useMemo(() => {
    const hamtat = alltidMedITur.lage.lage === 'klar' ? alltidMedITur.lage.data : { packade: new Set<string>(), hamtad: 0 }
    return new Set((egnaSaker ?? []).filter((s) => arBockad(bockar, alltidMedNyckel(s.id, mittId ?? ''), hamtat.packade.has(s.id), hamtat.hamtad)).map((s) => s.id))
  }, [alltidMedITur.lage, egnaSaker, bockar, mittId])

  // Maten och Alltid med går inte att räkna ur packlistan. Summorna sparas på telefonen och gäller tills de har hämtats, så
  // att startvikten inte tyst blir lägre utan nät.
  const kopia = useMemo(() => lasTur(telefonen(), mittUserId, tur.id), [mittUserId, tur.id])
  const sparadeVikter = kopia?.vikter
  const antalEgna = egnaSaker?.length
  useEffect(() => {
    if (antalEgna !== undefined) sparaDel(telefonen(), mittUserId, tur.id, { alltidMed: antalEgna })
  }, [antalEgna, mittUserId, tur.id])
  const delar = [mat, alltidMed, alltidMedITur]
  useProvaIgen(delar.some((d) => d.lage.lage === 'fel') || forrad.saker === 'fel', () => {
    for (const d of delar) if (d.lage.lage === 'fel') void d.laddaOm()
    if (forrad.saker === 'fel') forrad.forsokIgen()
  })
  const matplan = mat.lage.lage === 'klar' ? mat.lage.plan : null
  const matvikt = useMemo(() => (matplan ? matviktPerDeltagare(matplan, matplan.matdeltagare, dagar) : new Map((sparadeVikter?.mat ?? []).map(([id, gram, andel = 0, saknas = 0]) => [id, { gram, andel, saknas }]))), [matplan, dagar, sparadeVikter])
  const matlage = matplan || sparadeVikter?.mat ? 'klar' : mat.lage.lage
  const privatsummor = alltidMedITur.lage.lage === 'klar' ? alltidMedITur.lage.data.summor : null
  useEffect(() => {
    if (matplan && privatsummor) sparaDel(telefonen(), mittUserId, tur.id, { vikter: { mat: [...matvikt].map(([id, m]) => [id, m.gram, m.andel, m.saknas]), privat: [...privatsummor] } })
  }, [matplan, matvikt, privatsummor, mittUserId, tur.id])

  const personvikter = useMemo(() => {
    const privat = privataVikter(alltidMedITur.lage.lage === 'klar' ? alltidMedITur.lage.data.summor : new Map(sparadeVikter?.privat), mittId, egnaSaker)
    const vikter = viktPerDeltagare(rader, status, deltagare, matvikt, privat)
    const vrader = viktrader(rader, status)
    // Den egna raden först, sedan gruppen i deltagarlistans ordning.
    return [...deltagare]
      .sort((a, b) => Number(b.id === mittId) - Number(a.id === mittId))
      .filter((d) => d.typ === 'person' || (vikter.get(d.id)?.vikt.start ?? 0) > 0)
      .map((d) => ({
        id: d.id,
        namn: d.namn,
        jag: d.id === mittId,
        tyngst: tyngst(vrader, { id: d.id, typ: d.typ, matandel: null }, 5).map((t) => ({ rad: rader[t.plats], vikt: t.vikt })),
        vikt: vikter.get(d.id)!.vikt,
        kategorier: vikter.get(d.id)!.kategorier,
        packat: d.id === mittId ? { packat: packat(rader, statusMap, d).packat + packadeEgna.size, totalt: packat(rader, statusMap, d).totalt + (egnaSaker?.length ?? 0) } : packat(rader, statusMap, d),
        privat: privat.get(d.id)?.gram,
        grans: d.max_barvikt_kg,
        kanSattaGrans: !utanNat && (d.id === mittId || (kanAndra && d.user_id === null && d.roll !== 'owner')),
        kanLamnas: kanLamnas(rader, d.id),
      }))
  }, [rader, status, statusMap, deltagare, matvikt, sparadeVikter, mittId, alltidMedITur.lage, egnaSaker, packadeEgna, utanNat, kanAndra])

  // En äldre länk till platsen på sidan öppnar panelen.
  useEffect(() => {
    if (hash !== VEM_BAR_MATEN) return
    setParametrar(
      (p) => {
        p.set(LAGE_PARAM, 'planera')
        p.set(BAR_MATEN_PARAM, '1')
        return p
      },
      { replace: true },
    )
  }, [hash, setParametrar])

  async function gor(atgard: () => Promise<boolean>, feltext = FELTEXT): Promise<boolean> {
    setFel(null)
    setSparar(true)
    const ok = await atgard()
    setSparar(false)
    if (ok) await laddaOm()
    else setFel(feltext)
    return ok
  }

  async function sattGrans(id: string, kg: number | null): Promise<boolean> {
    const ok = await sattViktgrans(id, kg)
    if (ok) await uppdateraDeltagare()
    return ok
  }

  const minPackning = personvikter.find((p) => p.jag)?.packat ?? { packat: 0, totalt: 0 }
  const allaPackade = minPackning.totalt > 0 && minPackning.packat === minPackning.totalt
  const lagen: readonly Del<Packningslage>[] = [
    { nyckel: 'planera', namn: 'Planera' },
    { nyckel: 'packa', namn: packaText(minPackning) },
  ]

  const dubblett = dubbletter(rader)
  const ingenTarMed = utanBarare(rader)
  const forslag = medGas(forslagSomSaknas(rader), antalPersoner, dagar.length, vinter)
  const saknas = utanNat ? null : detSomSaknas(ingenTarMed, dubblett)
  const taMed = (r: PackradRad) => gor(() => taMedGemensam(r.id, true), TAMED_FEL)

  /** Byter ett val i adressen utan ett nytt steg i historiken, som filter på andra sidor. */
  function bytParam(namn: string, varde: string | null) {
    const p = new URLSearchParams(parametrar)
    if (varde === null) p.delete(namn)
    else p.set(namn, varde)
    setParametrar(p, { replace: true, state })
  }

  function bytLage(nytt: Packningslage) {
    sparaPacklage(() => window.localStorage, tur.id, nytt, dags)
    bytParam(LAGE_PARAM, nytt)
  }

  function oppnaPanel(p: Packpanel) {
    setKvitto(null)
    setPanel(p)
  }

  function oppnaRad(r: PackradRad) {
    const knapp = document.activeElement
    oppnadFran.current = knapp instanceof HTMLElement && knapp !== document.body ? knapp : null
    setFel(null)
    setKvitto(null)
    radParam.oppna(r.id)
  }

  /** Radens paneler avlöser varandra, så fokus går till knappen som öppnade raden, annars till raden eller listans rubrik. */
  function radfokus(radId: string): HTMLElement | null {
    if (oppnadFran.current?.isConnected) return oppnadFran.current
    return document.getElementById(radknappId(radId)) ?? document.getElementById(PACKLISTRUBRIK_ID)
  }

  async function byt(rad: PackradRad, { sak, skillnad }: Pick<Bytesval, 'sak' | 'skillnad'>): Promise<boolean> {
    if (!mittId) return false
    const { byte, angra } = byteTill(sak, rad, statusMap.get(statusnyckel(rad.id, mittId)), mittId, await hamtaKoppling(rad.id))
    if (!(await gor(() => sparaByte(byte, mittId)))) return false
    radParam.stang()
    const text = `Bytte till ${listnamn(sak)}${skillnad === null || skillnad === 0 ? '' : `, ${skillnadstext(skillnad)}`}`
    angraByte.visa(text, () => void gor(() => sparaByte(angra, mittId), 'Det gick inte att ångra bytet. Kontrollera uppkopplingen och försök igen.'))
    return true
  }

  /** Min sak till raden: ett byte sparas direkt, och på en rad som ingen tar med väljer man först vem och hur många. */
  async function valjTill(rad: PackradRad, val: Pick<Bytesval, 'sak' | 'skillnad'>): Promise<boolean> {
    if (!kanFylla(rad, mittId, kanAndra)) return byt(rad, val)
    setTillRaden(val.sak)
    return true
  }

  /** Saken som nyss lades i förrådet blir min på raden. */
  async function valjSak(rad: PackradRad, sakId: string): Promise<boolean> {
    const sak = await hamtaSak(sakId)
    forrad.forsokIgen()
    return sak !== null && (await valjTill(rad, { sak, skillnad: null }))
  }

  /** Sakerna ligger i listan. Kvittot säger vilka rader de fyllde. */
  async function tillagt(text: string) {
    setPanel(null)
    setKvitto(text)
    await laddaOm()
  }

  function visaBehov() {
    setFel(null)
    behov.oppna('1')
  }

  const oppenRad = lage === 'planera' ? rader.find((r) => r.id === radParam.id) : undefined
  // Min sak i förrådet som den öppna raden kommer från, så att namnet och vikten går att spara där också.
  const minSakId = useKoppling(oppenRad && !utanNat ? oppenRad.id : null)
  const minSak = Array.isArray(forrad.saker) ? (forrad.saker.find((s) => s.id === minSakId) ?? null) : null
  if (tillRaden && !oppenRad) setTillRaden(null)
  const tarMed = utanNat ? null : tillRaden
  const farValja = oppenRad !== undefined && !utanNat && (kanByta(oppenRad, mittId, kanAndra) || kanFylla(oppenRad, mittId, kanAndra))
  const valjer = oppenRad !== undefined && !tarMed && valjParam.id === oppenRad.id && farValja && Array.isArray(forrad.saker)
  // Från xl står vikterna bredvid listan och behöver ingen panel.
  const bred = useMinBredd(80)
  const matinfo: { mat: Matlage; reservmat: boolean; utanBarare: readonly PackradRad[] } = { mat: matlage, reservmat: matplan !== null && harReservmat(matplan, dagar), utanBarare: ingenTarMed }
  const packadGas = gasIPacklistan(rader, statusMap, deltagare)
  const gasrad = gaslage(antalPersoner, dagar.length, vinter, packadGas.gas, packadGas.annat)
  const behover = utanNat ? null : behovstext(ingenTarMed.length, dubblett.length, kanAndra ? forslag : [])
  const barrad = matplan
    ? barlage(matplan, dagar)
    : { text: mat.lage.lage === 'laddar' ? 'Matplanen hämtas' : utanNat ? 'Visas när du har nät' : 'Matplanen gick inte att hämta', varning: false }
  // Utan vandringsdagar finns ingen matplan att bära.
  const merrader: Merrad[] = [
    ...(dagar.length > 0 ? [{ nyckel: 'maten', namn: 'Vem bär maten', ...barrad, onOppna: matplan || (mat.lage.lage === 'fel' && !utanNat) ? () => barmat.oppna('1') : undefined }] : []),
    ...(gasrad ? [{ nyckel: 'gas', namn: 'Gas till köket', ...gasrad, onOppna: () => gas.oppna('1') }] : []),
    ...(behover ? [{ nyckel: 'behov', namn: 'Det gruppen behöver', text: behover, varning: ingenTarMed.length > 0 || dubblett.length > 0, onOppna: visaBehov }] : []),
    ...(rader.length > 0 && mittId && !utanNat
      ? [{ nyckel: 'packlistor', namn: 'Sparade listor', text: kanAndra ? 'Hämta en, eller spara turens packlista' : 'Spara turens packlista till nästa tur', onOppna: () => oppnaPanel({ typ: 'packlistor' }) }]
      : []),
  ]
  /** Är man ensam bär man gasen själv. Annars är den gemensam, och ingen bär den än. */
  const gasbarare = antalPersoner === 1 && mittId ? ({ som: 'jag', id: mittId } as const) : undefined
  async function listaInlagd() {
    setInlagda((n) => n + 1)
    await laddaOm()
  }
  const feltext = fel ?? (bockfel.length > 0 ? bockfelText(bockfel) : null)

  const visaKvitto = kvitto !== null && !feltext && !oppenRad && !panel && !angraByte.text

  return (
    // Kvittot står kvar längst ner, så det sista i listan behöver luft för att synas.
    <div className={cn('space-y-4 sm:space-y-5', visaKvitto && 'pb-20')}>
      {kanPacka && (
        // I Packa står valet kvar under turens flikar i mobil när man skrollar, så att man alltid ser hur mycket som är kvar.
        <div className={cn('space-y-1.5', lage === 'packa' && 'max-sm:sticky max-sm:top-12 max-sm:z-10 max-sm:-mx-4 max-sm:-mt-2 max-sm:mb-2 max-sm:bg-background max-sm:px-4 max-sm:py-2')}>
          <div className="flex items-center gap-1">
            <Delval etikett="Läge" delar={lagen} vald={lage} onValj={bytLage} className="min-w-0 flex-1" />
            {lage === 'packa' && (
              <IkonKnapp
                etikett="Visa bara det som är kvar"
                aria-pressed={baraKvar}
                disabled={!baraKvar && (minPackning.packat === 0 || allaPackade)}
                onClick={() => setBaraKvar(!baraKvar)}
                className={cn('-mr-1.5 sm:hidden', baraKvar && 'bg-primary-soft text-primary')}
              >
                <ListFilter className="size-5" aria-hidden />
              </IkonKnapp>
            )}
          </div>
          {lage === 'packa' && (
            <>
              <Framsteg varde={minPackning.totalt > 0 ? minPackning.packat / minPackning.totalt : 0} etikett="Packat" className="h-1 sm:hidden" />
              <p role="status" className="sr-only sm:hidden">{allaPackade ? 'Allt är packat' : ''}</p>
            </>
          )}
          <p role="status" className="px-1 text-sm text-muted-foreground empty:hidden">{lagesrad(lage, antalAndringar(vantar), utanNat)}</p>
        </div>
      )}
      {/* Det kan vara mediciner, så det sparas aldrig på telefonen. */}
      {mittId && kopia?.alltidMed !== 0 && (alltidMed.lage.lage === 'fel' || (sparad && egnaSaker === null)) && <p className="px-1 text-sm text-muted-foreground">Det du har i Alltid med visas när du har nät.</p>}

      {lage === 'planera' && turlage(tur, lokaltDatum()) !== 'tidigare' && <LardomarFran turId={tur.id} amnen={['packning', 'sova', 'klader']} />}

      {lage === 'planera' && mittId && !utanNat && <UppdateratFranForrad turId={tur.id} omgang={inlagda} />}

      {lage === 'packa' && mittId ? (
        <PackaVy
          rader={rader}
          status={statusMap}
          mittId={mittId}
          egnaSaker={egnaSaker ?? []}
          packadeEgna={packadeEgna}
          baraKvar={baraKvar}
          onBaraKvar={setBaraKvar}
          onBock={(r, varde) => bocka({ nyckel: statusnyckel(r.id, mittId), turId: tur.id, deltagareId: mittId, typ: 'rad', id: r.id, namn: r.namn, varde })}
          onBockEgen={(sak, varde) => bocka({ nyckel: alltidMedNyckel(sak.id, mittId), turId: tur.id, deltagareId: mittId, typ: 'alltid-med', id: sak.id, namn: sak.namn, varde })}
        />
      ) : (
        <PlaneraVy
          rader={rader}
          status={statusMap}
          deltagare={deltagare}
          namn={namn}
          mittId={mittId}
          kanAndra={kanAndra}
          utanNat={utanNat}
          agare={minRoll === 'owner'}
          turId={tur.id}
          onBorjat={async (f) => {
            setFel(f)
            await listaInlagd()
          }}
          sparar={sparar}
          personvikter={personvikter}
          egnaSaker={egnaSaker ?? []}
          saknas={saknas}
          onTaMed={taMed}
          onOppnaRad={oppnaRad}
          bred={bred}
          matinfo={matinfo}
          merrader={merrader}
          ordning={tolkaPackordning(parametrar.get('ordning'))}
          onOrdning={(o) => bytParam('ordning', o === 'tyngst' ? o : null)}
          onVisaBehov={visaBehov}
          onVisaVikt={() => viktParam.oppna('1')}
          onSattGrans={sattGrans}
          onOppna={oppnaPanel}
        />
      )}

      {/* Felet syns längst ner på skärmen, nära det man just tryckte på, också långt ner i listan. */}
      {feltext && !behov.id && !gas.id && !oppenRad && (
        <div role="alert" className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-lg items-start gap-3 rounded-lg border border-border bg-card p-3 shadow-soft">
          <p className="min-w-0 flex-1 text-sm text-destructive">{feltext}</p>
          <Button
            variant="ghost"
            size="ikon"
            aria-label="Stäng"
            onClick={() => {
              setFel(null)
              stangBockfel()
            }}
          >
            <X className="size-4" aria-hidden />
          </Button>
        </div>
      )}

      {angraByte.text && !feltext && !oppenRad && <Angrarad text={angraByte.text} sekunder={angraByte.sekunder} onAngra={angraByte.angra} />}

      {visaKvitto && <Kvittorad text={kvitto} onStang={() => setKvitto(null)} />}

      {behov.id && (
        <Gruppbehov
          dubbletter={dubblett}
          utanBarare={ingenTarMed}
          forslag={forslag}
          namn={namn}
          kanAndra={kanAndra}
          kanTaMed={mittId !== null && !utanNat}
          sparar={sparar}
          fel={fel}
          onTaMed={taMed}
          onBehovs={(d) => gor(() => dubbletterBehovs(d.rader.map((r) => r.id)))}
          onLaggTillForslag={(valda) => gor(() => laggTillPackrader(valda.map((f) => packradFranForslag(f, tur.id))))}
          onStang={() => {
            setFel(null)
            behov.stang()
          }}
        />
      )}

      {viktParam.id && !oppenRad && lage === 'planera' && !bred && rader.length > 0 && (
        <ViktPanel personer={personvikter} {...matinfo} onOppnaRad={oppnaRad} onSattGrans={sattGrans} onStang={viktParam.stang} />
      )}

      {barmat.id && lage === 'planera' && dagar.length > 0 && (
        <Panel etikett="Vem bär maten" onStang={barmat.stang} rubrik={<h2 className="text-2xl">Vem bär maten</h2>}>
          {matplan ? (
            <VemBarMaten
              plan={matplan}
              dagar={dagar}
              laddaOm={mat.laddaOm}
              // Utrustningen är basvikten och förbrukningen, med det gemensamma och Alltid med, men utan maten.
              utrustning={new Map(personvikter.map((p) => [p.id, { gram: p.vikt.bas + p.vikt.forbrukas, saknas: p.vikt.saknas - p.vikt.matSaknas }]))}
            />
          ) : mat.lage.lage === 'laddar' ? (
            <Laddar text="Hämtar matplanen">
              <Skelett className="h-48 rounded-yta" />
            </Laddar>
          ) : utanNat ? (
            <p className="text-sm text-muted-foreground">Vem som bär maten visas när du har nät.</p>
          ) : (
            <Laddfel vad="matplanen" onForsokIgen={mat.laddaOm} />
          )}
        </Panel>
      )}

      {gas.id && !oppenRad && lage === 'planera' && gasrad && (
        <Gasbehov
          personer={antalPersoner}
          dagar={dagar.length}
          vinter={vinter}
          {...packadGas}
          kanAndra={kanAndra}
          fel={fel}
          onLaggTill={(f) => gor(() => laggTillPackrader([packradFranForslag(f, tur.id, gasbarare)]))}
          onOppnaRad={oppnaRad}
          onStang={() => {
            setFel(null)
            gas.stang()
          }}
        />
      )}

      {oppenRad && valjer && Array.isArray(forrad.saker) && (
        <ValjSak
          rubrik={`Välj ${oppenRad.namn.toLowerCase()}`}
          kategori={oppenRad.kategori}
          underkategori={oppenRad.underkategori}
          forrad={forrad.saker}
          onVald={(sakId) => valjSak(oppenRad, sakId)}
          aterfokus={() => radfokus(oppenRad.id)}
          onStang={() => {
            setFel(null)
            valjParam.stang()
          }}
        />
      )}

      {oppenRad && tarMed && mittId && (
        <TaMedSak
          sak={tarMed}
          rad={oppenRad}
          tur={{ turId: tur.id, deltagareId: mittId, namn: tur.namn }}
          aterfokus={() => radfokus(oppenRad.id)}
          onKlar={(text) => {
            radParam.stang()
            void tillagt(text)
          }}
          onAnnan={() => setTillRaden(null)}
          onStang={radParam.stang}
        />
      )}

      {oppenRad && !valjer && !tarMed && (
        <RadPanel
          rad={oppenRad}
          aterfokus={() => radfokus(oppenRad.id)}
          min={mittId ? statusMap.get(statusnyckel(oppenRad.id, mittId)) : undefined}
          mittId={mittId}
          deltagare={deltagare}
          namn={namn}
          kanAndra={rollKanAndra(minRoll)}
          utanNat={utanNat}
          sparar={sparar}
          fel={fel}
          packat={packadtext(somPackar(oppenRad, deltagare, statusMap).filter((id) => statusMap.get(statusnyckel(oppenRad.id, id))?.packad).length, somPackar(oppenRad, deltagare, statusMap).length)}
          minSak={minSak}
          onSpara={async (andring, sak) => {
            // Utan ändringar finns inget att spara, och då stängs panelen direkt.
            const sparaRaden = async () => Object.keys(andring).length === 0 || sparaVemandring(oppenRad.id, medSaken(oppenRad, andring, (id) => statusMap.get(statusnyckel(oppenRad.id, id))))
            if (!sak || !minSak) {
              if (Object.keys(andring).length === 0 || (await gor(sparaRaden))) radParam.stang()
              return
            }
            if (!(await gor(() => sparaRadOchSak(oppenRad, minSak.id, sak, sparaRaden)))) return
            radParam.stang()
            forrad.forsokIgen()
            setTurfraga(await hamtaTurfraga([minSak]))
          }}
          byt={
            mittId && farValja && !behoverInte(oppenRad, statusMap, mittId) ? (
              <Bytlista
                rad={oppenRad}
                min={statusMap.get(statusnyckel(oppenRad.id, mittId))}
                saker={forrad.saker}
                start={kanFylla(oppenRad, mittId, kanAndra) ? null : (personvikter.find((p) => p.jag)?.vikt ?? null)}
                sparar={sparar}
                onForsokIgen={forrad.forsokIgen}
                onByt={(val) => void valjTill(oppenRad, val)}
                onKatalog={() => valjParam.oppna(oppenRad.id)}
              />
            ) : null
          }
          behovsInteFor={deltagare.filter((d) => d.typ === 'person' && behoverInte(oppenRad, statusMap, d.id)).map((d) => d.id)}
          onBehovsInte={async (inte) => {
            if (mittId && (await gor(() => sattBehovsInte(oppenRad, mittId, inte))) && inte) radParam.stang()
          }}
          onTaMed={async (ta) => {
            if (await gor(() => taMedGemensam(oppenRad.id, ta), ta ? TAMED_FEL : FELTEXT)) {
              // Ett behov utan sak står kvar, så att man kan välja sin sak direkt.
              if (!ta || !kanAndra || harSak(oppenRad, undefined)) radParam.stang()
            }
          }}
          onTaBort={async () => {
            if (await gor(() => taBortPackrad(oppenRad.id), 'Det gick inte att ta bort. Kontrollera uppkopplingen och försök igen.')) radParam.stang()
          }}
          onStang={() => {
            setFel(null)
            radParam.stang()
          }}
        />
      )}

      {turfraga && (
        <UppdateraTurer
          fraga={turfraga}
          onKlar={() => {
            setTurfraga(null)
            void laddaOm()
          }}
          onStang={() => setTurfraga(null)}
        />
      )}

      {panel?.typ === 'lagg-till' && mittId && (
        <LaggTillUtrustning
          saker={forrad.saker}
          mittId={mittId}
          iListan={Array.isArray(forrad.saker) ? iPacklistan(forrad.saker, rader, status.filter((s) => s.deltagare_id === mittId)) : undefined}
          produkterIListan={new Set([...rader, ...status.filter((s) => s.deltagare_id === mittId)].flatMap((r) => r.produkt_id ?? []))}
          onForsokIgen={forrad.forsokIgen}
          onStang={() => setPanel(null)}
          mal={{ tur: { turId: tur.id, deltagareId: mittId, namn: tur.namn }, onKlar: (text) => void tillagt(text) }}
          onNySak={async (varden, bars, spara) => {
            const nya = nyRadFranVarden(varden, tur.id, bars, mittId)
            const svar = await laggTillNyaRader(nya)
            if (svar === 'fel') return false
            if (svar === 'utan-modell') setFel(UTAN_MODELL)
            // Packlistan först. Går förrådet inte att spara ligger saken ändå i listan, så panelen stängs och felet
            // säger vad som saknas, så att ett nytt försök inte lägger saken i listan två gånger.
            if (spara && !(await sparaIForradet(varden, nya.rader[0]))) setFel('Saken ligger i packlistan, men sparades inte i Mitt förråd. Lägg till den i Mitt förråd själv.')
            setPanel(null)
            await laddaOm()
            return true
          }}
        />
      )}

      {panel?.typ === 'packlistor' && (
        <Packlistval onMin={mittId && rader.some((r) => r.alla) ? () => setPanel({ typ: 'min-lista' }) : undefined} onHamta={kanAndra ? () => setPanel({ typ: 'fran-mall' }) : undefined} onSpara={() => setPanel({ typ: 'spara-mall' })} onStang={() => setPanel(null)} />
      )}

      {panel?.typ === 'min-lista' && mittId && (
        <MinLista
          turId={tur.id}
          mittId={mittId}
          rader={rader}
          status={statusMap}
          kanAndra={kanAndra}
          onKlar={async (f) => {
            setPanel(null)
            setFel(f)
            await listaInlagd()
          }}
          onStang={() => setPanel(null)}
        />
      )}

      {panel?.typ === 'fran-mall' && <LaggTillFranMall turId={tur.id} sist={Math.max(0, ...rader.map((r) => r.sortering))} onTillagd={listaInlagd} onStang={() => setPanel(null)} />}

      {panel?.typ === 'spara-mall' && <SparaSomMall turId={tur.id} forslag={tur.namn} onStang={() => setPanel(null)} />}

    </div>
  )
}
