import { useId, useState, type FormEvent } from 'react'
import { Minus, Plus } from 'lucide-react'
import { Ikon } from '@/components/ikoner/Ikon'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Input } from '@/components/ui/input'
import { textknappStil } from '@/components/ui/knappStil'
import { Panel } from '@/components/ui/panel'
import { Segmentval } from '@/components/ui/segmentval'
import { Select } from '@/components/ui/select'
import { IngrediensSok, LIVSMEDEL_KALLA } from '@/moduler/mat/komponenter/IngrediensSok'
import { SNABBVALSIKON } from '@/moduler/mat/komponenter/maltidsikon'
import { VemAterOchBar, type Person } from '@/moduler/mat/komponenter/VemAterOchBar'
import { useVanligaIngredienser } from '@/moduler/mat/hookar/useVanligaIngredienser'
import { useVarukatalogSort } from '@/moduler/mat/hookar/useVarukatalogForslag'
import { arEnhet, ENHETER } from '@/moduler/mat/logik/handla'
import {
  forvalFor,
  LAGETEXT,
  MANGDVAL,
  MAX_TURNAMN,
  SNABBVAL,
  SNACKS_OCH_FIKA,
  SNACKS_TEXT,
  snabbmangd,
  snabbvaror,
  standardTurbarare,
  stega,
  stEtikett,
  talText,
  tolkaTurfalt,
  turSammanfattning,
  VEMVAL,
  type Koppling,
  type Snabbval,
} from '@/moduler/mat/logik/helaTuren'
import { ALLA_DELAR, tolkaTal, type TolkadIngrediens, type Turlage } from '@/moduler/mat/logik/mat'
import { varunamnFor, visningsnamn } from '@/moduler/mat/logik/varukatalog'
import { vanligMedNamn } from '@/moduler/mat/logik/vanligaIngredienser'
import type { Vara } from '@/lib/typer'

type Vem = 'alla' | 'jag' | 'valda'

/** Det som står i kortet under Vad efter ett val: namnet, var näringen kommer ifrån och energin. */
interface Valkort {
  namn: string
  kalla: string
  kcal: number | null
}

const lika = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * Lägg till en sak i Snacks och fika. Tomt formulär: fältet Vad med snabbvalen som chips under. Ett snabbval öppnar
 * listan med snabbvalet utan märke först och sedan butiksvarorna av samma sort. Efter ett val (eller ett förslag när man
 * skriver) är allt förifyllt, och formuläret visar ett kort med källa och energi och en mening med förvalet, så att man
 * kan trycka Lägg till direkt. Ändra fäller ut fälten: vem som ska ha det, vad mängden gäller, antal, enhet och vem som
 * bär. Fritext utan val visar fälten direkt.
 */
export function LaggTillHelaTuren({
  start,
  personer,
  farger,
  mittDeltagareId,
  vandringsdagar,
  varor,
  onSpara,
  onStang,
}: {
  /** Snabbvalet som tryckts i rutan, eller null för ett tomt formulär. */
  start: Snabbval | null
  personer: readonly Person[]
  farger: ReadonlyMap<string, string>
  mittDeltagareId: string | null
  vandringsdagar: number
  /** Varorna som redan finns i turen, för sökningen. */
  varor: readonly Pick<Vara, 'namn' | 'kcal_per_100g' | 'protein_per_100g' | 'varukatalog_id'>[]
  /** atare tom: alla. */
  onSpara: (namn: string, rader: TolkadIngrediens[], lage: Turlage, atare: string[], barsAv: string | null) => Promise<boolean>
  onStang: () => void
}) {
  const id = useId()
  const vanliga = useVanligaIngredienser(true)
  const [namn, setNamn] = useState(start?.namn ?? '')
  const [koppling, setKoppling] = useState<Koppling | null>(null)
  const [kort, setKort] = useState<Valkort | null>(null)
  // Snabbvalet som trycktes, och om man har valt det (utan märke) eller listan med varorna fortfarande står öppen.
  const [snabb, setSnabb] = useState<Snabbval | null>(start)
  const [snabbValt, setSnabbValt] = useState(false)
  const [egenMangd, setEgenMangd] = useState<string | null>(null)
  const [enhet, setEnhet] = useState<string>(start?.enhet ?? 'g')
  const [valtLage, setLage] = useState<Turlage>(start?.lage ?? 'dag')
  const [vem, setVem] = useState<Vem>('alla')
  const [ater, setAter] = useState<Set<string>>(() => new Set(personer.map((p) => p.id)))
  // Bäraren man har valt. undefined: förvalet gäller.
  const [barareVald, setBarare] = useState<string | null | undefined>(undefined)
  const [andra, setAndra] = useState(false)
  const [fel, setFel] = useState<string | null>(null)
  const [sparar, setSparar] = useState(false)

  const bara = vem === 'jag'
  // Bara jag är aldrig för hela gruppen.
  const lage: Turlage = bara && valtLage === 'grupp' ? 'dag' : valtLage
  const grupp = lage === 'grupp'
  const antal = vem === 'alla' ? personer.length : bara ? 1 : ater.size
  const allaDelarGar = !grupp && antal > 1
  const standard = standardTurbarare(lage, antal, mittDeltagareId)
  const barare = bara ? mittDeltagareId : barareVald !== undefined && (barareVald !== ALLA_DELAR || allaDelarGar) ? barareVald : standard

  const snabbGaller = snabb !== null && lika(namn, snabb.namn)
  const kopplingGaller = koppling !== null && lika(namn, koppling.namn)
  const valt = kopplingGaller || (snabbGaller && snabbValt)
  // Tomt fält visar bara Vad och snabbvalen. Fritext utan val visar fälten direkt.
  const listaOppen = snabbGaller && !snabbValt
  const visaFalt = andra || (!valt && !listaOppen && namn.trim() !== '')
  // Snabbvalets mängd gäller tills man skriver en egen, och följer med när man byter vem eller vad mängden gäller.
  const mangd = egenMangd ?? (snabb && snabbGaller ? talText(snabbmangd(snabb, lage, antal, vandringsdagar)) : '')
  const forpackning = kopplingGaller ? koppling : null

  const sortensVaror = useVarukatalogSort(snabb && snabbGaller && !snabbValt ? (snabb.sort ?? null) : null)
  const snabbVanlig = snabb?.vanlig ? vanligMedNamn(vanliga, snabb.vanlig) : undefined
  const namnFor = (pid: string) => personer.find((p) => p.id === pid)?.namn ?? 'En tidigare deltagare'

  /** Ett tryck på ett snabbval: namnet och förvalet, och listan med sortens varor under fältet. */
  function valjSnabb(s: Snabbval) {
    setSnabb(s)
    setSnabbValt(false)
    setNamn(s.namn)
    setKoppling(null)
    setKort(null)
    setEgenMangd(null)
    setEnhet(s.enhet)
    setLage(s.lage)
    setAndra(false)
    setFel(null)
    // Chipsen försvinner, så fokus går till fältet, där listan står.
    requestAnimationFrame(() => document.getElementById(`${id}-namn`)?.focus())
  }

  /** Ett val i sökningen eller i snabbvalets lista: namnet, kopplingen, kortet och förvalet. */
  function valjKoppling(k: Koppling, valkort: Valkort, nyEnhet?: string) {
    const f = forvalFor(k, nyEnhet && arEnhet(nyEnhet) ? nyEnhet : 'g', antal, vandringsdagar)
    setNamn(k.namn)
    setKoppling(k)
    setKort(valkort)
    setSnabb(null)
    setSnabbValt(false)
    setEnhet(f.enhet)
    setEgenMangd(talText(f.mangd))
    setLage(f.lage)
    setAndra(false)
    setFel(null)
  }

  async function spara(e: FormEvent) {
    e.preventDefault()
    // Valet i sökningen gäller så länge namnet är detsamma, och snabbvalet likaså. Annars kopplas en vanlig ingrediens med samma namn.
    const vald = kopplingGaller ? koppling : snabbGaller ? (snabbVanlig ?? undefined) : vanligMedNamn(vanliga, namn)
    const svar = tolkaTurfalt({ namn, mangd, enhet }, vald ?? null)
    if (!svar.ok) {
      setAndra(true)
      return setFel(svar.fel)
    }
    if (vem === 'valda' && ater.size === 0) return setFel('Välj minst en som ska ha det.')
    const allaValda = personer.every((p) => ater.has(p.id))
    const atare = vem === 'alla' || (vem === 'valda' && allaValda) ? [] : bara ? [mittDeltagareId!] : personer.filter((p) => ater.has(p.id)).map((p) => p.id)
    setFel(null)
    setSparar(true)
    const ok = await onSpara(svar.namn, svar.rader, lage, atare, barare)
    setSparar(false)
    if (!ok) setFel('Det gick inte att spara. Kontrollera uppkopplingen och försök igen. Har en annan rätt i turen samma namn, välj ett annat namn.')
  }

  const vemval = VEMVAL.filter((v) => v.varde !== 'jag' || mittDeltagareId)
  const valkort: Valkort | null = !valt
    ? null
    : kopplingGaller
      ? kort
      : { namn: `${snabb!.namn}, utan märke`, kalla: snabbVanlig ? `${LIVSMEDEL_KALLA} (${snabbVanlig.namn})` : 'Utan märke', kcal: snabbVanlig?.kcal_per_100g ?? null }
  const tal = tolkaTal(mangd)
  const sammanfattning = turSammanfattning({
    mangd: tal === null || Number.isNaN(tal) ? null : tal,
    enhet,
    koppling: forpackning,
    lage,
    vem,
    valda: personer.filter((p) => ater.has(p.id)).map((p) => p.namn),
    flera: personer.length > 1,
    barare,
    jag: mittDeltagareId,
    namnFor,
  })

  return (
    <Panel
      mitten
      etikett={`Lägg till i ${SNACKS_OCH_FIKA}`}
      onStang={onStang}
      rubrik={
        <div className="space-y-1">
          <h2 className="text-2xl">Lägg till i {SNACKS_OCH_FIKA}</h2>
          <p className="text-sm text-muted-foreground">{SNACKS_TEXT}</p>
        </div>
      }
      fot={
        <div className="space-y-2">
          {fel && (
            <p role="alert" className="text-sm text-destructive">
              {fel}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" form={`${id}-formular`} disabled={sparar}>
              {!sparar && <Plus className="size-4 text-hjortron-ikon" strokeWidth={2.5} aria-hidden />}
              {sparar ? 'Sparar …' : 'Lägg till'}
            </Button>
            <Button type="button" variant="outline" onClick={onStang}>
              Avbryt
            </Button>
          </div>
        </div>
      }
    >
      <form id={`${id}-formular`} onSubmit={spara} noValidate className="space-y-5">
        <div className="space-y-2">
          <label htmlFor={`${id}-namn`} className="text-sm font-medium">
            Vad
          </label>
          <IngrediensSok
            id={`${id}-namn`}
            varde={namn}
            varor={varor}
            snabb={
              snabb && snabbGaller && !snabbValt
                ? {
                    namn: snabb.namn,
                    mangd: `${talText(snabbmangd(snabb, snabb.lage, personer.length, vandringsdagar))} ${snabb.enhet} ${LAGETEXT[snabb.lage]}`,
                    kcal: snabbVanlig?.kcal_per_100g ?? null,
                    varor: sortensVaror === null ? null : snabbvaror(snabb, sortensVaror),
                    onValj: () => setSnabbValt(true),
                    onStang: () => setSnabbValt(true),
                  }
                : null
            }
            onAndra={(text) => setNamn(text.slice(0, MAX_TURNAMN))}
            onValjVanlig={(v) => valjKoppling(v, { namn: v.namn, kalla: LIVSMEDEL_KALLA, kcal: v.kcal_per_100g }, v.enhet)}
            onValjVara={(v) =>
              valjKoppling(
                { namn: v.namn, kcal_per_100g: v.kcal_per_100g, protein_per_100g: v.protein_per_100g, gPerSt: null, gPerDl: null, varukatalogId: varor.find((x) => lika(x.namn, v.namn))?.varukatalog_id ?? null },
                { namn: v.namn, kalla: 'Finns redan i turen', kcal: v.kcal_per_100g },
              )
            }
            onValjLivsmedel={(l) =>
              valjKoppling({ namn: l.namn, kcal_per_100g: l.kcal_per_100g, protein_per_100g: l.protein_per_100g, gPerSt: null, gPerDl: null }, { namn: l.namn, kalla: LIVSMEDEL_KALLA, kcal: l.kcal_per_100g })
            }
            onValjKatalogvara={(k) =>
              valjKoppling(
                { namn: varunamnFor(k), kcal_per_100g: k.kcal_per_100g, protein_per_100g: k.protein_per_100g, gPerSt: k.forpackning_g, gPerDl: null, varukatalogId: k.id, forpackningG: k.forpackning_g, sort: k.sort },
                { namn: visningsnamn(k), kalla: 'Butiksvara', kcal: k.kcal_per_100g },
              )
            }
          />
          {namn.trim() === '' && (
            <div role="group" aria-label="Vanligt" className="flex flex-wrap gap-2 pt-1">
              {SNABBVAL.map((s) => {
                const ikon = SNABBVALSIKON[s.namn]
                return (
                  <Button key={s.namn} type="button" variant="outline" className="rounded-full! px-3.5" onClick={() => valjSnabb(s)}>
                    <Plus className="-mr-1 size-4 text-hjortron-ikon" strokeWidth={2.5} aria-hidden />
                    {ikon && <Ikon namn={ikon} storlek={20} className="text-primary" />}
                    {s.namn}
                  </Button>
                )
              })}
            </div>
          )}
          {valkort && (
            <div className="rounded-knapp border border-border bg-muted/50 px-3 py-2 text-sm">
              <p className="font-medium break-words">{valkort.namn}</p>
              <p className="text-muted-foreground">
                {valkort.kalla} · {valkort.kcal === null ? 'Energi saknas' : `${valkort.kcal} kcal per 100 g`}
              </p>
            </div>
          )}
        </div>

        {valt && (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="min-w-0 flex-1 text-sm" aria-live="polite">
              {sammanfattning}
            </p>
            <button type="button" className={textknappStil} aria-expanded={andra} aria-controls={`${id}-falt`} onClick={() => setAndra(!andra)}>
              {andra ? 'Klar' : 'Ändra'}
            </button>
          </div>
        )}

        <div id={`${id}-falt`} hidden={!visaFalt} className="space-y-5">
          {personer.length > 1 && (
            <div className="space-y-2">
              <h3 id={`${id}-vem`} className="font-sans text-sm font-medium">
                Vem ska ha det?
              </h3>
              <Segmentval aria-labelledby={`${id}-vem`} segment={vemval} vald={vem === 'valda' ? null : vem} onValj={setVem} />
              {vem === 'valda' ? (
                <div className="pt-2">
                  <VemAterOchBar personer={personer} farger={farger} atare={ater} onAtare={setAter} barare={barare} onBarare={setBarare} allaDelar={!grupp} />
                </div>
              ) : (
                <button type="button" className={textknappStil} onClick={() => setVem('valda')}>
                  Välj personer
                </button>
              )}
            </div>
          )}

          <div className="space-y-2">
            <h3 id={`${id}-galler`} className="font-sans text-sm font-medium">
              Mängden gäller
            </h3>
            <Segmentval aria-labelledby={`${id}-galler`} segment={bara ? MANGDVAL.filter((v) => v.varde !== 'grupp') : MANGDVAL} vald={lage} onValj={setLage} />
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <label htmlFor={`${id}-mangd`} className="text-sm font-medium">
                {enhet === 'st' ? 'Antal' : 'Mängd'} <span className="font-normal text-muted-foreground">(frivilligt)</span>
              </label>
              <div className="flex items-center gap-2">
                <IkonKnapp etikett={enhet === 'st' ? 'Minska antalet' : 'Minska mängden'} className="border border-border" onClick={() => setEgenMangd(stega(mangd, enhet, -1))}>
                  <Minus className="size-5" aria-hidden />
                </IkonKnapp>
                <Input
                  id={`${id}-mangd`}
                  inputMode="decimal"
                  className="w-20 text-center tabular-nums"
                  value={mangd}
                  onChange={(e) => setEgenMangd(e.target.value)}
                  aria-describedby={`${id}-mangd-hjalp`}
                />
                <IkonKnapp etikett={enhet === 'st' ? 'Öka antalet' : 'Öka mängden'} className="border border-border" onClick={() => setEgenMangd(stega(mangd, enhet, 1))}>
                  <Plus className="size-5" aria-hidden />
                </IkonKnapp>
              </div>
            </div>
            <div className="min-w-[12rem] flex-1 space-y-1.5">
              <label htmlFor={`${id}-enhet`} className="text-sm font-medium">
                Enhet
              </label>
              <Select id={`${id}-enhet`} value={enhet} onChange={(e) => setEnhet(e.target.value)}>
                {ENHETER.map((e) => (
                  <option key={e} value={e}>
                    {e === 'st' ? stEtikett(forpackning) : e}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <p id={`${id}-mangd-hjalp`} className="text-sm text-muted-foreground">
            {grupp
              ? 'Allt som gruppen behöver under turen.'
              : lage === 'tur'
                ? `Det ${bara ? 'du' : 'en person'} behöver under hela turen.`
                : `Det ${bara ? 'du' : 'en person'} behöver per vandringsdag. Inköpslistan räknar med ${vandringsdagar <= 1 ? '1 dag' : `${vandringsdagar} dagar`}.`}
          </p>

          {vem !== 'valda' && personer.length > 1 && (
            <div className="space-y-1.5">
              {bara ? (
                <>
                  <h3 className="font-sans text-sm font-medium">Vem bär</h3>
                  <p className="text-sm">Du bär det, och det hamnar i din inköpslista.</p>
                </>
              ) : (
                <>
                  <label htmlFor={`${id}-bar`} className="text-sm font-medium">
                    Vem bär
                  </label>
                  <Select id={`${id}-bar`} value={barare ?? ''} onChange={(e) => setBarare(e.target.value === '' ? null : e.target.value)} aria-describedby={`${id}-bar-hjalp`}>
                    {allaDelarGar && <option value={ALLA_DELAR}>Alla delar</option>}
                    <option value="">Ingen än</option>
                    {personer.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.id === mittDeltagareId ? `${p.namn} (du)` : p.namn}
                      </option>
                    ))}
                  </Select>
                  <p id={`${id}-bar-hjalp`} className="text-sm text-muted-foreground">
                    {barare === ALLA_DELAR
                      ? 'Var och en bär och köper sin egen del.'
                      : barare === null
                        ? 'Det hamnar under Ingen bär än i Vem bär maten, och följer med när någon trycker på Fördela jämnt.'
                        : 'Det hamnar i inköpslistan hos den som bär.'}
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </form>
    </Panel>
  )
}
