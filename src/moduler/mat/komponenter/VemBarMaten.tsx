import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { VemTarMedVad, type Angring } from '@/moduler/mat/komponenter/VemTarMedVad'
import { sattBarare, slappRader, taRader, type Matplan } from '@/moduler/mat/hookar/useMatplan'
import { matviktPerBarare } from '@/moduler/mat/logik/handlingslista'
import { ALLA_DELAR, harReservmat, inkopsadress, vemBarVad, type Barrad, type Matdag } from '@/moduler/mat/logik/mat'
import { kortnamn } from '@/moduler/mat/logik/matsedel'
import { barradVikt, fordelaJamnt, ingenBar, lattast, medBarare, VEM_BAR_MATEN, viktPerPerson, type Fordelning } from '@/moduler/mat/logik/vemBar'
import { kanAndra as rollKanAndra, useTur } from '@/moduler/turer'
import { personfarger } from '@/lib/personfarg'

/**
 * Vem som bär maten, på fliken Packning. Läser matplanen och sparar bäraren på raderna i den, så att vikten,
 * inköpslistan och matsedeln följer med. Det man trycker på syns direkt, innan planen har hämtats om, och går att
 * ångra. Statusraden i matfliken leder hit med #vem-bar-maten.
 */
export function VemBarMaten({
  plan,
  dagar,
  laddaOm,
  utrustning,
}: {
  plan: Matplan
  dagar: readonly Matdag[]
  laddaOm: () => Promise<void>
  /** Utrustningen varje person bär enligt packlistan (gemensamt och Alltid med inräknat), och saknade vikter. */
  utrustning: ReadonlyMap<string, { gram: number; saknas: number }>
}) {
  const { tur, deltagare, minRoll, mittUserId } = useTur()
  const kanAndra = rollKanAndra(minRoll)
  const mitt = deltagare.find((d) => d.user_id === mittUserId)?.id ?? null
  // Bara personer bär maten. Hundarna bär sin egen.
  const personer = deltagare.filter((d) => d.typ === 'person').map((d) => ({ id: d.id, namn: d.namn }))
  const personIds = personer.map((p) => p.id)
  const vandringsdagar = dagar.filter((d) => !d.reserv).length

  // Bärarna man just har valt, tills planen har hämtats om.
  const [andrat, setAndrat] = useState<ReadonlyMap<string, string | null>>(new Map())
  const visad = useMemo(() => medBarare(plan, andrat), [plan, andrat])
  // Med Alla delar står varje persons del hos personen.
  const rader = vemBarVad(visad, dagar, personIds)
  const saknar = ingenBar(visad, dagar)
  const vikter = matviktPerBarare(visad, dagar, personIds).perBarare
  const viktFor = (r: Barrad) => barradVikt(r, visad, personIds, vandringsdagar)
  const personvikter = viktPerPerson(personIds, vikter, utrustning, rader, viktFor)
  const [forslag, setForslag] = useState<Fordelning[] | null>(null)
  const [angring, setAngring] = useState<Angring | null>(null)
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState(false)

  const namn = (rattId: string) => {
    const ratt = plan.ratter.find((r) => r.id === rattId)
    return ratt ? kortnamn(ratt, plan.pasar) : 'Rätten'
  }
  const personnamn = (id: string) => personer.find((p) => p.id === id)?.namn ?? 'En tidigare deltagare'

  // Statusraden i matfliken leder hit. Listan finns först när matplanen har hämtats, så sidan skrollar hit då.
  const { hash } = useLocation()
  const ankare = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (hash === `#${VEM_BAR_MATEN}`) ankare.current?.scrollIntoView({ block: 'start' })
  }, [hash])

  /**
   * Sparar bärarna för raderna (en deltagare, ALLA_DELAR eller null). Som läsare med ta_ratt och slapp_ratt, som bara gäller en själv, annars direkt.
   * Hämtar om även när bara en del gick igenom, så att det som gick syns.
   */
  async function spara(andringar: ReadonlyMap<string, string | null>): Promise<boolean> {
    setSparar(true)
    setFel(false)
    setAndrat((a) => new Map([...a, ...andringar]))
    const perBarare = new Map<string | null, string[]>()
    for (const [id, b] of andringar) perBarare.set(b, [...(perBarare.get(b) ?? []), id])
    const svar = await Promise.all(
      [...perBarare].map(([b, ids]) => (kanAndra ? sattBarare(ids, b) : b === null ? slappRader(ids) : taRader(ids))),
    )
    await laddaOm()
    setAndrat((a) => new Map([...a].filter(([id]) => !andringar.has(id))))
    setSparar(false)
    const ok = svar.every(Boolean)
    setFel(!ok)
    return ok
  }

  async function ge(rad: Barrad, person: string) {
    const ok = await spara(new Map(rad.maltidIds.map((id) => [id, person])))
    const text = person === ALLA_DELAR ? `Var och en bär sin del av ${namn(rad.rattId)}.` : `${personnamn(person)} bär ${namn(rad.rattId)}.`
    setAngring(ok ? { text, ids: rad.maltidIds } : null)
  }

  async function anvand() {
    if (!forslag) return
    const andringar = new Map(forslag.flatMap((f) => f.rader.flatMap((r) => r.maltidIds.map((id) => [id, f.person] as const))))
    setForslag(null)
    const ok = await spara(andringar)
    const antal = forslag.reduce((s, f) => s + f.rader.length, 0)
    setAngring(ok ? { text: `Fördelat på ${forslag.length} ${forslag.length === 1 ? 'person' : 'personer'}, ${antal} ${antal === 1 ? 'rätt' : 'rätter'}.`, ids: [...andringar.keys()] } : null)
  }

  async function angra() {
    if (!angring) return
    if (await spara(new Map(angring.ids.map((id) => [id, null])))) setAngring(null)
  }

  return (
    <div id={VEM_BAR_MATEN} ref={ankare} className="scroll-mt-6">
      <VemTarMedVad
        rader={rader}
        saknar={saknar}
        personer={personer}
        farger={personfarger(personIds)}
        personvikter={personvikter}
        lattast={lattast(personvikter, personIds)}
        viktFor={viktFor}
        namn={namn}
        reservmat={harReservmat(plan, dagar)}
        inkopslista={inkopsadress(tur.id)}
        mittDeltagareId={mitt}
        kanAndra={kanAndra}
        sparar={sparar}
        fel={fel}
        forslag={forslag}
        angring={angring}
        onGe={(r, p) => void ge(r, p)}
        onSlapp={(r) => {
          setAngring(null)
          void spara(new Map(r.maltidIds.map((id) => [id, null])))
        }}
        onForesla={() => {
          setAngring(null)
          // Fördela jämnt räknar på totalvikten, med utrustningen.
          setForslag(fordelaJamnt(saknar, visad, personIds, vandringsdagar, new Map([...personvikter].map(([p, v]) => [p, v.totalt]))))
        }}
        onAnvand={() => void anvand()}
        onAvbryt={() => setForslag(null)}
        onAngra={() => void angra()}
      />
    </div>
  )
}
