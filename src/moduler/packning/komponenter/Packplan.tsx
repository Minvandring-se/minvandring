import { Check } from 'lucide-react'
import { useId, useState } from 'react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { Antalsfalt } from '@/components/ui/antalsfalt'
import { Button } from '@/components/ui/button'
import { textlankStil } from '@/components/ui/knappStil'
import { Select } from '@/components/ui/select'
import type { Packplan } from '@/moduler/packning/hookar/useTillPacklistan'
import { behovsnamn } from '@/moduler/packning/logik/behov'
import { sakerText } from '@/moduler/packning/logik/packmallar'
import { ALLA, INGEN, MAX_PACKANTAL } from '@/moduler/packning/logik/radandring'
import { harAndring, ledigaRader, medMal, medVal, vemBarText, type Mal, type Sakforslag, type Turlista, type Val, type Valen } from '@/moduler/packning/logik/tillPacklistan'
import { arPar, formateraVikt, kategoriFor, listnamn, patrontext, versionUtanGas } from '@/moduler/utrustning'
import type { PackradRad } from '@/lib/typer'
import { hallIhop } from '@/lib/texter'
import { cn } from '@/lib/utils'

/** Hela raden är tryckytan, som i de andra listorna med val. */
const VALRAD = 'flex min-h-14 cursor-pointer items-center gap-3 rounded-ruta border border-border bg-background px-4 py-2 transition-colors hover:bg-muted has-[:checked]:border-primary has-[:checked]:bg-primary-soft'

const nyckelFor = (mal: Mal | null) => (mal === null ? '' : mal.typ === 'ny' ? 'ny' : `${mal.typ}:${mal.radId}`)

/**
 * Vad som händer med varje sak innan den läggs till i turens packlista: vilken rad den fyller, om den blir en ny rad eller
 * redan är med, hur många och vem som bär den. Passar flera rader väljer man själv.
 */
export function Packplanrader({ plan }: { plan: Packplan }) {
  const { lage } = plan
  if (lage.lage === 'fel') return <Laddfel vad="packlistan" onForsokIgen={plan.hamtaOm} />
  if (lage.lage === 'laddar')
    return (
      <Laddar text="Hämtar packlistan" className="space-y-3">
        <Skelett className="h-36 rounded-ruta" />
        <Skelett className="h-36 rounded-ruta" />
      </Laddar>
    )
  return (
    <ul className="divide-y divide-border">
      {lage.forslag.map((f) => (
        <Sakrad key={f.sak.id} forslag={f} val={lage.valen.get(f.sak.id)!} valen={lage.valen} lista={lage.lista} sparar={plan.sparar} onValen={plan.setValen} />
      ))}
    </ul>
  )
}

/** Foten: vem som bär vad, det som är kvar att svara på och knappen. */
export function Packplanfot({ plan, namn, knapp, onSpara, onStang }: { plan: Packplan; /** Turens namn. */ namn: string; /** Knappens text när en enda sak fyller en rad. */ knapp?: string; onSpara: () => void; onStang: () => void }) {
  const { lage } = plan
  const klar = lage.lage === 'klar' ? lage : null
  const attValja = klar?.forslag.filter((f) => klar.valen.get(f.sak.id)?.mal === null) ?? []
  const andrade = klar?.forslag.filter((f) => harAndring(f, klar.valen.get(f.sak.id)!)) ?? []
  const antal = andrade.length
  // Är saken redan med ändras bara antalet eller vem som bär den, och inget läggs till.
  const redanMed = andrade.filter((f) => klar?.valen.get(f.sak.id)?.mal?.typ === 'finns').length
  const spara = antal > 0 && redanMed === antal ? (antal === 1 ? 'Spara ändringen' : 'Spara ändringarna') : redanMed > 0 ? `Spara i ${namn}` : knapp ? knapp : antal > 0 ? `Lägg till ${sakerText(antal)} i ${namn}` : `Lägg till i ${namn}`
  const alltMed = klar !== null && antal === 0 && attValja.length === 0
  const vemBar = klar ? vemBarText(klar.forslag, klar.valen, klar.lista) : ''
  return (
    <div className="space-y-3">
      {plan.fel && (
        <p role="alert" className="text-sm text-destructive">
          {plan.fel}
        </p>
      )}
      <p aria-live="polite" className="text-sm break-words text-muted-foreground empty:hidden">
        {attValja.length > 0 ? <span className="font-medium text-accent-strong">Välj rad för {attValja.length === 1 ? listnamn(attValja[0].sak) : sakerText(attValja.length)}.</span> : alltMed ? `Allt är redan med i ${namn}.` : hallIhop(vemBar)}
      </p>
      {alltMed ? (
        <Button variant="outline" className="w-full" onClick={onStang}>
          Klar
        </Button>
      ) : (
        <Button className="w-full" disabled={plan.sparar || klar === null || attValja.length > 0} onClick={onSpara}>
          <span className="truncate">{plan.sparar ? 'Sparar …' : spara}</span>
        </Button>
      )}
    </div>
  )
}

function Sakrad({ forslag: f, val, valen, lista, sparar, onValen }: { forslag: Sakforslag; val: Val; valen: Valen; lista: Turlista; sparar: boolean; onValen: (valen: Valen) => void }) {
  const id = useId()
  const { sak, finns } = f
  const namn = listnamn(sak)
  const version = versionUtanGas(sak)
  // Gasen och hela patronen är olika tal, så båda står här. Annars vikten per styck när man tar med flera.
  const styckvikt = patrontext(sak) ?? (val.antal > 1 && sak.vikt_g !== null ? `${formateraVikt(sak.vikt_g)} per ${arPar(sak.underkategori) ? 'par' : 'styck'}` : null)
  // Måste man välja står valen kvar medan man ändrar sig.
  const [vill, setOppen] = useState(val.mal === null)
  const oppen = vill || val.mal === null
  const [maste] = useState(val.mal === null)
  const lediga = ledigaRader(f, valen)
  // Ligger alla mina redan med finns inga fler att lägga på en egen rad. Antalet på raden går ändå att höja.
  const allaMed = finns !== null && sak.antal <= f.antalMed
  const mal: Mal[] = [...(finns ? [{ typ: 'finns' as const, radId: finns.id }] : []), ...lediga.map((t) => ({ typ: 'fyll' as const, radId: t.rad.id })), ...(allaMed ? [] : [{ typ: 'ny' as const }])]
  const andra = mal.filter((m) => nyckelFor(m) !== nyckelFor(val.mal))
  const radFor = (m: Mal | null): PackradRad | null => (m === null || m.typ === 'ny' ? null : m.typ === 'finns' ? finns : (f.passar.find((t) => t.rad.id === m.radId)?.rad ?? null))
  const rad = radFor(val.mal)
  const valj = (m: Mal) => onValen(medMal(valen, f, m, lista))
  const andraVal = (andring: Partial<Omit<Val, 'mal'>>) => onValen(medVal(valen, f, andring, lista))
  const namnFor = (d: string) => (d === lista.mittId ? 'Du' : (lista.deltagare.find((x) => x.id === d)?.namn ?? 'Någon'))
  const flera = val.antal > 1

  // På en rad alla har var sin av väljer var och en sin egen, så där finns varken bärare eller antal att välja.
  const fastRad = rad?.alla ?? false
  const ensam = lista.deltagare.length <= 1
  const hemma = val.mal?.typ === 'ny' ? sak.antal - val.antal - f.antalMed : 0

  return (
    <li className="space-y-3 py-5 first:pt-1">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={`${id}-namn`} className="min-w-0 text-lg leading-snug break-words">
          {hallIhop(namn)}
          {version && <span className="block text-sm font-normal text-muted-foreground">{version}</span>}
          {styckvikt && <span className="block text-sm font-normal text-muted-foreground">{hallIhop(styckvikt)}</span>}
        </h3>
        <p className="shrink-0 tabular-nums">{sak.vikt_g === null ? <span className="text-sm text-muted-foreground">Ingen vikt</span> : formateraVikt(val.antal * sak.vikt_g)}</p>
      </div>

      {oppen ? (
        <div role="radiogroup" aria-labelledby={`${id}-namn ${id}-fraga`} className={cn('space-y-2 rounded-ruta border-[1.5px] p-3', val.mal === null ? 'border-dashed border-accent' : 'border-border')}>
          <p id={`${id}-fraga`} className={cn('font-medium', val.mal === null && 'text-accent-strong')}>
            {!maste ? 'Vilken rad ska den ligga på?' : lediga.length > 1 ? `${lediga.length} öppna rader passar. Välj en.` : lediga.length === 1 ? 'En öppen rad kan passa. Ska saken ligga där?' : 'Raden som kunde passa har fått en annan sak.'}
          </p>
          {mal.map((m) => (
            <label key={nyckelFor(m)} className={VALRAD}>
              <input
                type="radio"
                name={`${id}-rad`}
                className="size-5 shrink-0 accent-primary"
                disabled={sparar}
                // Knappen som öppnade valen är borta, så fokus går till det som gäller nu.
                autoFocus={!maste && nyckelFor(m) === nyckelFor(val.mal)}
                checked={nyckelFor(m) === nyckelFor(val.mal)}
                onChange={() => valj(m)}
              />
              <span className="min-w-0">
                <span className="block font-medium break-words">{radFor(m)?.namn ?? 'En egen rad'}</span>
                <span className="block text-sm text-muted-foreground">{radtext(m, radFor(m))}</span>
              </span>
            </label>
          ))}
        </div>
      ) : (
        <div>
          <p className={cn('flex gap-2', rad ? 'rounded-ruta bg-primary-soft px-3 py-2.5 text-primary' : 'text-muted-foreground')}>
            {rad && <Check className="mt-0.5 size-5 shrink-0" aria-hidden />}
            <span className="min-w-0 break-words">
              {val.mal?.typ === 'fyll' && rad && (
                <>
                  Fyller {rad.bars_av === lista.mittId ? 'din rad' : 'den öppna raden'} <strong>{rad.namn}</strong>
                  {rad.alla && ', som alla har var sin av'}
                </>
              )}
              {val.mal?.typ === 'finns' && rad && (
                <>
                  Finns redan i packlistan
                  {rad.alla ? (
                    <>
                      , på raden <strong>{rad.namn}</strong>.
                    </>
                  ) : (
                    `${rad.antal > 1 ? `, ${rad.antal} st` : ''}. ${rad.bars_av === null ? 'Ingen' : namnFor(rad.bars_av)} bär ${rad.antal > 1 ? 'dem' : 'den'}${rad.bars_av === null ? ' än' : ''}.`
                  )}
                  {f.antalMed > rad.antal && ` ${f.antalMed - rad.antal} till ligger på en annan rad.`}
                </>
              )}
              {val.mal?.typ === 'ny' && (val.vem === ALLA ? `Ny rad, ${behovsnamn([sak])[0]}. Alla har var sin, och de andra väljer sina egna.` : `Ny rad under ${kategoriFor(sak.kategori).etikett}.`)}
              {hemma > 0 && ` ${hemma} blir kvar hemma.`}
            </span>
          </p>
          {andra.length === 1 && (
            <button type="button" disabled={sparar} onClick={() => valj(andra[0])} className={cn(textlankStil, 'max-w-full text-left text-sm')}>
              <span className="min-w-0 wrap-anywhere">
                {andra[0].typ === 'ny' ? (finns ? 'Lägg till fler på en egen rad' : 'Lägg som egen rad i stället') : andra[0].typ === 'fyll' ? `Fyll ${radFor(andra[0])?.namn} i stället` : 'Låt den ligga där den finns'}
                <span className="sr-only">, {namn}</span>
              </span>
            </button>
          )}
          {andra.length > 1 && (
            <button type="button" disabled={sparar} onClick={() => setOppen(true)} className={cn(textlankStil, 'text-left text-sm')}>
              Välj en annan rad
              <span className="sr-only"> för {namn}</span>
            </button>
          )}
        </div>
      )}

      {f.hosAndra && <p className="text-sm break-words text-muted-foreground">{namnFor(f.hosAndra.bars_av!)} har också {f.hosAndra.namn} med sig.</p>}

      {val.mal !== null && !fastRad && (
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          {!ensam && (
            <div className="min-w-40 flex-1 space-y-1">
              <label htmlFor={`${id}-vem`} className="block text-sm font-medium">
                {flera ? 'Vem tar med dem?' : 'Vem tar med den?'}
                <span className="sr-only"> {namn}</span>
              </label>
              <Select id={`${id}-vem`} value={val.vem} disabled={sparar} onChange={(e) => andraVal({ vem: e.target.value })}>
                {/* Jag först, sedan de andra i turens ordning. */}
                {[...lista.deltagare]
                  .sort((a, b) => Number(b.id === lista.mittId) - Number(a.id === lista.mittId))
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {namnFor(d.id)}
                    </option>
                  ))}
                {val.mal.typ === 'ny' && <option value={ALLA}>Alla har var sin</option>}
                <option value={INGEN}>Ingen än</option>
              </Select>
            </div>
          )}
          <div className="space-y-1">
            <p id={`${id}-antal`} className="text-sm font-medium">
              Antal{sak.antal > 1 && <span className="font-normal text-muted-foreground">, du har {sak.antal}</span>}
            </p>
            <Antalsfalt labelledby={`${id}-antal`} namn={namn} antal={val.antal} max={MAX_PACKANTAL} disabled={sparar} onAntal={(antal) => andraVal({ antal })} />
          </div>
          {!ensam && val.mal.typ === 'ny' && val.vem !== ALLA && val.vem !== INGEN && (
            <label className="flex min-h-11 w-full cursor-pointer items-center gap-3">
              <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={val.gemensam} disabled={sparar} onChange={(e) => andraVal({ gemensam: e.target.checked })} />
              <span className="text-sm">
                <span className="font-medium">Gemensam.</span> <span className="text-muted-foreground">Hela gruppen använder {flera ? 'dem' : 'den'}.</span>
                <span className="sr-only"> {namn}</span>
              </span>
            </label>
          )}
        </div>
      )}
    </li>
  )
}

/** Vad ett val innebär, under radens namn. */
function radtext(mal: Mal, rad: PackradRad | null): string {
  if (mal.typ === 'ny' || !rad) return 'Läggs till utöver det som redan står i listan'
  if (mal.typ === 'finns') return 'Där ligger den nu'
  if (rad.alla) return 'Alla har var sin, och du har inte valt din än'
  return rad.bars_av ? 'Din rad, utan vald sak' : 'Öppen, ingen bär den än'
}
