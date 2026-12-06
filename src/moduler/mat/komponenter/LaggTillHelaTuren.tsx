import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { textknappStil } from '@/components/ui/knappStil'
import { Panel } from '@/components/ui/panel'
import { Segmentval } from '@/components/ui/segmentval'
import { Select } from '@/components/ui/select'
import { IngrediensSok } from '@/moduler/mat/komponenter/IngrediensSok'
import { VemAterOchBar, type Person } from '@/moduler/mat/komponenter/VemAterOchBar'
import { useVanligaIngredienser } from '@/moduler/mat/hookar/useVanligaIngredienser'
import { ENHETER } from '@/moduler/mat/logik/handla'
import { MANGDVAL, MAX_TURNAMN, SNABBVAL, SNACKS_OCH_FIKA, SNACKS_TEXT, snabbmangd, standardTurbarare, tolkaTurfalt, VEMVAL, type Koppling, type Snabbval } from '@/moduler/mat/logik/helaTuren'
import { ALLA_DELAR, type TolkadIngrediens, type Turlage } from '@/moduler/mat/logik/mat'
import { varunamnFor } from '@/moduler/mat/logik/varukatalog'
import { vanligMedNamn } from '@/moduler/mat/logik/vanligaIngredienser'
import type { Vara } from '@/lib/typer'

type Vem = 'alla' | 'jag' | 'valda'

const lika = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const talText = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',')

/**
 * Lägg till en sak i Hela turen: snabbval för det vanliga, sökningen i vanliga ingredienser, livsmedel och butiksvaror
 * (som i ingredienserna), vad mängden gäller (per person och dag, per person för hela turen eller för hela gruppen), och vem som ska ha det. Ett val i
 * sökningen eller ett snabbval ger energi, vikt och avdelning, och fritext fungerar som förut. Ett snabbval fyller i
 * mängden tills man skriver en egen.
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
  const [snabb, setSnabb] = useState<Snabbval | null>(start)
  const [egenMangd, setEgenMangd] = useState<string | null>(null)
  const [enhet, setEnhet] = useState<string>(start?.enhet ?? 'g')
  const [valtLage, setLage] = useState<Turlage>(start?.lage ?? 'dag')
  const [vem, setVem] = useState<Vem>('alla')
  const [ater, setAter] = useState<Set<string>>(() => new Set(personer.map((p) => p.id)))
  // Bäraren man har valt under Välj personer. undefined: standardvalet gäller.
  const [barareVald, setBarare] = useState<string | null | undefined>(undefined)
  const [fel, setFel] = useState<string | null>(null)
  const [sparar, setSparar] = useState(false)

  const bara = vem === 'jag'
  // Bara jag är aldrig för hela gruppen.
  const lage: Turlage = bara && valtLage === 'grupp' ? 'dag' : valtLage
  const grupp = lage === 'grupp'
  const antal = vem === 'alla' ? personer.length : bara ? 1 : ater.size
  const standard = standardTurbarare(lage, antal, mittDeltagareId)
  const barare = bara ? mittDeltagareId : vem === 'valda' && barareVald !== undefined && !(grupp && barareVald === ALLA_DELAR) ? barareVald : standard
  // Snabbvalets mängd gäller tills man skriver en egen, och följer med när man byter vem eller mängd.
  const mangd = egenMangd ?? (snabb && lika(namn, snabb.namn) ? talText(snabbmangd(snabb, lage, antal, vandringsdagar)) : '')

  function valj(s: Snabbval) {
    setSnabb(s)
    setNamn(s.namn)
    setKoppling(null)
    setEgenMangd(null)
    setEnhet(s.enhet)
    setLage(s.lage)
    setFel(null)
    requestAnimationFrame(() => document.getElementById(`${id}-mangd`)?.focus())
  }

  /** Ett val i sökningen: namnet och kopplingen, och för en vanlig ingrediens den förvalda enheten. */
  function valjKoppling(k: Koppling, nyEnhet?: string) {
    setNamn(k.namn)
    setKoppling(k)
    setSnabb(null)
    if (nyEnhet) setEnhet(nyEnhet)
    setFel(null)
  }

  async function spara(e: FormEvent) {
    e.preventDefault()
    // Valet i sökningen gäller så länge namnet är detsamma, och snabbvalet likaså. Annars kopplas en vanlig ingrediens med samma namn.
    const vald =
      koppling && lika(koppling.namn, namn)
        ? koppling
        : snabb && lika(snabb.namn, namn)
          ? snabb.vanlig
            ? vanligMedNamn(vanliga, snabb.vanlig)
            : undefined
          : vanligMedNamn(vanliga, namn)
    const svar = tolkaTurfalt({ namn, mangd, enhet }, vald ?? null)
    if (!svar.ok) return setFel(svar.fel)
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
          <h3 id={`${id}-snabb`} className="font-sans text-sm font-medium">
            Vanligt
          </h3>
          <div role="group" aria-labelledby={`${id}-snabb`} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {SNABBVAL.map((s) => (
              <Button key={s.namn} type="button" variant="outline" className="w-full" aria-pressed={snabb?.namn === s.namn && lika(namn, s.namn)} onClick={() => valj(s)}>
                {s.namn}
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor={`${id}-namn`} className="text-sm font-medium">
            Vad
          </label>
          <IngrediensSok
            id={`${id}-namn`}
            varde={namn}
            varor={varor}
            onAndra={(text) => setNamn(text.slice(0, MAX_TURNAMN))}
            onValjVanlig={(v) => valjKoppling(v, v.enhet)}
            onValjVara={(v) => valjKoppling({ namn: v.namn, kcal_per_100g: v.kcal_per_100g, protein_per_100g: v.protein_per_100g, gPerSt: null, gPerDl: null, varukatalogId: varor.find((x) => lika(x.namn, v.namn))?.varukatalog_id ?? null })}
            onValjLivsmedel={(l) => valjKoppling({ namn: l.namn, kcal_per_100g: l.kcal_per_100g, protein_per_100g: l.protein_per_100g, gPerSt: null, gPerDl: null })}
            onValjKatalogvara={(k) => valjKoppling({ namn: varunamnFor(k), kcal_per_100g: k.kcal_per_100g, protein_per_100g: k.protein_per_100g, gPerSt: null, gPerDl: null, varukatalogId: k.id })}
          />
        </div>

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

        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <div className="space-y-1.5">
            <label htmlFor={`${id}-mangd`} className="text-sm font-medium">
              Mängd <span className="font-normal text-muted-foreground">(frivilligt)</span>
            </label>
            <Input id={`${id}-mangd`} inputMode="decimal" value={mangd} onChange={(e) => setEgenMangd(e.target.value)} aria-describedby={`${id}-mangd-hjalp`} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${id}-enhet`} className="text-sm font-medium">
              Enhet
            </label>
            <Select id={`${id}-enhet`} value={enhet} onChange={(e) => setEnhet(e.target.value)}>
              {ENHETER.map((e) => (
                <option key={e} value={e}>
                  {e}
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
              : `Det ${bara ? 'du' : 'en person'} behöver per vandringsdag. Inköpslistan räknar med ${vandringsdagar <= 1 ? '1 dag' : `${vandringsdagar} dagar`}.`}{' '}
          {barare === ALLA_DELAR
            ? 'Var och en bär och köper sin egen del.'
            : vem === 'valda' || !mittDeltagareId
              ? 'Det hamnar i inköpslistan hos den som bär.'
              : 'Du bär det, och det hamnar i din inköpslista.'}
        </p>
      </form>
    </Panel>
  )
}
