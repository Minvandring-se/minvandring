import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { Inkopslista } from '@/moduler/mat/komponenter/Inkopslista'
import { Kostbehov } from '@/moduler/mat/komponenter/Kostbehov'
import { doljProfilkost, useProfilkost } from '@/moduler/mat/hookar/useProfilkost'
import { LaggTillRatt } from '@/moduler/mat/komponenter/LaggTillRatt'
import { MaltiderUtanforTuren } from '@/moduler/mat/komponenter/MaltiderUtanforTuren'
import type { Matsedelsdata } from '@/moduler/mat/komponenter/Maltidsruta'
import { Matsedel } from '@/moduler/mat/komponenter/Matsedel'
import { Matsummering } from '@/moduler/mat/komponenter/Matsummering'
import { AndraRatt } from '@/moduler/mat/komponenter/AndraRatt'
import { KopieraDag } from '@/moduler/mat/komponenter/KopieraDag'
import { Angra } from '@/moduler/mat/komponenter/Dagvy'
import { fyllsI, kanFa, kopieradDag } from '@/moduler/mat/logik/kopieraDag'
import { RadPanel } from '@/moduler/mat/komponenter/RadPanel'
import { Statusrad } from '@/moduler/mat/komponenter/Statusrad'
import { Personfilter } from '@/moduler/mat/komponenter/Personfilter'
import { LardomarFran } from '@/moduler/komihag'
import { lage as turensLage, lokaltDatum, useTur, kanAndra as rollKanAndra, kanAndraKostbehov, turdelAdress } from '@/moduler/turer'
import { Delval } from '@/components/ui/delval'
import { knappStil } from '@/components/ui/knappStil'
import { useTurensSkafferi } from '@/moduler/mat/hookar/useTurensSkafferi'
import { andraHandvara, aterstallRad, aterstallTurrad, bockaHandvara, bockaInkop, laggTillHandvara, taBortHandvara, laggIHelaTuren, laggInKopierade, taBortRader, sattAtare, sattAvdelning, sattBarare, sparaKostbehov, taBortKostbehov, taBortUrMaltid, useMatplan, type Matplan } from '@/moduler/mat/hookar/useMatplan'
import type { Varuandring } from '@/moduler/mat/komponenter/Varupanel'
import { HelaTuren } from '@/moduler/mat/komponenter/HelaTuren'
import { LaggTillHelaTuren } from '@/moduler/mat/komponenter/LaggTillHelaTuren'
import { helaTurenPaDagen, helaTurensEnergi, LAGETEXT, SNACKS_OCH_FIKA, type Snabbval } from '@/moduler/mat/logik/helaTuren'
import { ingenBar, vemBarMatenAdress } from '@/moduler/mat/logik/vemBar'
import { useDetaljParam } from '@/hooks/useDetaljParam'
import type { Kostinfo } from '@/moduler/mat/logik/kost'
import { kostinfoForVara } from '@/moduler/mat/logik/varukatalog'
import { kostForNamn, kostForNamngivetLivsmedel } from '@/moduler/mat/logik/livsmedelsgrupper'
import { atareFor, bararval, dagarUtanforTuren, dagssummor, HUVUDMALTIDER, MALTIDER, maltidsrutaId, matdagar, matstatus, matsummering, platsText, rattPerPortion, ratterSomSaknar, saknadeMaltider, saknasPerPerson, turlage, type Matdag as Dag, type Matstatus } from '@/moduler/mat/logik/mat'
import { barradUtanBarare, kortaNamn, kortnamn, kortDatum, tolkaVisa, rutnyckel, statusdelar, turkost, utfallningsnyckel, type Personbehov, type Statusmal } from '@/moduler/mat/logik/matsedel'
import { dagensDatum } from '@/lib/datum'
import { handlingslista, inkopsraknare, matviktPerBarare, onodigaKop, type Handlarad } from '@/moduler/mat/logik/handlingslista'
import { personfarger } from '@/lib/personfarg'
import type { DeltagareRad, Maltid, Maltidsrad, Turmatrad } from '@/lib/typer'
import { matvikter } from '@/moduler/mat/logik/matvikt'

/**
 * Turens flik Mat i två delar: Matsedel (statusraden, rutnätet, kostbehoven och summeringen) och Inköpslista
 * (?del=inkop). Vem som bär maten och gasen finns på fliken Packning. Ägare och redigerare ändrar, läsare ser.
 */
export function TurMat() {
  const { tur, deltagare } = useTur()
  const { lage, laddaOm } = useMatplan(tur.id)
  const dagar = useMemo(() => matdagar(tur.dagar, tur.reservdagar), [tur.dagar, tur.reservdagar])
  // I statusraden räknas en måltid som planerad först när alla som deltar har mat i den.
  const personer = deltagare.filter((d) => d.typ === 'person').map((d) => d.id)
  const status =
    lage.lage === 'klar'
      ? matstatus(
          dagar,
          lage.plan.maltider.filter((m) => lage.plan.ratter.some((r) => r.id === m.ratt_id)),
          { atare: lage.plan.atare, personer },
        )
      : null

  return (
    <div className="space-y-5 lg:space-y-6">
      {dagar.length === 0 ? (
        <TomtLage
          rubrik="Hur många dagar är turen?"
          text="Matplanen delas upp dag för dag. Ange antalet vandringsdagar i översikten först."
          knapp={
            <Link to={turdelAdress(tur.id, 'oversikt')} className={knappStil({ variant: 'outline' })}>
              Till översikten
            </Link>
          }
        />
      ) : lage.lage === 'laddar' ? (
        <Laddar text="Hämtar matplanen" className="space-y-4">
          <Skelett className="h-48 rounded-yta" />
          <Skelett className="h-72 rounded-ruta" />
        </Laddar>
      ) : lage.lage === 'fel' ? (
        <Laddfel vad="matplanen" onForsokIgen={laddaOm} />
      ) : (
        <Matplanvy plan={lage.plan} dagar={dagar} laddaOm={laddaOm} planerade={status} />
      )}
    </div>
  )
}

/** Kostbehoven med deltagarnas namn, för varningarna. Bara personer som finns kvar i turen. */
function behovMedNamn(plan: Matplan, deltagare: readonly DeltagareRad[]): Personbehov[] {
  return plan.kostbehov.flatMap((k) => {
    const d = deltagare.find((x) => x.id === k.deltagare_id)
    return d ? [{ ...k, namn: d.namn }] : []
  })
}

function Matplanvy({ plan, dagar, laddaOm, planerade }: { plan: Matplan; dagar: Dag[]; laddaOm: () => Promise<void>; planerade: Matstatus | null }) {
  const { tur, deltagare, minRoll, mittUserId } = useTur()
  const kanAndra = rollKanAndra(minRoll)
  const [sok, setSok] = useSearchParams()
  const { hash, state } = useLocation()
  const dagen = useDetaljParam('dagen')
  const del = sok.get('del') === 'inkop' ? 'inkop' : 'matsedel'

  // Äldre adresser: #inkopslista, ?ruta=2-lunch och ?dag=2&maltid=lunch från Hem, Matplanering och Nästa steg, som
  // öppnar dagen med måltiden.
  useEffect(() => {
    if (hash !== '#inkopslista' && !sok.has('maltid') && !sok.has('ruta')) return
    const maltid = MALTIDER.find((m) => m.nyckel === sok.get('maltid'))?.nyckel
    const p = new URLSearchParams(sok)
    p.delete('maltid')
    p.delete('ruta')
    if (hash === '#inkopslista') p.set('del', 'inkop')
    else if (sok.has('ruta')) p.set('dagen', sok.get('ruta')!)
    else if (maltid && dagar.some((d) => String(d.dag) === sok.get('dag'))) p.set('dagen', rutnyckel(Number(sok.get('dag')), maltid))
    setSok(p, { replace: true, state })
  }, [hash, sok, setSok, state, dagar])

  const [valjer, setValjer] = useState<{ dag: Dag; maltid: Maltid; sok?: string } | null>(null)
  // Rätten statusraden ledde till. n gör att samma rätt kan markeras igen.
  const [markerad, setMarkerad] = useState<{ nyckel: string; n: number } | null>(null)
  const [andrar, setAndrar] = useState<readonly Maltidsrad[] | null>(null)
  // Raderna med en egen rätt som ändras från dagvyn: Lägg till ingredienser eller Ändra rätten.
  const [andrarRatt, setAndrarRatt] = useState<readonly Maltidsrad[] | null>(null)
  // Hela turen: saken vars bärare, ätare och mängd väljs, saken som ändras och Lägg till.
  const [vemTur, setVemTur] = useState<Turmatrad | null>(null)
  const [andrarTur, setAndrarTur] = useState<Turmatrad | null>(null)
  const [laggerTur, setLaggerTur] = useState<{ start: Snabbval | null } | null>(null)
  // Det som togs bort ur Hela turen senast, för Ångra.
  const [borttagenTur, setBorttagenTur] = useState<{ rad: Turmatrad; atare: string[]; namn: string } | null>(null)
  const [aterstallerTur, setAterstallerTur] = useState(false)
  const [fel, setFel] = useState<string | null>(null)
  // En kort text om vad som hände när ett recept lades i turen och namnet redan fanns.
  const [besked, setBesked] = useState<string | null>(null)
  // Räknas upp när statusraden leder till kostbehoven, så att de visas och ens egen knapp får fokus.
  const [visaKost, setVisaKost] = useState(0)
  useEffect(() => {
    if (visaKost === 0) return
    const el = document.getElementById('kostbehov')
    el?.querySelector('details')?.setAttribute('open', '')
    el?.scrollIntoView({ block: 'center' })
    el?.querySelector<HTMLElement>('button[data-egna-kostbehov], [data-egna-kostbehov] button')?.focus({ preventScroll: true })
  }, [visaKost])

  // Dagen som kopieras till fler dagar, och det som kopierades senast, för Ångra.
  const [kopierar, setKopierar] = useState<Dag | null>(null)
  const [kopierade, setKopierade] = useState<{ ids: string[]; text: string } | null>(null)
  const [angrarKopia, setAngrarKopia] = useState(false)

  const mittSkafferi = useTurensSkafferi(tur, plan, mittUserId)
  const jag = deltagare.find((d) => d.user_id === mittUserId)
  const minProfilkost = useProfilkost(mittUserId, jag?.id ?? null)
  const mittDeltagareId = jag?.id ?? null

  // Personerna i turens ordning, med en färg var. Bara personer bär och äter rätterna.
  const folk = useMemo(() => {
    const lista = deltagare.filter((d) => d.typ === 'person').map((d) => ({ id: d.id, namn: d.namn }))
    return { personer: lista, farger: personfarger(lista.map((p) => p.id)), korta: kortaNamn(lista) }
  }, [deltagare])
  const personIds = folk.personer.map((p) => p.id)
  const behov = useMemo(() => behovMedNamn(plan, deltagare), [plan, deltagare])

  const perPortion = useMemo(() => new Map(plan.ratter.map((r) => [r.id, rattPerPortion(r, plan)])), [plan])
  const ratter = useMemo(() => {
    const varor = new Map(plan.varor.map((v) => [v.id, v]))
    const ingredienser = new Map<string, string[]>()
    const kost = new Map<string, (Kostinfo | null)[]>()
    for (const i of plan.ingredienser) {
      const vara = varor.get(i.vara_id)
      if (!vara) continue
      ingredienser.set(i.ratt_id, [...(ingredienser.get(i.ratt_id) ?? []), vara.namn])
      // En vara ur varukatalogen har kända allergener. En vara som heter som ett livsmedel varnar för det livsmedlet
      // innehåller. Andra ingredienser är okända.
      const katalog = vara.varukatalog_id ? plan.varukatalog.get(vara.varukatalog_id) : undefined
      const livsmedel = katalog ? undefined : plan.livsmedel?.get(vara.namn.toLowerCase())
      kost.set(i.ratt_id, [...(kost.get(i.ratt_id) ?? []), katalog ? kostinfoForVara(katalog) : livsmedel ? kostForNamngivetLivsmedel(livsmedel) : kostForNamn(vara.namn)])
    }
    return { ratter: new Map(plan.ratter.map((r) => [r.id, r])), perPortion, pasar: plan.pasar, ingredienser, kost }
  }, [plan, perPortion])
  const data: Matsedelsdata = {
    maltider: plan.maltider,
    atare: plan.atare,
    uppslag: ratter,
    behov,
    personer: folk.personer,
    farger: folk.farger,
    kanAndra,
    korta: folk.korta,
    visa: tolkaVisa(sok.get('visa'), sok.get('min'), folk.personer, mittDeltagareId),
  }
  const datum = (dag: Dag) => (dag.reserv ? null : dagensDatum(tur.avresa, dag.dag))
  const summor = dagssummor(plan, dagar, personIds)
  // Matvikten räknas som inköpslistan: var och en bär det hen köper, i hela påsar. Hundarna bär sin egen mat.
  const matvikt = matviktPerBarare(plan, dagar, personIds)
  const hundmat = matvikter(0, plan.matdeltagare, dagar.length)
  const perPerson = deltagare
    .map((d) => ({ id: d.id, namn: d.namn, g: (matvikt.perBarare.get(d.id) ?? 0) + (hundmat.get(d.id) ?? 0) }))
    .filter((p) => p.g > 0)
  const inkop = handlingslista(plan, dagar, personIds)
  // Samma räkning som "x av y klara" i listan: allt som ska köpas, också det som ingen köper än.
  const raknare = inkopsraknare(inkop)
  const attKopa = raknare.totalt - raknare.klara

  async function taBort(rad: Pick<Maltidsrad, 'id'>): Promise<boolean> {
    if (!(await taBortUrMaltid(rad.id))) {
      setFel('Det gick inte att ta bort rätten ur måltiden. Kontrollera uppkopplingen och försök igen.')
      return false
    }
    setFel(null)
    await laddaOm()
    return true
  }

  async function taBortTur(rad: Turmatrad): Promise<boolean> {
    const atare = plan.atare.filter((a) => a.maltid_id === rad.id).map((a) => a.deltagare_id)
    const namn = plan.ratter.find((r) => r.id === rad.ratt_id)?.namn ?? 'Saken'
    if (!(await taBort(rad))) return false
    setBorttagenTur({ rad, atare, namn })
    // Raden försvinner, så fokus går till Ångra.
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-angra-turen] button')?.focus())
    return true
  }

  async function aterstallTur() {
    if (!borttagenTur) return
    setAterstallerTur(true)
    const ok = await aterstallTurrad(tur.id, borttagenTur.rad, borttagenTur.atare)
    setFel(ok ? null : 'Det gick inte att lägga tillbaka saken. Kontrollera uppkopplingen och försök igen.')
    await laddaOm()
    setAterstallerTur(false)
    if (ok) setBorttagenTur(null)
  }

  const kopieunderlag = { maltider: plan.maltider, atare: plan.atare, ratter: ratter.ratter }
  const onKopiera = (dag: Dag) => (kanAndra && kanFa(dag.dag, dagar, kopieunderlag).length > 0 ? () => setKopierar(dag) : null)
  // Den senaste dagen med både frukost, lunch och middag föreslås när minst två dagar har allt tomt.
  const fardigDag = kanAndra
    ? dagar.findLast((d) => !d.reserv && dagar.filter((x) => !x.reserv && HUVUDMALTIDER.every((m) => fyllsI(d.dag, x.dag, kopieunderlag).includes(m))).length > 1)
    : undefined

  async function kopiera(fran: Dag, till: number[]): Promise<boolean> {
    const rader = kopieradDag(fran.dag, till, kopieunderlag, () => crypto.randomUUID())
    if (!(await laggInKopierade(tur.id, rader))) {
      await laddaOm()
      return false
    }
    await laddaOm()
    setFel(null)
    setBesked(null)
    setKopierar(null)
    setKopierade({ ids: rader.map((r) => r.id), text: `Maten från ${fran.namn.toLowerCase()} ligger nu också på ${till.length === 1 ? '1 dag' : `${till.length} dagar`} till.` })
    return true
  }

  async function angraKopia() {
    if (!kopierade) return
    setAngrarKopia(true)
    const ok = await taBortRader(kopierade.ids)
    setFel(ok ? null : 'Det gick inte att ångra. Kontrollera uppkopplingen och försök igen.')
    await laddaOm()
    setAngrarKopia(false)
    if (ok) setKopierade(null)
  }

  async function aterstall(rad: Maltidsrad, atare: readonly string[]): Promise<boolean> {
    const ok = await aterstallRad(tur.id, rad, atare)
    setFel(ok ? null : 'Det gick inte att lägga tillbaka rätten. Kontrollera uppkopplingen och försök igen.')
    await laddaOm()
    return ok
  }

  /**
   * Sparar det som valdes i en rad i inköpslistan. En vara ur en rätt bockas av hos köparen med den som tar med den
   * hemifrån. En vara för hand ändras direkt av ägare och redigerare, och köparen bockar sin egen med bocka_inkopsvara.
   */
  async function sparaVaruandring(rad: Handlarad, a: Varuandring): Promise<boolean> {
    // Tas den inte längre med hemifrån blir den att köpa igen.
    const klar = a.hemifran ? false : rad.hemifranAv ? false : rad.klart
    if (rad.typ === 'hand') {
      if (kanAndra) return andraHandvara(rad.id, { ...a.hand, hemifran: a.hemifran, klar })
      return bockaHandvara(rad.id, klar, a.hemifran)
    }
    if (!rad.kopare) return false
    if (a.hemifran) return bockaInkop(tur.id, rad.kopare, rad.typ, rad.id, true, rad.mangd, a.hemifran)
    if (rad.hemifranAv) return bockaInkop(tur.id, rad.kopare, rad.typ, rad.id, false, rad.mangd)
    return true
  }

  /** Efter en ändring: hämta om även när bara en del gick igenom, så att det som gick syns. */
  async function ochLaddaOm(ok: boolean): Promise<boolean> {
    await laddaOm()
    return ok
  }

  function bytDel(ny: 'matsedel' | 'inkop') {
    const p = new URLSearchParams(sok)
    p.delete('dagen')
    if (ny === 'inkop') p.set('del', 'inkop')
    else p.delete('del')
    setSok(p, { replace: true, state })
  }

  function valjPerson(id: string | null) {
    const p = new URLSearchParams(sok)
    p.delete('min')
    if (id) p.set('visa', id)
    else p.delete('visa')
    setSok(p, { replace: true, state })
  }

  /** Till Snacks och basvaror: under dagarna på datorn, och den egna knappen bland dagarna i mobilen. */
  function visaSnacks() {
    const p = new URLSearchParams(sok)
    p.set('dag', 'turen')
    setSok(p, { replace: true, state })
    // Två bildrutor senare, när mobilen har bytt till Snacks.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>('[data-snacks]')
        el?.scrollIntoView({ block: 'center' })
        el?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
      }),
    )
  }

  function gaTill(mal: Statusmal) {
    if (mal.typ === 'inkop') bytDel('inkop')
    else if (mal.typ === 'turen') visaSnacks()
    else if (mal.typ === 'kostbehov') setVisaKost((n) => n + 1)
    else if (mal.typ === 'maltid') {
      setMarkerad(mal.rattId ? (m) => ({ nyckel: utfallningsnyckel(mal.dag, mal.maltid, mal.rattId!), n: (m?.n ?? 0) + 1 }) : null)
      const nyckel = rutnyckel(mal.dag, mal.maltid)
      if (dagen.id) dagen.byt(nyckel)
      else dagen.oppna(nyckel)
    }
  }

  // Det som bara vissa personer saknar. Det som saknas för alla står redan i summeringen.
  const forAlla = new Set(saknadeMaltider(dagar, plan.maltider).map((p) => `${p.dag.dag}:${p.maltid}`))
  const saknasPerson = [...saknasPerPerson(plan, dagar, personIds)]
    .map(([id, platser]) => ({ namn: folk.personer.find((p) => p.id === id)!.namn, platser: platser.filter((p) => !forAlla.has(`${p.dag.dag}:${p.maltid}`)) }))
    .filter((x) => x.platser.length > 0)

  return (
    <div className="space-y-5 lg:space-y-6">
      {!kanAndra && (
        <p className="text-muted-foreground">
          Du är läsare. Du kan se matsedeln, ange dina kostbehov och bocka av det du köper. Under Packning kan du ta och släppa rätter åt dig själv. Ägare och redigerare ändrar resten.
        </p>
      )}

      {/* Matsedel och Inköpslista, och på matsedeln vems mat som visas, på samma rad. */}
      <div className="flex items-center gap-2 sm:gap-4">
        <Delval
          etikett="Del av maten"
          delar={[
            { nyckel: 'matsedel', namn: 'Matsedel' },
            { nyckel: 'inkop', namn: 'Inköpslista', antal: attKopa, antalEtikett: 'kvar att köpa' },
          ]}
          vald={del}
          onValj={bytDel}
          className="min-w-0 flex-1 sm:max-w-sm"
        />
        {del === 'matsedel' && folk.personer.length > 1 && (
          <Personfilter personer={folk.personer} jag={mittDeltagareId} vald={data.visa} onValj={valjPerson} className="w-[10.25rem] shrink-0 sm:ml-auto sm:w-56" />
        )}
      </div>

      {fel && (
        <p role="alert" className="text-destructive">
          {fel}
        </p>
      )}
      <p role="status" className={besked ? 'rounded-md bg-primary-soft px-4 py-3 text-sm' : 'sr-only'}>
        {besked}
      </p>

      {del === 'inkop' ? (
        <Inkopslista
          rader={inkop}
          personer={folk.personer}
          farger={folk.farger}
          kanAndra={kanAndra}
          mittDeltagareId={mittDeltagareId}
          skafferi={mittSkafferi.egnaRader}
          bokade={mittSkafferi.bokat}
          avresa={tur.avresa}
          utskrift={`${turdelAdress(tur.id, 'mat')}/inkopslista`}
          onodiga={onodigaKop(plan, inkop, personIds)}
          onTaBortKop={async (k) => ochLaddaOm(await bockaInkop(tur.id, k.kopare, k.typ, k.id, false, k.mangd ?? ''))}
          onBocka={async (rad, klart) => {
            if (rad.typ === 'hand') return ochLaddaOm(await (kanAndra ? andraHandvara(rad.id, { klar: klart }) : bockaHandvara(rad.id, klart, null)))
            if (!rad.kopare) return false
            return ochLaddaOm(await bockaInkop(tur.id, rad.kopare, rad.typ, rad.id, klart, rad.mangd))
          }}
          onAndra={async (rad, a) => ochLaddaOm(await sparaVaruandring(rad, a))}
          onLaggTill={async (v) => ochLaddaOm(await laggTillHandvara(tur.id, v))}
          onTaBortHand={async (id) => ochLaddaOm(await taBortHandvara(id))}
          onAvdelning={async (varaId, avdelning) => ochLaddaOm(await sattAvdelning(varaId, avdelning))}
          utanBarare={barradUtanBarare(plan, dagar).map((r) => {
            const ratt = plan.ratter.find((x) => x.id === r.rattId)
            return ratt ? { ...r, namn: kortnamn(ratt, data.uppslag.pasar) } : r
          })}
          onValjBarare={(r) => {
            // Matsedeln med dagvyn öppen på den första platsen och rätten utfälld. Stäng går tillbaka till inköpslistan.
            const { dag, maltid } = r.platser[0]
            setMarkerad((m) => ({ nyckel: utfallningsnyckel(dag.dag, maltid, r.rattId), n: (m?.n ?? 0) + 1 }))
            const p = new URLSearchParams(sok)
            p.delete('del')
            p.set('dagen', rutnyckel(dag.dag, maltid))
            setSok(p, { state: { panel: true, djup: 1 } })
          }}
        />
      ) : (
        <>
          {turensLage(tur, lokaltDatum()) !== 'tidigare' && <LardomarFran turId={tur.id} amnen={['mat']} />}
          <Statusrad
            delar={statusdelar(
              dagar,
              data,
              {
                attKopa,
                turmat: plan.turmat,
                // Samma rader som Ingen bär än i Vem bär maten, med reservdagarna och Hela turen.
                utanBarare: ingenBar(plan, dagar).length,
                egnaKostbehovSaknas: !!jag && kanAndraKostbehov({ typ: jag.typ, userId: jag.user_id }, mittUserId) && !plan.kostbehov.some((k) => k.deltagare_id === jag.id),
              },
              (dag) => datum(dag)?.split(' ')[0] ?? null,
            )}
            packning={vemBarMatenAdress(turdelAdress(tur.id, 'packning'))}
            planerade={planerade}
            forslag={fardigDag && !kopierade ? { text: `Samma mat som ${fardigDag.namn.toLowerCase()} på fler dagar`, onValj: () => setKopierar(fardigDag) } : null}
            onMal={gaTill}
          />

          <div role="status" className="empty:hidden">{kopierade && <Angra namn="" text={kopierade.text} onAngra={() => void angraKopia()} sparar={angrarKopia} />}</div>

          <Matsedel
            dagar={dagar}
            data={data}
            datum={datum}
            markerad={markerad}
            perPortion={perPortion}
            ingredienser={ratter.ingredienser}
            atgarder={{
              onLaggTill: (dag, maltid, sok) => {
                setBesked(null)
                setKopierade(null)
                setValjer({ dag, maltid, sok })
              },
              onTaBort: taBort,
              onVem: setAndrar,
              onAndraRatt: setAndrarRatt,
            }}
            onAterstall={aterstall}
            onKopiera={onKopiera}
            energi={(dag) => {
              const s = summor.find((x) => x.dag.dag === dag.dag)
              return s ? { kcal: s.naring.kcal, minst: s.naring.ofullstandig } : null
            }}
            turband={{
              ...helaTurenPaDagen(plan, personIds, dagar.filter((d) => !d.reserv).length, data.visa),
              onLaggTill: kanAndra ? () => setLaggerTur({ start: null }) : null,
              // Panelen öppnas ovanpå dagvyn, som står kvar efter Spara och Avbryt.
              onVem: kanAndra ? (id) => setVemTur(plan.turmat.find((m) => m.id === id) ?? null) : null,
            }}
            helaTuren={(utanRubrik) => (
              <HelaTuren
                turmat={plan.turmat}
                ingredienser={plan.ingredienser}
                data={data}
                utanRubrik={utanRubrik}
                borttagen={borttagenTur?.namn ?? null}
                aterstaller={aterstallerTur}
                onLaggTill={(start) => setLaggerTur({ start })}
                onVem={setVemTur}
                onAngra={() => void aterstallTur()}
              />
            )}
          />

          <MaltiderUtanforTuren dagar={dagarUtanforTuren(dagar, plan.maltider)} maltider={plan.maltider} ratter={plan.ratter} kanAndra={kanAndra} onTaBort={(rad) => void taBort(rad)} />

          <div className="grid items-start gap-4 lg:grid-cols-2">
            <div id="kostbehov" className="min-w-0 scroll-mt-6">
              <Kostbehov
                deltagare={deltagare}
                farger={folk.farger}
                kostbehov={plan.kostbehov}
                mittUserId={mittUserId}
                profil={minProfilkost.lage.lage === 'klar' ? { varden: minProfilkost.lage.profil, dold: minProfilkost.lage.dold } : null}
                onDolj={async (id, dolj) => {
                  const ok = await doljProfilkost(id, dolj)
                  if (ok) await Promise.all([laddaOm(), minProfilkost.laddaOm()])
                  return ok
                }}
                // Panelen visar själv felet om det inte gick att spara.
                onSpara={async (b) => {
                  const ok = await sparaKostbehov(b)
                  if (ok) await laddaOm()
                  return ok
                }}
                onTaBort={async (id) => {
                  const ok = await taBortKostbehov(id)
                  if (ok) await laddaOm()
                  return ok
                }}
              />
            </div>
            <Matsummering
              summering={matsummering(summor)}
              helaTuren={helaTurensEnergi(plan, personIds, dagar.filter((d) => !d.reserv).length)}
              saknade={ratterSomSaknar(plan, dagar)}
              saknasPerson={saknasPerson}
              totaltG={matvikt.totalt}
              perPerson={perPerson}
              inteFordelat={matvikt.inteFordelat}
              namnFor={(id) => (folk.personer.length > 1 ? folk.personer.find((p) => p.id === id)?.namn : undefined)}
            />
          </div>
        </>
      )}

      {kopierar && (
        <KopieraDag
          dag={kopierar}
          dagar={dagar}
          data={data}
          datum={(d) => (datum(d) ? kortDatum(datum(d)!) : null)}
          onSpara={(till) => kopiera(kopierar, till)}
          onStang={() => setKopierar(null)}
        />
      )}

      {andrar && andrar.length > 0 && (
        <RadPanel
          rubrik={plan.ratter.find((r) => r.id === andrar[0].ratt_id)?.namn ?? 'Rätten'}
          undertext={(() => {
            const dag = dagar.find((d) => d.dag === andrar[0].dag)
            const plats = dag ? platsText({ dag, maltid: andrar[0].maltid }) : ''
            return andrar.length > 1 ? `${plats}, ${andrar.length} st` : plats
          })()}
          personer={folk.personer}
          farger={folk.farger}
          barsAv={bararval(andrar[0])}
          atare={plan.atare.filter((a) => a.maltid_id === andrar[0].id).map((a) => a.deltagare_id)}
          onStang={() => setAndrar(null)}
          aterfokus={() => document.getElementById(maltidsrutaId(andrar[0].dag, andrar[0].maltid))}
          onSpara={async (barsAv, atare) => {
            const ids = andrar.map((r) => r.id)
            const ok = (await sattBarare(ids, barsAv)) && (await sattAtare(tur.id, ids, atare))
            await laddaOm()
            return ok
          }}
        />
      )}

      {andrarRatt && andrarRatt.length > 0 && (() => {
        const rad = andrarRatt[0]
        const dag = dagar.find((d) => d.dag === rad.dag)
        const antal = atareFor(rad.id, plan.atare, personIds).length
        const dagtext = dag ? (datum(dag) ? kortDatum(datum(dag)!) : dag.namn.toLowerCase()) : ''
        const maltidsnamn = MALTIDER.find((m) => m.nyckel === rad.maltid)!.etikett
        return (
          <AndraRatt
            plan={plan}
            rattId={rad.ratt_id}
            portioner={Math.max(1, antal)}
            sammanhang={`${maltidsnamn}, ${dagtext}, äts av ${antal}`}
            aterfokus={() => document.getElementById(maltidsrutaId(rad.dag, rad.maltid))}
            laddaOm={laddaOm}
            onStang={() => setAndrarRatt(null)}
          />
        )
      })()}

      {vemTur && (
        <RadPanel
          rubrik={plan.ratter.find((r) => r.id === vemTur.ratt_id)?.namn ?? 'Saken'}
          undertext={SNACKS_OCH_FIKA}
          personer={folk.personer}
          farger={folk.farger}
          barsAv={bararval(vemTur)}
          atare={plan.atare.filter((a) => a.maltid_id === vemTur.id).map((a) => a.deltagare_id)}
          lage={turlage(vemTur)}
          varningar={turkost(vemTur, data, data.visa).varningar}
          onStang={() => setVemTur(null)}
          onAndra={() => {
            setVemTur(null)
            setAndrarTur(vemTur)
          }}
          onTaBort={async () => {
            const ok = await taBortTur(vemTur)
            if (ok) setVemTur(null)
            return ok
          }}
          onSpara={async (barsAv, atare, lage) => {
            const ids = [vemTur.id]
            // Bäraren och mängden sparas tillsammans, eftersom det som är för hela gruppen aldrig har Alla delar.
            const ok = (await sattBarare(ids, barsAv, lage)) && (await sattAtare(tur.id, ids, atare))
            await laddaOm()
            return ok
          }}
        />
      )}

      {andrarTur && (
        <AndraRatt
          plan={plan}
          rattId={andrarTur.ratt_id}
          portioner={1}
          sammanhang={`${SNACKS_OCH_FIKA}, mängden ${LAGETEXT[turlage(andrarTur)]}`}
          laddaOm={laddaOm}
          onStang={() => setAndrarTur(null)}
        />
      )}

      {laggerTur && (
        <LaggTillHelaTuren
          start={laggerTur.start}
          personer={folk.personer}
          farger={folk.farger}
          mittDeltagareId={mittDeltagareId}
          vandringsdagar={dagar.filter((d) => !d.reserv).length}
          varor={plan.varor}
          onStang={() => setLaggerTur(null)}
          onSpara={async (namn, rader, lage, atare, barsAv) => {
            const sist = Math.max(-1, ...plan.turmat.map((m) => m.sortering)) + 1
            const id = await laggIHelaTuren(tur.id, namn, rader, lage, sist, barsAv, atare)
            if (!id) return false
            await laddaOm()
            setLaggerTur(null)
            return true
          }}
        />
      )}

      {valjer && (
        <LaggTillRatt
          plan={plan}
          dagar={dagar}
          valjer={valjer}
          behov={behov}
          perPortion={perPortion}
          personer={folk.personer}
          farger={folk.farger}
          mittDeltagareId={mittDeltagareId}
          mittSkafferi={mittSkafferi}
          laddaOm={laddaOm}
          onLagd={(text, felet) => {
            setBesked(text)
            setFel(felet)
            setValjer(null)
          }}
          onStang={() => setValjer(null)}
        />
      )}
    </div>
  )
}
