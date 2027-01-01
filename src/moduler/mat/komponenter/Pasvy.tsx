import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Katalogbild } from '@/components/app/Katalogbild'
import { Ikon } from '@/components/ikoner/Ikon'
import { JamforKnapp, paseTillSak } from '@/moduler/jamfor'
import { LaggISkafferi } from '@/moduler/mat/komponenter/LaggISkafferi'
import { Bricka } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { DetaljVy, FinnsHos } from '@/components/ui/detaljvy'
import { Specrutor } from '@/components/ui/specrutor'
import { laggISkafferi, sattFavorit, type Skafferi } from '@/moduler/mat/hookar/useSkafferi'
import { finnsHos } from '@/lib/detaljvy'
import { formateraVikt } from '@/lib/viktformat'
import { PASBILD } from '@/lib/kategoribilder'
import { formateraKcal, namnUnder, svensktNamn, kcalPer100g, pasnamn, TILLAGNING } from '@/moduler/mat/logik/mat'
import { allergentext, KATALOGMALTIDER, kostetiketter, naringstabell, pristext, spartext } from '@/moduler/mat/logik/matkatalog'
import { manadOchAr, sorteraSkafferi, SKAFFERISTATUS_TEXT, skafferistatus } from '@/moduler/mat/logik/skafferi'
import { laddfelText } from '@/lib/texter'
import { lokaltDatum } from '@/moduler/turer'
import type { Matprodukt } from '@/lib/typer'
import { FavoritKnapp } from '@/components/ui/favoritKnapp'
import { cn } from '@/lib/utils'
import { textlankStil } from '@/components/ui/knappStil'

const lankKlass = cn(textlankStil, 'text-sm')

/**
 * Detaljvyn för en påse: måltiden och kosten som brickor, märket, energi, vikt, kcal per 100 g och protein som
 * nyckeltal, skafferiet, tillagningen, näringen, allergenerna, priset och källan (Finns hos). Lägg i skafferiet och Favorit står
 * i foten.
 */
export function Pasvy({
  pase,
  skafferi,
  laddaOm,
  onByt,
  onStang,
}: {
  pase: Matprodukt
  skafferi: Skafferi | null | 'fel'
  laddaOm: () => Promise<void>
  onByt: (id: string) => void
  onStang: () => void
}) {
  const iSkafferiet = useLocation().pathname.startsWith('/matplanering/skafferi')
  const egna = skafferi && skafferi !== 'fel' ? skafferi : null
  // Samma påse med olika bäst före är egna rader, den som går ut först överst.
  const rader = sorteraSkafferi(egna?.rader.filter((r) => r.matprodukt_id === pase.id) ?? [], () => '')
  const antalHemma = rader.reduce((s, r) => s + r.antal, 0)
  const per100 = kcalPer100g(pase.kcal, pase.vikt_torr_g)
  const pris = pristext(pase)
  const spar = spartext(pase)
  const maltid = KATALOGMALTIDER.find((m) => m.nyckel === pase.maltid)!.etikett

  const rutor = [
    { etikett: 'Portioner', varde: String(pase.portioner) },
    ...(pase.torkning ? [{ etikett: 'Torkning', varde: pase.torkning === 'frystorkad' ? 'Frystorkad' : 'Lufttorkad' }] : []),
    ...(pase.tillagning_vatten
      ? [{ etikett: 'Tillagning', varde: [TILLAGNING[pase.tillagning_vatten], pase.tillagning_min ? `${pase.tillagning_min} min` : ''].filter(Boolean).join(', ') }]
      : []),
    ...(pase.vatten_ml && pase.tillagning_vatten !== 'inget' ? [{ etikett: 'Vatten', varde: `${pase.vatten_ml} ml` }] : []),
  ]
  const nyckeltal = [
    { etikett: 'Energi', varde: formateraKcal(pase.kcal) },
    { etikett: 'Vikt', varde: formateraVikt(pase.vikt_torr_g) },
    ...(per100 !== null ? [{ etikett: 'Per 100 g', varde: `${per100} kcal` }] : []),
    ...(pase.protein_g !== null ? [{ etikett: 'Protein', varde: `${pase.protein_g.toLocaleString('sv-SE')} g` }] : []),
  ]

  return (
    <DetaljVy
      id={pase.id}
      rubrik={svensktNamn(pase)}
      onByt={onByt}
      onStang={onStang}
      bilder={PASBILD ? [<Katalogbild key="bild" namn={PASBILD} />] : []}
      ikon={<Ikon namn="matpase" storlek={96} />}
      brickor={
        <>
          <Bricka>{maltid}</Bricka>
          {kostetiketter(pase).map((e) => (
            <Bricka key={e}>{e}</Bricka>
          ))}
        </>
      }
      undertitel={[pase.marke, namnUnder(pase)].filter(Boolean).join(', ')}
      nyckeltal={nyckeltal}
      fot={<Pasfot key={pase.id} pase={pase} skafferi={skafferi} laddaOm={laddaOm} />}
    >
      {(rader.length > 0 || skafferi === 'fel') && (
        <div className="space-y-1">
          {rader.length > 0 && (
            <p className="flex flex-wrap items-center gap-x-3 text-sm">
              <Bricka ton="hjortron" className="text-sm">
                Du har {antalHemma} hemma
              </Bricka>
              {/* I skafferiet står man redan där. */}
              {!iSkafferiet && (
                <Link to="/matplanering/skafferi" className={lankKlass}>
                  Visa i skafferiet
                </Link>
              )}
            </p>
          )}
          {rader.map((r) => {
            const flera = rader.length > 1
            if (!r.bast_fore && !flera) return null
            const status = skafferistatus(r.bast_fore, lokaltDatum())
            return (
              <p key={r.id} className={cn('text-sm', status === 'gatt_ut' ? 'font-medium text-accent-strong' : 'text-muted-foreground')}>
                {flera && `${r.antal} st, `}
                {r.bast_fore ? `${flera ? 'bäst' : 'Bäst'} före ${manadOchAr(r.bast_fore)}` : 'utan datum'}
                {status && `. ${SKAFFERISTATUS_TEXT[status]}`}
              </p>
            )
          })}
          {skafferi === 'fel' && <p className="text-sm text-destructive">{laddfelText('ditt skafferi')}</p>}
        </div>
      )}

      <Specrutor rader={rutor} />

      <table className="w-full text-sm tabular-nums">
        <caption className="mb-2 text-left font-heading text-lg font-semibold">Näring</caption>
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            <th scope="col" className="py-1.5 text-left font-normal">
              <span className="sr-only">Näringsämne</span>
            </th>
            <th scope="col" className="py-1.5 text-right font-normal">
              Per påse
            </th>
            <th scope="col" className="py-1.5 text-right font-normal">
              Per 100 g
            </th>
          </tr>
        </thead>
        <tbody>
          {naringstabell(pase).map((r) => (
            <tr key={r.etikett} className="border-b border-border last:border-0">
              <th scope="row" className="py-1.5 text-left font-medium">
                {r.etikett}
              </th>
              <td className="py-1.5 text-right">
                <Varde text={r.perPase} />
              </td>
              <td className="py-1.5 text-right">
                <Varde text={r.per100g} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="space-y-2 text-sm">
        <div>
          <dt className="font-medium">Allergener</dt>
          <dd className="text-muted-foreground">{allergentext(pase)}</dd>
        </div>
        {spar && (
          <div>
            <dt className="font-medium">Kan innehålla spår av</dt>
            <dd className="text-muted-foreground">{spar}</dd>
          </div>
        )}
        {pris && (
          <div>
            <dt className="font-medium">Pris</dt>
            <dd className="text-muted-foreground">
              {pris}. {pase.pris_kalla ? 'Pris enligt butiken.' : 'Pris enligt tillverkaren.'}
            </dd>
          </div>
        )}
      </dl>

      <FinnsHos
        lankar={finnsHos([
          { url: pase.kalla, typ: 'tillverkare' },
          { url: pase.pris_kalla, typ: 'butik' },
        ])}
      />

    </DetaljVy>
  )
}

/** Foten för en påse: Lägg i skafferiet (som fäller ut ett litet formulär) och Favorit. Börjar om när påsen byts. */
function Pasfot({ pase, skafferi, laddaOm }: { pase: Matprodukt; skafferi: Skafferi | null | 'fel'; laddaOm: () => Promise<void> }) {
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState(false)
  const [laggTill, setLaggTill] = useState(false)
  const egna = skafferi && skafferi !== 'fel' ? skafferi : null
  const favorit = !!egna?.favoriter.has(pase.id)

  async function gor(handling: () => Promise<boolean>) {
    setSparar(true)
    setFel(false)
    const ok = await handling()
    if (ok) await laddaOm()
    setSparar(false)
    setFel(!ok)
  }

  return (
    <div className="space-y-2">
      {fel && (
        <p role="alert" className="text-sm text-destructive">
          Det gick inte att spara. Kontrollera uppkopplingen och försök igen.
        </p>
      )}
      {laggTill && egna && (
        <LaggISkafferi
          namn={pasnamn(pase)}
          hemma={egna.rader.reduce((s, r) => s + (r.matprodukt_id === pase.id ? r.antal : 0), 0)}
          onSpara={async (antal, bastFore) => {
            const ny = await laggISkafferi(pase.id, egna.rader, antal, bastFore)
            if (ny) await laddaOm()
            return ny
          }}
          onKlar={() => {
            setLaggTill(false)
            // Knappen kommer tillbaka när formuläret stängs, och får fokus igen.
            requestAnimationFrame(() => document.getElementById(`lagg-i-skafferiet-${pase.id}`)?.focus())
          }}
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        {!laggTill && (
          <Button id={`lagg-i-skafferiet-${pase.id}`} className="flex-1 sm:flex-none" disabled={sparar || !egna} onClick={() => setLaggTill(true)}>
            <Plus className="size-4" aria-hidden />
            Lägg i skafferiet
          </Button>
        )}
        <JamforKnapp vy="pase" sak={paseTillSak(pase)} />
        <FavoritKnapp medText favorit={favorit} namn={pasnamn(pase)} disabled={sparar || !egna} onVaxla={() => gor(() => sattFavorit(pase.id, !favorit))} />
      </div>
    </div>
  )
}

/** Ett värde i näringstabellen. Ett streck betyder att värdet saknas, och läses så av skärmläsare. */
function Varde({ text }: { text: string }) {
  if (text !== '–') return text
  return (
    <>
      <span aria-hidden>–</span>
      <span className="sr-only">Saknas</span>
    </>
  )
}
