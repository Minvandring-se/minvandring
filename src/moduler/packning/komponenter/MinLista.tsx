import { useState } from 'react'
import { ChevronRight, X } from 'lucide-react'
import { Link } from 'react-router'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { Button } from '@/components/ui/button'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { textlankStil } from '@/components/ui/knappStil'
import { Panel } from '@/components/ui/panel'
import { laggInMinLista } from '@/moduler/packning/hookar/usePacklista'
import { usePackmallar } from '@/moduler/packning/hookar/usePackmallar'
import { forslagFranMinLista, minListaAttSpara, type MinSak } from '@/moduler/packning/logik/minLista'
import { sakerText, sammanfatta, type Packmall } from '@/moduler/packning/logik/packmallar'
import { formateraVikt } from '@/moduler/utrustning'
import type { PackradRad, PackstatusRad } from '@/lib/typer'

/** Rutan för den som har gått med och inte har valt något än. Visas bara när man har en egen packlista. */
export function MinListaInbjudan({ onOppna }: { onOppna: () => void }) {
  const { lage } = usePackmallar()
  const [stangd, setStangd] = useState(false)
  if (stangd || lage.lage !== 'klar' || !lage.mallar.some((m) => m.packmallrader.length > 0)) return null
  return (
    <div className="mx-3 mb-3 space-y-3 rounded-md bg-hjortron-soft p-4 text-hjortron-strong sm:mx-6">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Har du en egen packlista?</p>
          <p className="text-sm">Lägg in den, så fylls dina val i åt dig.</p>
        </div>
        <IkonKnapp etikett="Inte nu" onClick={() => setStangd(true)} className="-mt-2 -mr-2">
          <X className="size-4" aria-hidden />
        </IkonKnapp>
      </div>
      <Button className="w-full sm:w-auto" onClick={onOppna}>
        Använd min packlista
      </Button>
    </div>
  )
}

interface Props {
  turId: string
  mittId: string
  rader: readonly PackradRad[]
  status: ReadonlyMap<string, PackstatusRad>
  /** Läsare väljer sina saker på gruppens rader men lägger inte till egna. */
  kanAndra: boolean
  onKlar: (fel: string | null) => Promise<void>
  onStang: () => void
}

/** Lägg in sin egen packlista: välj vilken, se vad som händer och lägg in. */
export function MinLista(props: Props) {
  const { lage, laddaOm } = usePackmallar()
  const [vald, setVald] = useState<string | null>(null)
  const mallar = lage.lage === 'klar' ? lage.mallar.filter((m) => m.packmallrader.length > 0) : []
  const mall = mallar.length === 1 ? mallar[0] : mallar.find((m) => m.id === vald)
  if (mall) return <Forslaget key={mall.id} mall={mall} {...props} />
  return (
    <Panel etikett="Använd min packlista" onStang={props.onStang} rubrik={<h2 className="text-2xl">Vilken packlista?</h2>}>
      {lage.lage === 'laddar' && (
        <Laddar text="Hämtar dina packlistor">
          <Skelett className="h-32 rounded-lg" />
        </Laddar>
      )}
      {lage.lage === 'fel' && <Laddfel vad="dina packlistor" onForsokIgen={laddaOm} />}
      {lage.lage === 'klar' && mallar.length === 0 && (
        <TomtLage
          kompakt
          text="Du har inga egna packlistor än."
          knapp={
            <Link to="/packlistor" className={textlankStil}>
              Till Packlistor
            </Link>
          }
        />
      )}
      {mallar.length > 0 && (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
          {mallar.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => setVald(m.id)}
                className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium break-words">{m.namn}</span>
                  <span className="block text-sm text-muted-foreground">{sakerText(sammanfatta(m.packmallrader).saker)}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function Forslaget({ mall, turId, mittId, rader, status, kanAndra, onKlar, onStang }: Props & { mall: Packmall }) {
  // Räknas en gång, så att listan inte ändras under tiden man läser den.
  const [forslag] = useState(() => forslagFranMinLista(mall.packmallrader, rader, status, mittId))
  const [bort, setBort] = useState<ReadonlySet<string>>(new Set())
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState(false)
  const fyller = forslag.fyller.filter((f) => !bort.has(f.sak.id))
  const laggsTill = kanAndra ? forslag.laggsTill.filter((s) => !bort.has(s.id)) : []
  const antal = fyller.length + laggsTill.length

  function vaxla(id: string) {
    setBort((b) => {
      const nya = new Set(b)
      if (!nya.delete(id)) nya.add(id)
      return nya
    })
  }

  async function laggIn() {
    setFel(false)
    setSparar(true)
    const sist = Math.max(0, ...rader.map((r) => r.sortering))
    const { modeller, kopplingar, nya } = minListaAttSpara({ fyller, laggsTill }, turId, mittId, status, sist)
    const svar = await laggInMinLista(modeller, kopplingar, nya)
    setSparar(false)
    if (svar === 'fel') return setFel(true)
    await onKlar(svar === 'delvis' ? 'Dina val är ifyllda, men de andra sakerna lades inte till. Försök igen från Packlistor under listan.' : null)
  }

  return (
    <Panel
      etikett={`Använd ${mall.namn}`}
      onStang={onStang}
      rubrik={
        <div>
          <h2 className="text-2xl break-words">Använd {mall.namn}</h2>
          <p className="text-sm text-muted-foreground">Inget ändras för de andra.</p>
        </div>
      }
      fot={
        antal > 0 || fel ? (
          <div className="space-y-3">
            {fel && (
              <p role="alert" className="text-sm text-destructive">
                Det gick inte att lägga in packlistan. Kontrollera uppkopplingen och försök igen.
              </p>
            )}
            <Button className="w-full sm:w-auto" disabled={sparar || antal === 0} onClick={() => void laggIn()}>
              {sparar ? 'Lägger in …' : `Lägg in ${sakerText(antal)}`}
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-6">
        {forslag.fyller.length === 0 && forslag.laggsTill.length === 0 && <TomtLage kompakt text="Allt ditt i den här packlistan finns redan i turen." />}
        {forslag.fyller.length > 0 && (
          <Saker rubrik="Fyller i dina val" saker={forslag.fyller.map((f) => ({ sak: f.sak, over: f.rad.namn }))} bort={bort} onVaxla={vaxla} />
        )}
        {forslag.laggsTill.length > 0 &&
          (kanAndra ? (
            <Saker rubrik="Läggs till hos dig" saker={forslag.laggsTill.map((sak) => ({ sak }))} bort={bort} onVaxla={vaxla} />
          ) : (
            <Inte rubrik="Läggs inte till" text={`${forslag.laggsTill.map((s) => s.namn).join(', ')}. Du är läsare i turen och kan inte lägga till egna rader.`} />
          ))}
        {forslag.gemensamt.length > 0 && <Inte rubrik="Tas inte med" text={`${forslag.gemensamt.join(', ')}. Det gemensamma bestämmer ni tillsammans.`} />}
        {forslag.finnsRedan > 0 && antal > 0 && <p className="text-sm text-muted-foreground">{forslag.finnsRedan === 1 ? '1 sak' : `${forslag.finnsRedan} saker`} har du redan i turen.</p>}
      </div>
    </Panel>
  )
}

function Inte({ rubrik, text }: { rubrik: string; text: string }) {
  return (
    <div>
      <h3 className="pb-1 text-lg">{rubrik}</h3>
      <p className="text-sm break-words text-muted-foreground">{text}</p>
    </div>
  )
}

/** Sakerna med en kryssruta var, så att det som inte ska med går att ta bort. */
function Saker({ rubrik, saker, bort, onVaxla }: { rubrik: string; saker: { sak: MinSak; over?: string }[]; bort: ReadonlySet<string>; onVaxla: (id: string) => void }) {
  return (
    <fieldset>
      <legend className="pb-1 font-heading text-lg font-semibold">{rubrik}</legend>
      <div className="divide-y divide-border">
        {saker.map(({ sak, over }) => (
          <label key={sak.id} className="flex min-h-13 cursor-pointer items-center gap-3 py-1.5">
            <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={!bort.has(sak.id)} onChange={() => onVaxla(sak.id)} />
            <span className="min-w-0 flex-1">
              {over && over !== sak.namn && <span className="block text-sm text-muted-foreground">{over}</span>}
              <span className="block break-words">
                {sak.rad.antal > 1 && !over && `${sak.rad.antal} × `}
                {sak.namn}
              </span>
            </span>
            <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{sak.vikt_g === null ? 'Ingen vikt' : formateraVikt(sak.vikt_g)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
