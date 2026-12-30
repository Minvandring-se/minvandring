import { ChevronDown, Lock } from 'lucide-react'
import { Ikon } from '@/components/ikoner/Ikon'
import { useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { KostbehovRad } from '@/moduler/mat/komponenter/KostbehovRad'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { textknappStil, textlankStil } from '@/components/ui/knappStil'
import { FLER_ALLERGENER, kostkalla, kostrad, MAX_ANNAT, PERSONKOST, rensaAnnat, SAMTYCKE, TAL_INTE, type Personkost, type TalInte } from '@/moduler/mat/logik/kost'
import type { Kostval } from '@/moduler/mat/hookar/useProfilkost'
import { kanAndraKostbehov } from '@/moduler/turer'
import type { DeltagareRad, Kostbehov as Behovsrad } from '@/lib/typer'
import { cn } from '@/lib/utils'

type Behovsval = Omit<Behovsrad, 'samtycke_tid' | 'fran_profil'>

const TOMT: Kostval = { vegetarisk: false, vegansk: false, utan: [], annat: null }

/** Kostbehoven på ens profil i den här turen: om de finns och om man har dolt dem här. */
export interface MinProfilkost {
  varden: Kostval | null
  dold: boolean
}

/**
 * Kostbehoven i gruppen under matsedeln: en rad per person i deltagarnas ordning, med initialen i personens färg och
 * kostbehoven som etiketter. Bara personen själv anger sina, eftersom uppgifterna bygger på personens eget samtycke, så
 * valen finns bara på ens egen rad, som textlänkar. "Inga kostbehov" (sagt uttryckligen) skiljs från "Inte angett".
 * Ihopfälld med en rad tills man öppnar den. Statusraden öppnar den när ens egna kostbehov saknas.
 */
export function Kostbehov({
  deltagare,
  farger,
  kostbehov,
  mittUserId,
  profil,
  onSpara,
  onTaBort,
  onDolj,
}: {
  deltagare: readonly DeltagareRad[]
  /** Personernas färger (personfarger), som i resten av matfliken. */
  farger: ReadonlyMap<string, string>
  kostbehov: readonly Behovsrad[]
  mittUserId: string
  /** Ens kostbehov på profilen, eller null medan de hämtas eller om de inte gick att hämta. */
  profil: MinProfilkost | null
  onSpara: (behov: Behovsval) => Promise<boolean>
  onTaBort: (deltagareId: string) => Promise<boolean>
  /** Döljer eller visar profilens kostbehov i turen för ens egen deltagare. */
  onDolj: (deltagareId: string, dolj: boolean) => Promise<boolean>
}) {
  const [andrar, setAndrar] = useState<DeltagareRad | null>(null)
  const [arbetar, setArbetar] = useState(false)
  const [fel, setFel] = useState(false)
  const id = useId()

  async function gor(atgard: () => Promise<boolean>) {
    setArbetar(true)
    setFel(false)
    const ok = await atgard()
    setArbetar(false)
    setFel(!ok)
  }
  const behovFor = (deltagareId: string) => kostbehov.find((k) => k.deltagare_id === deltagareId)
  const personer = deltagare.filter((d) => d.typ === 'person')
  const medBehov = personer.filter((d) => kostrad(behovFor(d.id)).etiketter.length > 0).length
  const angett = personer.filter((d) => behovFor(d.id)).length
  const sammanfattning =
    angett === 0 ? 'Ingen har angett än' : medBehov === 0 ? `Inga kostbehov, ${angett} av ${personer.length} har angett` : `${medBehov} med kostbehov, ${angett} av ${personer.length} har angett`

  return (
    <details className="group min-w-0 rounded-ruta border border-border bg-card">
      <summary className="flex min-h-14 cursor-pointer items-center gap-3 rounded-ruta px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5 [&::-webkit-details-marker]:hidden">
        <h2 id={`${id}-rubrik`} className="flex shrink-0 items-center gap-2 font-sans text-base font-semibold">
          <Ikon namn="allergi" className="text-primary" />
          Kostbehov
        </h2>
        <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{sammanfattning}</span>
        <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-2 border-t border-border px-4 pt-2 pb-4 sm:px-5">
      <ul className="divide-y divide-border">
        {personer.map((d) => {
          const jag = kanAndraKostbehov({ typ: d.typ, userId: d.user_id }, mittUserId)
          const rad = behovFor(d.id)
          const kalla = jag ? kostkalla(rad, profil && { harKostbehov: !!profil.varden, dold: profil.dold }) : null
          const franProfil = kalla === 'profil'
          const egenRad = kalla === 'tur'
          const dold = kalla === 'dold'
          const kost = dold ? { etiketter: [], tom: 'Dolda i den här turen' } : kostrad(rad)
          const val = jag && (franProfil || dold || (egenRad && profil?.varden))
          return (
            <KostbehovRad
              key={d.id}
              namn={jag ? `${d.namn} (du)` : d.namn}
              farg={farger.get(d.id)}
              kost={kost}
              knapp={
                jag &&
                !franProfil &&
                !dold && (
                  <button type="button" data-egna-kostbehov className={textknappStil} onClick={() => setAndrar(d)} aria-label={rad ? 'Ändra dina kostbehov' : 'Lägg till dina kostbehov'}>
                    {rad ? 'Ändra' : 'Lägg till'}
                  </button>
                )
              }
              under={
                (franProfil || val) && (
                  <>
                    {franProfil && (
                      <Link to="/installningar" className={cn(textlankStil, 'text-sm')}>
                        Från din profil
                      </Link>
                    )}
                    {val && (
                      <div data-egna-kostbehov className="flex flex-wrap gap-x-4">
                        {(franProfil || dold) && (
                          <button type="button" className={textknappStil} disabled={arbetar} onClick={() => setAndrar(d)}>
                            Ändra för den här turen
                          </button>
                        )}
                        {franProfil && (
                          <button type="button" className={textknappStil} disabled={arbetar} onClick={() => gor(() => onDolj(d.id, true))}>
                            Dölj i den här turen
                          </button>
                        )}
                        {dold && (
                          <button type="button" className={textknappStil} disabled={arbetar} onClick={() => gor(() => onDolj(d.id, false))}>
                            Visa från profilen
                          </button>
                        )}
                        {egenRad && profil?.varden && (
                          <button type="button" className={textknappStil} disabled={arbetar} onClick={() => gor(() => onTaBort(d.id))}>
                            Använd profilens
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )
              }
            />
          )
        })}
      </ul>
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
        Syns bara för er som är med i turen. Var och en anger sina egna, här eller på sin profil.
      </p>
      {fel && (
        <p role="alert" className="text-sm text-destructive">
          Det gick inte att spara. Kontrollera uppkopplingen och försök igen.
        </p>
      )}
      </div>
      {andrar && (
        <Behovspanel
          finns={behovFor(andrar.id) !== undefined && !behovFor(andrar.id)?.fran_profil}
          // Kostbehoven från profilen är förifyllda när man ändrar för turen.
          forsta={behovFor(andrar.id) ?? profil?.varden ?? TOMT}
          hjalptext="Frivilligt. Gäller bara den här turen och syns för alla som är med, så att ni kan välja mat som passar."
          samtycke={SAMTYCKE}
          onStang={() => setAndrar(null)}
          onSpara={async (b) => {
            const ok = await onSpara({ deltagare_id: andrar.id, ...b })
            if (ok) setAndrar(null)
            return ok
          }}
          onTaBort={async () => {
            const ok = await onTaBort(andrar.id)
            if (ok) setAndrar(null)
            return ok
          }}
        />
      )}
    </details>
  )
}

/** Formuläret för ens kostbehov, i turen eller på profilen. Samtycket är aldrig förvalt. */
export function Behovspanel({
  finns,
  forsta,
  hjalptext,
  samtycke: samtyckestext,
  onStang,
  onSpara,
  onTaBort,
}: {
  /** Har personen redan sparat kostbehov här? Då går de att ta bort. */
  finns: boolean
  forsta: Kostval
  hjalptext: string
  samtycke: string
  onStang: () => void
  onSpara: (b: Kostval) => Promise<boolean>
  onTaBort: () => Promise<boolean>
}) {
  const formId = useId()
  const [behov, setBehov] = useState<Kostval>({
    vegetarisk: forsta.vegetarisk,
    vegansk: forsta.vegansk,
    utan: forsta.utan,
    annat: forsta.annat,
  })
  // Samtycket är aldrig förvalt, inte heller när man ändrar uppgifter man redan har sparat.
  const [samtycke, setSamtycke] = useState(false)
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState<string | null>(null)

  const vaxlaVal = (k: Personkost, pa: boolean) => setBehov((b) => ({ ...b, [k]: pa }))
  const vaxlaAllergen = (a: TalInte, pa: boolean) => setBehov((b) => ({ ...b, utan: pa ? [...b.utan, a] : b.utan.filter((x) => x !== a) }))

  async function gor(atgard: () => Promise<boolean>) {
    setFel(null)
    setSparar(true)
    const ok = await atgard()
    setSparar(false)
    if (!ok) setFel('Det gick inte att spara. Kontrollera uppkopplingen och försök igen.')
  }

  function spara(e: FormEvent) {
    e.preventDefault()
    // Allt urbockat sparas som att man inte har några kostbehov. Det kräver också samtycke.
    if (!samtycke) return setFel('Bocka i att du samtycker för att kunna spara.')
    void gor(() => onSpara({ ...behov, annat: rensaAnnat(behov.annat ?? '') }))
  }

  return (
    <Panel
      etikett="Dina kostbehov"
      onStang={onStang}
      rubrik={<h2 className="text-2xl">Dina kostbehov</h2>}
      fot={
        <div className="flex flex-wrap gap-2">
          <Button type="submit" form={formId} disabled={sparar}>
            {sparar ? 'Sparar …' : 'Spara'}
          </Button>
          {finns && (
            <Button variant="outline" disabled={sparar} onClick={() => gor(onTaBort)}>
              Ta bort mina kostbehov
            </Button>
          )}
        </div>
      }
    >
      <form id={formId} onSubmit={spara} noValidate className="space-y-5">
        <p className="text-sm text-muted-foreground">{hjalptext}</p>
        <fieldset className="space-y-1">
          <legend className="mb-1 font-sans text-base font-semibold">Äter du inte kött?</legend>
          {PERSONKOST.map((k) => (
            <Kryss key={k.nyckel} etikett={k.etikett} checked={behov[k.nyckel]} onChange={(pa) => vaxlaVal(k.nyckel, pa)} />
          ))}
        </fieldset>
        <fieldset className="space-y-1">
          <legend className="mb-1 font-sans text-base font-semibold">Tål du inte något?</legend>
          <div className="grid grid-cols-2 gap-x-3">
            {TAL_INTE.map((a) => (
              <Kryss key={a.nyckel} etikett={a.etikett} hjalp={a.nyckel === FLER_ALLERGENER[0].nyckel ? 'Ärter, linser och bönor' : undefined} checked={behov.utan.includes(a.nyckel)} onChange={(pa) => vaxlaAllergen(a.nyckel, pa)} />
            ))}
          </div>
          <div className="space-y-1.5 pt-3">
            <label htmlFor={`${formId}-annat`} className="block font-medium">
              Något annat?
            </label>
            <Input
              id={`${formId}-annat`}
              value={behov.annat ?? ''}
              maxLength={MAX_ANNAT}
              placeholder="Till exempel kiwi"
              aria-describedby={`${formId}-annat-hjalp`}
              onChange={(e) => setBehov((b) => ({ ...b, annat: e.target.value }))}
            />
            <p id={`${formId}-annat-hjalp`} className="text-sm text-muted-foreground">
              Gruppen ser det, men appen kan inte varna för det. Läs på förpackningen.
            </p>
          </div>
        </fieldset>
        <label className="flex cursor-pointer items-start gap-3 rounded-knapp border border-border p-3">
          <input type="checkbox" checked={samtycke} onChange={(e) => setSamtycke(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-primary" />
          <span className="text-sm">{samtyckestext}</span>
        </label>
        <p className="text-xs text-muted-foreground">
          Sparar du utan att bocka i något noteras att du inte har några kostbehov. Ta bort dina kostbehov när du vill, så tar du tillbaka samtycket.
        </p>
        {fel && (
          <p role="alert" className="text-sm text-destructive">
            {fel}
          </p>
        )}
      </form>
    </Panel>
  )
}

function Kryss({ etikett, hjalp, checked, onChange }: { etikett: string; hjalp?: string; checked: boolean; onChange: (pa: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-5 shrink-0 accent-primary" />
      <span className="min-w-0">
        {etikett}
        {hjalp && <span className="block text-xs text-muted-foreground">{hjalp}</span>}
      </span>
    </label>
  )
}
