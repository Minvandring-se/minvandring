import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { TomtLage } from '@/components/app/TomtLage'
import { Antalsval } from '@/components/ui/antalsval'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { useApp } from '@/hooks/useApp'
import { Kategoriband } from '@/moduler/packning/komponenter/Kategoriband'
import type { Valdaprodukter } from '@/moduler/packning/logik/katalogval'
import { MAX_PACKANTAL } from '@/moduler/packning/logik/radandring'
import { sakvikttext } from '@/moduler/packning/logik/valdaSaker'
import { arKlader, IngaTraffar, katalogvikt, konEtikett, produktnamn, storlekarFor, storlekHjalp, varianterEfterModellval, varianterText, variantnamn, viktstorlek, type Modell } from '@/moduler/utrustning'
import { hallIhop } from '@/lib/texter'
import type { Produkt } from '@/lib/typer'
import { cn } from '@/lib/utils'

/** Så många modeller visas innan man trycker på Visa fler, så att Ny egen sak går att nå under listan. */
const MODELLER_AT_GANGEN = 20

interface Val {
  valda: Valdaprodukter
  /** Produkterna som redan finns i listan man lägger till i. De går att välja, men märks. */
  iListan: ReadonlySet<string>
  onAntal: (produkt: Produkt, antal: number) => void
  onStorlek: (produktId: string, storlek: string | null) => void
}

/**
 * Katalogens träffar i Lägg till utrustning, med plus och minus på raden som för sakerna i förrådet. Har modellen flera
 * storlekar fäller raden ut dem. modeller är null medan de hämtas.
 */
export function Katalogtraffar({
  modeller,
  avkortad,
  narmast,
  sok,
  kategoriVald,
  harEgna,
  onSok,
  onForsokIgen,
  ...val
}: Val & {
  modeller: readonly Modell[] | null | 'fel'
  avkortad: boolean
  /** Inget stämmer helt med sökningen, och det här är det som ligger närmast. */
  narmast: boolean
  /** Söktexten, eller tom när man bara har valt en kategori. */
  sok: string
  kategoriVald: boolean
  /** Några av träffarna ligger i förrådet och står där i stället. */
  harEgna: boolean
  /** Byter söktexten, och söker i alla kategorier. */
  onSok: (text: string) => void
  onForsokIgen: () => void
}) {
  const id = useId()
  const [antalVisade, setAntalVisade] = useState(MODELLER_AT_GANGEN)
  const lista = Array.isArray(modeller) ? (modeller as readonly Modell[]) : []
  return (
    <section aria-labelledby={id}>
      <Kategoriband id={id} className="-mx-5 px-5 sm:-mx-6">
        Katalogen
      </Kategoriband>
      <div aria-live="polite">
        {modeller === null && (
          <Laddar text="Hämtar produkterna" className="space-y-2 pt-3">
            <Skelett className="h-11 rounded-lg" />
            <Skelett className="h-11 rounded-lg" />
          </Laddar>
        )}
        {modeller === 'fel' && (
          <div className="pt-3">
            <Laddfel vad="produkterna" onForsokIgen={onForsokIgen} />
          </div>
        )}
        {Array.isArray(modeller) && lista.length === 0 && (
          <div className="pt-3">
            {harEgna ? (
              <p className="text-sm text-muted-foreground">Det som passar ligger redan i ditt förråd.</p>
            ) : sok ? (
              <IngaTraffar sok={sok} kategoriVald={kategoriVald} onForslag={(f) => onSok(f.text)} />
            ) : (
              <TomtLage kompakt text="Katalogen har inga produkter i kategorin än." />
            )}
          </div>
        )}
        {narmast && lista.length > 0 && (
          <p className="pt-3 pb-1 text-sm break-words">
            Vi hittade inget som stämmer helt med ”{sok.trim()}”. <strong className="font-semibold">Det här ligger närmast.</strong>
          </p>
        )}
      </div>
      <ul className="divide-y divide-border">
        {lista.slice(0, antalVisade).map((m) => (
          <li key={m.nyckel}>{m.varianter.length === 1 ? <Produktrad produkt={m.varianter[0]} rubrik={produktnamn(m)} underrad={m.varianter[0].version} {...val} /> : <Modellrad modell={m} {...val} />}</li>
        ))}
      </ul>
      {lista.length > antalVisade && (
        <Button variant="ghost" className="text-primary" onClick={() => setAntalVisade((n) => n + MODELLER_AT_GANGEN)}>
          Visa fler
        </Button>
      )}
      {avkortad && lista.length <= antalVisade && <p className="pt-2 text-sm text-muted-foreground">Skriv mer för att se fler.</p>}
    </section>
  )
}

/** Det man har valt ur katalogen men som sökningen inte visar just nu, så att det aldrig försvinner ur sikte. */
export function ValtUrKatalogen({ produkter, ...val }: Val & { produkter: readonly Produkt[] }) {
  const id = useId()
  if (produkter.length === 0) return null
  return (
    <section aria-labelledby={id}>
      <Kategoriband id={id} className="-mx-5 px-5 sm:-mx-6">
        Valt ur katalogen
      </Kategoriband>
      <ul className="divide-y divide-border">
        {produkter.map((p) => (
          <li key={p.id}>
            <Produktrad produkt={p} rubrik={produktnamn(p)} underrad={p.version} {...val} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function Produktrad({ produkt, rubrik, underrad, indragen, valda, iListan, onAntal, onStorlek }: Val & { produkt: Produkt; rubrik: string; underrad?: string | null; indragen?: boolean }) {
  const id = useId()
  const vald = valda.get(produkt.id)
  const viktFor = viktstorlek(produkt.egenskaper)
  const namn = indragen ? `${produktnamn(produkt)} ${rubrik}` : [rubrik, underrad].filter(Boolean).join(' ')
  return (
    <div className={cn('py-1.5', indragen && 'pl-4')}>
      <div className="flex min-h-11 items-center gap-3">
        <span className="min-w-0 flex-1 break-words">
          <span className="block font-medium">
            {rubrik}
            {underrad && <span className="font-normal text-muted-foreground"> {underrad}</span>}
          </span>
          <span className="block text-sm text-muted-foreground tabular-nums">{hallIhop(produkt.packvikt_g === null ? katalogvikt(null) : sakvikttext({ vikt_g: produkt.packvikt_g, antal: 1 }, vald?.antal ?? 0))}</span>
          {iListan.has(produkt.id) && <span className="block text-sm font-medium text-primary">Finns i listan</span>}
        </span>
        <Antalsval namn={namn} antal={vald?.antal ?? 0} max={MAX_PACKANTAL} onAntal={(n) => onAntal(produkt, n)} />
      </div>
      {vald && arKlader(produkt.underkategori) && (
        <div className="space-y-1 pt-1 pb-2">
          <label htmlFor={`${id}-storlek`} className="block text-sm font-medium">
            Din storlek <span className="font-normal text-muted-foreground">(frivilligt)</span>
            <span className="sr-only">, {namn}</span>
          </label>
          <Select id={`${id}-storlek`} aria-describedby={`${id}-hjalp`} className="sm:max-w-60" value={vald.storlek ?? ''} onChange={(e) => onStorlek(produkt.id, e.target.value || null)}>
            <option value="">Välj storlek</option>
            {storlekarFor(viktFor, konEtikett(produkt.egenskaper), produkt.underkategori).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <p id={`${id}-hjalp`} aria-live="polite" className="text-sm text-muted-foreground">
            {storlekHjalp(viktFor, vald.storlek)}
          </p>
        </div>
      )}
    </div>
  )
}

/** En modell med flera storlekar. Raden fäller ut dem, och säger hur många man har valt när den är stängd. */
function Modellrad({ modell, ...val }: Val & { modell: Modell }) {
  const id = useId()
  const { modellval } = useApp()
  const [oppen, setOppen] = useState(false)
  const antal = modell.varianter.reduce((n, v) => n + (val.valda.get(v.id)?.antal ?? 0), 0)
  return (
    <>
      <button
        type="button"
        aria-expanded={oppen}
        aria-controls={id}
        onClick={() => setOppen(!oppen)}
        className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center gap-3 rounded-knapp px-2 py-1.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span className="min-w-0 flex-1 break-words">
          <span className="block font-medium">{produktnamn(modell)}</span>
          <span className="block text-sm text-muted-foreground tabular-nums">{hallIhop(varianterText(modell, katalogvikt))}</span>
          {antal > 0 && <span className="block text-sm font-medium text-primary">{antal === 1 ? '1 vald' : `${antal} valda`}</span>}
          {modell.varianter.some((v) => val.iListan.has(v.id)) && <span className="block text-sm font-medium text-primary">Finns i listan</span>}
        </span>
        <span className="flex size-11 shrink-0 items-center justify-center">
          <ChevronDown className={cn('size-5 text-muted-foreground transition-transform motion-reduce:transition-none', oppen && 'rotate-180')} aria-hidden />
        </span>
      </button>
      <ul id={id} hidden={!oppen} aria-label={`Varianter av ${produktnamn(modell)}`} className="divide-y divide-border border-t border-border">
        {varianterEfterModellval(modell, modellval).map((v) => (
          <li key={v.id}>
            <Produktrad produkt={v} rubrik={variantnamn(v)} indragen {...val} />
          </li>
        ))}
      </ul>
    </>
  )
}
