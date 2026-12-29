import { Plus } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Ingredienslista, type Varuforslag } from '@/moduler/mat/komponenter/Ingredienslista'
import { usePanelvakt, type Panelvakt } from '@/hooks/useUtkast'
import { lasMinne } from '@/lib/utkast'
import { MAX_RATTNAMN, TOM_INGREDIENS, tolkaRattformular, type Ingrediensfalt, type TolkadIngrediens } from '@/moduler/mat/logik/mat'
import { raderTillFalt } from '@/moduler/mat/logik/recept'

/** Texterna som skiljer en rätt i en tur från ett eget recept. */
const TEXTER = {
  ratt: {
    namn: 'Rättens namn',
    nySpara: 'Spara och lägg till i måltiden',
    sparaFel: 'Det gick inte att spara rätten. Kontrollera uppkopplingen och att ingen annan rätt i turen heter likadant.',
    raderaFel: 'Det gick inte att ta bort rätten. Kontrollera uppkopplingen och försök igen.',
    raderaFraga: 'Rätten tas bort ur turen och ur alla måltider. Varor som bara den använde tas också bort. Det går inte att få tillbaka.',
    radera: 'Ta bort rätten',
    raderaJa: 'Ja, ta bort rätten',
    raderaNej: 'Nej, behåll rätten',
  },
  recept: {
    namn: 'Receptets namn',
    nySpara: 'Spara receptet',
    sparaFel: 'Det gick inte att spara receptet. Kontrollera uppkopplingen och att du inte redan har ett recept som heter likadant.',
    raderaFel: 'Det gick inte att ta bort receptet. Kontrollera uppkopplingen och försök igen.',
    raderaFraga: 'Receptet tas bort. Turer där det redan ligger påverkas inte. Det går inte att få tillbaka.',
    radera: 'Ta bort receptet',
    raderaJa: 'Ja, ta bort receptet',
    raderaNej: 'Nej, behåll receptet',
  },
} as const

/** Det ifyllda som text, för att se om något är ändrat. En tom rad är samma som ingen. */
const somText = (namn: string, rader: readonly Ingrediensfalt[]) => JSON.stringify([namn.trim(), rader.filter((r) => r.vara.trim() || r.mangd || r.gram || r.kcal || r.protein)])

/**
 * Formuläret för en egen rätt eller ett eget recept: namnet, och ingredienserna som är frivilliga och fälls ut med
 * "Lägg till ingredienser för inköpslistan" när det inte finns några. Mängderna skrivs för portioner portioner (null:
 * per portion) och sparas per portion. Formuläret ligger i en Panel: ram får fälten och knapparna, och knapparna
 * läggs i panelens fot.
 */
export function EgenRattFormular({
  typ = 'ratt',
  ny,
  forsta,
  varor,
  onSpara,
  onAvbryt,
  onTaBort,
  receptval,
  ram,
  portioner = null,
}: {
  /** Hur många portioner mängderna skrivs för: antalet som äter raden. null: per portion. */
  portioner?: number | null
  /** Lägger fälten i en panel och knapparna Spara och Avbryt i dess fot. */
  ram: (falt: ReactNode, knappar: ReactNode, vakt: Panelvakt) => ReactNode
  typ?: 'ratt' | 'recept'
  /** En ny rätt läggs i måltiden när den sparas. Ett nytt recept sparas bara. */
  ny: boolean
  forsta?: { namn: string; rader: readonly TolkadIngrediens[] }
  /** Varor som föreslås: turens varor, eller varorna i ens recept. */
  varor: readonly Varuforslag[]
  onSpara: (namn: string, rader: TolkadIngrediens[]) => Promise<boolean>
  onAvbryt: () => void
  /** Finns när en befintlig rätt eller ett befintligt recept ändras. */
  onTaBort?: () => Promise<boolean>
  /** Kryssrutan Spara också som recept, för en rätt i en tur. Har man redan ett recept med namnet uppdateras det. */
  receptval?: { finns: (namn: string) => boolean; spara: (namn: string, rader: TolkadIngrediens[]) => Promise<boolean> }
}) {
  const id = useId()
  const t = TEXTER[typ]
  // Ett nytt recept ligger i minnet, så att det finns kvar efter bakåtknappen.
  const minnesnyckel = ny && typ === 'recept' ? 'nytt-recept' : null
  const [forut] = useState(() => lasMinne<{ namn: string; falt: Ingrediensfalt[] }>(minnesnyckel))
  const [start] = useState(() => ({ namn: forsta?.namn ?? '', falt: forsta?.rader.length ? raderTillFalt(forsta.rader, portioner ?? 1) : [] }))
  const [namn, setNamn] = useState(forut?.namn ?? start.namn)
  const [falt, setFalt] = useState<Ingrediensfalt[]>(forut?.falt ?? start.falt)
  const vakt = usePanelvakt(minnesnyckel, somText(namn, falt) !== somText(start.namn, start.falt), { namn, falt })
  const [fel, setFel] = useState<string | null>(null)
  const [sparar, setSparar] = useState(false)
  const [somRecept, setSomRecept] = useState(false)
  const receptFinns = !!receptval?.finns(namn.trim())
  // Borttagningen kräver två tryck: först frågar knappen, sedan tar den bort.
  const [sakerPa, setSakerPa] = useState(false)
  const fraga = useRef<HTMLDivElement>(null)
  // Frågan och knapparna ligger längst ner i panelen, så de skrollas fram när de visas.
  useEffect(() => {
    if (sakerPa) fraga.current?.scrollIntoView({ block: 'nearest' })
  }, [sakerPa])

  async function taBort() {
    if (!onTaBort) return
    if (!sakerPa) return setSakerPa(true)
    setFel(null)
    setSparar(true)
    const ok = await onTaBort()
    setSparar(false)
    if (!ok) setFel(t.raderaFel)
  }

  async function spara(e: FormEvent) {
    e.preventDefault()
    const svar = tolkaRattformular(namn, falt, portioner ?? 1)
    if (!svar.ok) return setFel(svar.fel)
    setFel(null)
    setSparar(true)
    // Receptet först: formuläret stängs när rätten är sparad, och då syns inget fel.
    if (receptval && somRecept && svar.rader.length > 0 && !(await receptval.spara(svar.namn, svar.rader))) {
      setSparar(false)
      return setFel('Det gick inte att spara receptet, så rätten är inte heller ändrad. Kontrollera uppkopplingen och försök igen.')
    }
    const ok = await onSpara(svar.namn, svar.rader)
    setSparar(false)
    if (ok) vakt.onSlang()
    else setFel(t.sparaFel)
  }

  // Knapparna står i panelens fot, utanför formuläret, och hör till det med form-attributet.
  const knappar = (
    <div className="flex flex-wrap gap-2">
      <Button type="submit" form={`${id}-formular`} disabled={sparar}>
        {sparar ? 'Sparar …' : ny ? t.nySpara : 'Spara ändringarna'}
      </Button>
      <Button type="button" variant="outline" onClick={() => {
        vakt.onSlang()
        onAvbryt()
      }}>
        Avbryt
      </Button>
    </div>
  )

  return ram(
    <form id={`${id}-formular`} onSubmit={spara} noValidate className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor={`${id}-namn`} className="text-sm font-medium">
          {t.namn}
        </label>
        <Input id={`${id}-namn`} data-autofokus value={namn} maxLength={MAX_RATTNAMN} onChange={(e) => setNamn(e.target.value)} placeholder="Till exempel Gröt med russin" />
      </div>

      {falt.length === 0 ? (
        <div className="space-y-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setFalt([{ ...TOM_INGREDIENS }])
              requestAnimationFrame(() => document.getElementById(`${id}-vara-0`)?.focus())
            }}
          >
            <Plus className="size-4 text-hjortron-ikon" aria-hidden />
            {typ === 'ratt' ? 'Lägg till ingredienser för inköpslistan' : 'Lägg till ingredienser'}
          </Button>
          <p className="text-sm text-muted-foreground">
            {typ === 'ratt' ? 'Utan ingredienser hamnar rätten inte i inköpslistan, och vikt och energi saknas.' : 'Du kan också spara receptet utan ingredienser.'}
          </p>
        </div>
      ) : (
        <Ingredienslista id={id} falt={falt} onAndra={setFalt} varor={varor} varuetikett={typ === 'recept' ? 'I dina recept' : 'I turen'} portioner={portioner} />
      )}

      {receptval && falt.length > 0 && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 border-t border-border pt-4">
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-primary"
            checked={somRecept}
            aria-describedby={`${id}-recepthjalp`}
            onChange={(e) => setSomRecept(e.target.checked)}
          />
          <span>
            <span className="block text-sm font-medium">{receptFinns ? 'Uppdatera också mitt recept' : 'Spara också som recept'}</span>
            <span id={`${id}-recepthjalp`} className="block text-sm text-muted-foreground">
              {receptFinns ? 'Du har redan ett recept som heter så. Det får de här ingredienserna.' : 'Då kan du lägga in rätten i andra turer.'}
            </span>
          </span>
        </label>
      )}

      {fel && (
        <p role="alert" className="text-sm text-destructive">
          {fel}
        </p>
      )}

      {onTaBort && (
        <div ref={fraga} className="space-y-2 border-t border-border pt-4">
          {sakerPa && (
            <p className="text-sm">{t.raderaFraga}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="ghost" className="text-destructive" disabled={sparar} onClick={taBort}>
              {sakerPa ? t.raderaJa : t.radera}
            </Button>
            {sakerPa && (
              <Button type="button" variant="outline" disabled={sparar} onClick={() => setSakerPa(false)}>
                {t.raderaNej}
              </Button>
            )}
          </div>
        </div>
      )}
    </form>,
    knappar,
    vakt,
  )
}
