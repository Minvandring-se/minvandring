import { useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation, useParams } from 'react-router'
import { useApp } from '@/hooks/useApp'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { SparatNotis } from '@/components/app/SparatNotis'
import { useProvaIgen } from '@/hooks/useUppkopplad'
import { hamtaMedReserv } from '@/lib/hamtaMedReserv'
import { glomTur, lasTur, sparaTur, telefonen } from '@/lib/utanNat'
import { lokaltDatum } from '@/moduler/turer/logik/turlista'
import { Tillbaka } from '@/moduler/turer/komponenter/Tillbaka'
import type { TurKontext } from '@/moduler/turer/komponenter/turKontext'
import { TurHuvud, Turrad, TurVerktyg } from '@/moduler/turer/komponenter/TurHuvud'
import { useFlikprickar } from '@/moduler/turer/hookar/useFlikprickar'
import { AndraTurPanel } from '@/moduler/turer/komponenter/AndraTurPanel'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import { kanAndra } from '@/moduler/turer/logik/roller'
import { useSidtitel } from '@/hooks/useSidtitel'
import { tolkaRad } from '@/lib/hamtning'
import { arUuid } from '@/lib/id'
import { supabase } from '@/lib/supabase'
import { aktivTurdel, turdel } from '@/moduler/turer/logik/turdelar'
import type { DeltagareRad, Tur } from '@/lib/typer'
import { ProfilkostVisas, visaProfilkostITur } from '@/moduler/mat'

/** Deltagarna i turen, eller null om de inte gick att hämta. */
async function hamtaDeltagare(id: string | undefined): Promise<DeltagareRad[] | null> {
  if (!supabase || !id) return null
  const { data, error } = await supabase.from('deltagare').select('id, namn, typ, roll, user_id, max_barvikt_kg').eq('tur_id', id).order('sortering')
  return error ? null : ((data as DeltagareRad[]) ?? [])
}

/** Turen och deltagarna. Utan deltagarna vet vi inte vilken roll man har, så då räknas hela hämtningen som misslyckad. */
async function hamtaTur(id: string | undefined): Promise<{ tur: Tur | 'saknas' | 'fel'; deltagare: DeltagareRad[] }> {
  // Ett id som inte är ett uuid finns inte, och skickas inte till databasen.
  if (!supabase || !arUuid(id)) return { tur: 'saknas', deltagare: [] }
  const [svar, deltagare] = await Promise.all([
    supabase.from('turer').select('id, namn, destination, startpunkt, avresa, hemkomst, dagar, reservdagar').eq('id', id).maybeSingle(),
    hamtaDeltagare(id),
  ])
  const rad = tolkaRad<Tur>({ data: svar.data as Tur | null, error: svar.error })
  if (rad.lage !== 'klar') return { tur: rad.lage, deltagare: [] }
  return deltagare ? { tur: rad.data, deltagare } : { tur: 'fel', deltagare: [] }
}

/** Ramen för en tur. Varje tur får en egen uppsättning tillstånd, så att förra turen aldrig syns medan nästa hämtas. */
export function TurRam() {
  const { id } = useParams()
  return <Ram key={id} id={id} />
}

/**
 * Hämtar turen och deltagarna en gång och delar dem med delsidorna (Översikt, Packa, Mat, Rutt).
 * Visar turens namn, datum och flikarna, och tar hand om saknad tur och fel vid hämtningen.
 */
function Ram({ id }: { id: string | undefined }) {
  const { pathname } = useLocation()
  const { anvandarId: mittUserId } = useApp()
  // undefined medan turen hämtas, 'saknas' när den inte finns (eller man inte är med) och 'fel' när den inte gick att hämta.
  const [tur, setTur] = useState<Tur | 'saknas' | 'fel' | undefined>(undefined)
  const [deltagare, setDeltagare] = useState<DeltagareRad[]>([])
  // Sant när profilens kostbehov just började visas i turen, för att man själv öppnade den efter att ha lagts till.
  const [profilkostVisas, setProfilkostVisas] = useState(false)
  // När turen sparades på telefonen, när det är den kopian som visas.
  const [sparad, setSparad] = useState<string | null>(null)
  const aktiv = aktivTurdel(pathname)
  // Ändra i turens huvud (?andra=1) och Välj datum i Nästa steg (?datum=1) öppnar samma lilla ruta.
  const andra = useDetaljParam('andra')
  const datum = useDetaljParam('datum')
  // Utskriften har sin egen rubrik, utan turens bild och flikar.
  const utskrift = /^\/tur\/[^/]+\/(utskrift|fardplan)\/?$/.test(pathname)

  const uppdateraDeltagare = useCallback(async () => {
    const rader = await hamtaDeltagare(id)
    if (rader) setDeltagare(rader)
  }, [id])

  /** Hämtar turen, med kopian på telefonen i reserv. */
  const hamta = useCallback(
    () =>
      hamtaMedReserv({
        hamta: async () => {
          // Döljningen tas bort innan delsidorna hämtar kostbehoven, eftersom de visas först när turen är hämtad.
          const [svar, visas] = await Promise.all([hamtaTur(id), arUuid(id) ? visaProfilkostITur(id) : false])
          return svar.tur === 'fel' ? null : { ...svar, visas }
        },
        sparat: () => lasTur(telefonen(), mittUserId, id ?? ''),
        onNytt: ({ tur, deltagare, visas }) => {
          // Turen finns inte längre, eller så är man inte med i den. Då ska den inte ligga kvar på telefonen heller.
          if (tur === 'saknas') glomTur(telefonen(), mittUserId, id ?? '')
          setProfilkostVisas(visas)
          setDeltagare(deltagare)
          setTur(tur)
          setSparad(null)
        },
        onSparat: (s) => {
          setDeltagare(s.deltagare)
          setTur(s.tur)
          setSparad(s.hamtad)
        },
        onFel: () => setTur('fel'),
      }),
    [id, mittUserId],
  )

  useEffect(() => hamta(), [hamta])
  useProvaIgen(sparad !== null, hamta)

  // Kopian på telefonen följer med när turen ändras. Packlistan sparas av usePacklista.
  useEffect(() => {
    if (typeof tur === 'object' && sparad === null) sparaTur(telefonen(), mittUserId, tur, deltagare, new Date(), lokaltDatum())
  }, [tur, deltagare, sparad, mittUserId])

  const delnamn = turdel(aktiv).namn
  useSidtitel(typeof tur === 'object' ? (aktiv === 'oversikt' ? tur.namn : `${delnamn} · ${tur.namn}`) : tur === undefined ? 'Hämtar turen' : 'Tur')

  if (tur === undefined)
    return (
      <Laddar text="Hämtar turen" className="space-y-4 lg:space-y-6">
        <Skelett className="hidden h-11 w-72 md:block" />
        <Skelett className="h-80 rounded-lg md:h-96 md:rounded-[1.375rem]" />
        <Skelett className="h-11 w-full max-w-2xl" />
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <Skelett className="h-56 rounded-lg xl:col-span-2" />
          <Skelett className="h-56 rounded-lg" />
        </div>
      </Laddar>
    )
  if (tur === 'saknas')
    return (
      <div className="space-y-4">
        <Tillbaka />
        <p>Turen finns inte, eller så är du inte med i den.</p>
      </div>
    )
  if (tur === 'fel')
    return (
      <div className="space-y-4">
        <Tillbaka />
        <Laddfel
          vad="turen"
          onForsokIgen={() => {
            setTur(undefined)
            hamta()
          }}
        />
      </div>
    )

  const minDeltagare = deltagare.find((d) => d.user_id === mittUserId)
  const kontext: TurKontext = {
    tur,
    deltagare,
    minRoll: minDeltagare?.roll ?? null,
    mittUserId,
    sparad,
    setTur,
    uppdateraDeltagare,
  }

  return <Turvy kontext={kontext} aktiv={aktiv} utskrift={utskrift} profilkostVisas={profilkostVisas} onProfilkostKlar={() => setProfilkostVisas(false)} andra={andra} datum={datum} />
}

/**
 * Turen när den är hämtad. Från sm står verktygsraden (flikarna, Skriv ut, Bjud in och Ändra) överst och sedan huvudet,
 * i mobil står huvudet först. Översikten har det stora huvudet med bilden, de andra flikarna den smala turraden.
 */
function Turvy({
  kontext,
  aktiv,
  utskrift,
  profilkostVisas,
  onProfilkostKlar,
  andra,
  datum,
}: {
  kontext: TurKontext
  aktiv: ReturnType<typeof aktivTurdel>
  utskrift: boolean
  profilkostVisas: boolean
  onProfilkostKlar: () => void
  andra: ReturnType<typeof useDetaljParam>
  datum: ReturnType<typeof useDetaljParam>
}) {
  const { tur, deltagare, minRoll, mittUserId, sparad, setTur } = kontext
  const prickar = useFlikprickar(tur, deltagare, minRoll, mittUserId, aktiv)
  const minDeltagare = deltagare.find((d) => d.user_id === mittUserId)

  return (
    <div className="flex flex-col gap-5 lg:gap-6">
      {!utskrift && <TurVerktyg tur={tur} minRoll={minRoll} prickar={prickar} className="order-2 sm:order-1" />}
      {!utskrift &&
        (aktiv === 'oversikt' ? (
          <TurHuvud tur={tur} deltagare={deltagare} minRoll={minRoll} className="order-1 sm:order-2" />
        ) : (
          <Turrad tur={tur} bytTill={aktiv === 'mat' ? '/matplanering' : '/turer'} className="order-1 sm:order-2" />
        ))}
      {sparad && (
        <div className="order-3">
          <SparatNotis hamtad={sparad} />
        </div>
      )}
      {profilkostVisas && minDeltagare && (
        <div className="order-3">
          <ProfilkostVisas deltagareId={minDeltagare.id} onKlar={onProfilkostKlar} />
        </div>
      )}
      <div className="order-4">
        <Outlet context={kontext} />
      </div>
      {kanAndra(minRoll) &&
        (andra.id ? (
          <AndraTurPanel tur={tur} onSparad={setTur} onStang={andra.stang} />
        ) : (
          datum.id && <AndraTurPanel tur={tur} baraDatum onSparad={setTur} onStang={datum.stang} />
        ))}
    </div>
  )
}
