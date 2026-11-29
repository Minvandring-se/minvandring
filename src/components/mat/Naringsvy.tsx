import { Star } from 'lucide-react'
import { useState } from 'react'
import { Ikon } from '@/components/ikoner/Ikon'
import { JamforKnapp } from '@/components/jamfor/JamforKnapp'
import { Bricka } from '@/components/ui/bricka'
import { Button } from '@/components/ui/button'
import { DetaljVy, FinnsHos } from '@/components/ui/detaljvy'
import { Nyckeltal } from '@/components/ui/nyckeltal'
import { useNaringsrader, type Naringsrad } from '@/hooks/useNaringskatalog'
import { useVarufavoriter } from '@/hooks/useVarufavoriter'
import { finnsHos } from '@/lib/detaljvy'
import { livsmedelTillSak, varaTillSak } from '@/lib/jamfor'
import { allergentext, kortForLivsmedel, kortForVara, kostbrickor, spartext } from '@/lib/matkatalog'
import { forpackningstext, kortbild, livsmedelsbild, naringForLivsmedel, naringForVara, naringsnyckeltal } from '@/lib/naringsvy'
import { KATEGORIETIKETT } from '@/lib/varukatalog'
import { cn } from '@/lib/utils'

const TILLSTAND = { torr: 'Torr', ra: 'Rå', tillagad: 'Tillagad' } as const

/** Bilden överst i vyn, i den större storleken. Dekor, eftersom namnet står i rubriken. */
function Bild({ namn }: { namn: string }) {
  return <img src={`/katalog/${namn}-960.webp`} srcSet={`/katalog/${namn}-480.webp 480w, /katalog/${namn}-960.webp 960w`} sizes="(min-width: 768px) 560px, 100vw" alt="" className="absolute inset-0 size-full object-cover" />
}

/**
 * Detaljvyn för en butiksvara eller ett livsmedel: bilden, kategorin och kosten som brickor, märket eller gruppen,
 * näringen per 100 g som nyckeltal, förpackningen, allergenerna och källan. Favorit är huvudknappen och Jämför har kant.
 * Raden hämtas när vyn öppnas. Medan nästa hämtas när man bläddrar står den förra kvar.
 */
export function Naringsvy({ del, id, onByt, onStang }: { del: 'varor' | 'livsmedel'; id: string; onByt: (id: string) => void; onStang: () => void }) {
  const hamtat = useNaringsrader(del, [id])
  const ny = Array.isArray(hamtat) ? hamtat[0] : null
  const [senast, setSenast] = useState<Naringsrad | null>(null)
  if (ny && ny !== senast) setSenast(ny)
  const visad = ny ?? (hamtat === null ? senast : null)

  if (!visad) {
    if (hamtat === null) return null
    return (
      <DetaljVy id={id} rubrik={del === 'varor' ? 'Varan finns inte' : 'Livsmedlet finns inte'} ikon={<Ikon namn="inkopslista" storlek={96} />} onByt={onByt} onStang={onStang}>
        <p className="text-muted-foreground">{hamtat === 'fel' ? 'Det gick inte att hämta uppgifterna. Kontrollera uppkopplingen och försök igen.' : 'Adressen kan vara fel, eller så har den tagits bort ur katalogen.'}</p>
      </DetaljVy>
    )
  }
  return visad.del === 'varor' ? <Varuvy rad={visad.rad} onByt={onByt} onStang={onStang} /> : <Livsmedelsvy rad={visad.rad} onByt={onByt} onStang={onStang} />
}

/** Näringen per 100 g som nyckeltal, fyra i en rad och resten i en rad till under. */
function Naring({ varden }: { varden: { etikett: string; varde: string }[] }) {
  if (varden.length <= 4) return null
  return <Nyckeltal varden={varden.slice(4)} tvaKolumnerIMobil className="-mt-5 border-t-0" />
}

function Fot({ del, id, sak }: { del: 'varor' | 'livsmedel'; id: string; sak: ReturnType<typeof varaTillSak> }) {
  const favoriter = useVarufavoriter()
  const favorit = favoriter.ar(del, id)
  return (
    <div className="space-y-2">
      {favoriter.fel && (
        <p role="alert" className="text-sm text-destructive">
          {favoriter.fel === 'hamta' ? 'Det gick inte att hämta dina favoriter.' : 'Det gick inte att spara favoriten.'} Kontrollera uppkopplingen och försök igen.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button className="flex-1 sm:flex-none" aria-pressed={favorit} disabled={!favoriter.laddad} onClick={() => void favoriter.vaxla(del, id)}>
          <Star className={cn('size-4', favorit && 'fill-hjortron-ikon text-hjortron-ikon')} aria-hidden />
          {favorit ? 'Favorit' : 'Spara som favorit'}
        </Button>
        <JamforKnapp sak={sak} />
      </div>
    </div>
  )
}

function Varuvy({ rad, onByt, onStang }: { rad: Extract<Naringsrad, { del: 'varor' }>['rad']; onByt: (id: string) => void; onStang: () => void }) {
  const nyckeltal = naringsnyckeltal(naringForVara(rad))
  const bild = kortbild('varor', rad.kategori)
  const spar = spartext(rad)
  const pris = rad.pris_sek_ca ? `Cirka ${Math.round(Number(rad.pris_sek_ca)).toLocaleString('sv-SE')} kr` : null
  return (
    <DetaljVy
      id={rad.id}
      rubrik={rad.namn}
      onByt={onByt}
      onStang={onStang}
      bilder={bild ? [<Bild key="bild" namn={bild} />] : []}
      ikon={<Ikon namn="inkopslista" storlek={96} />}
      brickor={
        <>
          <Bricka>{KATEGORIETIKETT[rad.kategori]}</Bricka>
          {kostbrickor(kortForVara(rad).kost).map((b) => (
            <Bricka key={b}>{b}</Bricka>
          ))}
          {rad.haller_utan_kyl && <Bricka>Håller utan kyl</Bricka>}
        </>
      }
      undertitel={rad.marke}
      nyckeltal={nyckeltal.slice(0, 4)}
      fot={<Fot key={rad.id} del="varor" id={rad.id} sak={varaTillSak(rad)} />}
    >
      <Naring varden={nyckeltal} />
      <dl className="space-y-2 text-sm">
        <div>
          <dt className="font-medium">Förpackning</dt>
          <dd className="text-muted-foreground">{forpackningstext(rad)}</dd>
        </div>
        {rad.tillagning && (
          <div>
            <dt className="font-medium">Tillagning</dt>
            <dd className="text-muted-foreground">{rad.tillagning}</dd>
          </div>
        )}
        <div>
          <dt className="font-medium">Allergener</dt>
          <dd className="text-muted-foreground">{allergentext(rad)}</dd>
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
            <dd className="text-muted-foreground">{pris}, enligt butiken.</dd>
          </div>
        )}
      </dl>
      <FinnsHos
        lankar={finnsHos([
          { url: rad.kalla, typ: 'butik' },
          { url: rad.pris_kalla, typ: 'butik' },
        ])}
      />
    </DetaljVy>
  )
}

function Livsmedelsvy({ rad, onByt, onStang }: { rad: Extract<Naringsrad, { del: 'livsmedel' }>['rad']; onByt: (id: string) => void; onStang: () => void }) {
  const nyckeltal = naringsnyckeltal(naringForLivsmedel(rad))
  const bild = livsmedelsbild(rad.grupp)
  const id = String(rad.nummer)
  return (
    <DetaljVy
      id={id}
      rubrik={rad.namn}
      onByt={onByt}
      onStang={onStang}
      bilder={bild ? [<Bild key="bild" namn={bild} />] : []}
      ikon={<Ikon namn="matplanering" storlek={96} />}
      brickor={
        <>
          {rad.grupp && <Bricka>{rad.grupp}</Bricka>}
          {kostbrickor(kortForLivsmedel(rad).kost).map((b) => (
            <Bricka key={b}>{b}</Bricka>
          ))}
        </>
      }
      undertitel={rad.tillstand ? TILLSTAND[rad.tillstand] : null}
      nyckeltal={nyckeltal.slice(0, 4)}
      fot={<Fot key={id} del="livsmedel" id={id} sak={livsmedelTillSak(rad)} />}
    >
      <Naring varden={nyckeltal} />
      <dl className="space-y-2 text-sm">
        <div>
          <dt className="font-medium">Allergener</dt>
          <dd className="text-muted-foreground">{allergentext(rad)}</dd>
        </div>
        <div>
          <dt className="font-medium">Källa</dt>
          <dd className="text-muted-foreground">Livsmedelsverkets livsmedelsdatabas (CC BY 4.0){rad.version ? `, version ${rad.version}` : ''}.</dd>
        </div>
      </dl>
    </DetaljVy>
  )
}
