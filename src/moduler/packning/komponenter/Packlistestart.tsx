import { ChevronRight, Plus } from 'lucide-react'
import { useId, useState } from 'react'
import { Laddar, Skelett } from '@/components/app/Laddar'
import { Laddfel } from '@/components/app/Laddfel'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { laggTillNyaRader, laggTillPackrader } from '@/moduler/packning/hookar/usePacklista'
import { anvandPackmall, usePackmallar } from '@/moduler/packning/hookar/usePackmallar'
import { mallSomGruppensLista, mallvem, radnamn, sakerText, sammanfatta, type Packmall } from '@/moduler/packning/logik/packmallar'
import { STARTMALLAR, antalSaker, startmallTillPackrader, type Startmall } from '@/moduler/packning/logik/startmallar'
import { KATEGORIER, formateraVikt } from '@/moduler/utrustning'

type Vald = { egen: Packmall } | { start: Startmall }

/**
 * Den tomma packlistan för den som äger turen: vilken packlista vill du utgå från? En av ens egna, en av MinVandrings
 * eller en tom. Man ser vad som ligger i listan innan den läggs i turen.
 */
export function Packlistestart({ turId, mittId, flera, onKlar, onTom }: { turId: string; mittId: string | null; flera: boolean; onKlar: (fel: string | null) => Promise<void>; onTom: () => void }) {
  const { lage, laddaOm } = usePackmallar()
  const [vald, setVald] = useState<Vald | null>(null)
  const egna = lage.lage === 'klar' ? lage.mallar.filter((m) => m.packmallrader.length > 0) : []
  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="space-y-1">
        <h3 className="text-xl">Vad vill du utgå från?</h3>
        <p className="text-sm text-muted-foreground">
          {flera ? 'Listan blir gruppens. Var och en väljer sina egna saker på den.' : 'Bjuder du in fler blir listan gruppens, och var och en väljer sina egna saker på den.'}
        </p>
      </div>
      {lage.lage === 'laddar' && (
        <Laddar text="Hämtar dina packlistor">
          <Skelett className="h-32 rounded-lg" />
        </Laddar>
      )}
      {lage.lage === 'fel' && <Laddfel vad="dina packlistor" onForsokIgen={laddaOm} />}
      {egna.length > 0 && (
        <Listor
          rubrik="Dina packlistor"
          listor={egna.map((m) => {
            const s = sammanfatta(m.packmallrader)
            return { id: m.id, namn: m.namn, text: `${sakerText(s.saker)}${s.basvikt_g > 0 ? `, basvikt ${formateraVikt(s.basvikt_g)}` : ''}`, onValj: () => setVald({ egen: m }) }
          })}
        />
      )}
      <Listor rubrik="MinVandrings packlistor" listor={STARTMALLAR.map((m) => ({ id: m.id, namn: m.namn, text: m.beskrivning, onValj: () => setVald({ start: m }) }))} />
      <Button variant="outline" className="w-full" onClick={onTom}>
        <Plus className="size-4 text-hjortron-ikon" aria-hidden />
        Börja tomt och lägg till själv
      </Button>
      {vald && <Forhandsvisning vald={vald} turId={turId} mittId={mittId} onKlar={onKlar} onStang={() => setVald(null)} />}
    </div>
  )
}

function Listor({ rubrik, listor }: { rubrik: string; listor: { id: string; namn: string; text: string; onValj: () => void }[] }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="space-y-2">
      <h4 id={id} className="font-sans text-sm font-semibold">
        {rubrik}
      </h4>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
        {listor.map((l) => (
          <li key={l.id}>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={l.onValj}
              className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-medium break-words">{l.namn}</span>
                <span className="block text-sm text-muted-foreground">{l.text}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Det som ligger i listan, per kategori, och knappen som lägger den i turen. */
function Forhandsvisning({ vald, turId, mittId, onKlar, onStang }: { vald: Vald; turId: string; mittId: string | null; onKlar: (fel: string | null) => Promise<void>; onStang: () => void }) {
  const id = useId()
  const [forAlla, setForAlla] = useState(true)
  const [sparar, setSparar] = useState(false)
  const [fel, setFel] = useState(false)
  const egen = 'egen' in vald ? vald.egen : null
  const namn = egen ? egen.namn : 'start' in vald ? vald.start.namn : ''
  const harEgna = !!egen?.packmallrader.some((r) => mallvem(r) === 'jag')
  const rader = egen
    ? [...egen.packmallrader].sort((a, b) => a.sortering - b.sortering).map((r) => ({ kategori: r.kategori, namn: radnamn(r), antal: r.antal, gemensam: r.gemensam }))
    : 'start' in vald
      ? vald.start.rader.map((r) => ({ kategori: r.kategori as string, namn: r.namn, antal: r.antal ?? 1, gemensam: r.vem === 'gemensam' }))
      : []
  const antal = egen ? sammanfatta(egen.packmallrader).saker : 'start' in vald ? antalSaker(vald.start) : 0

  async function anvand() {
    setFel(false)
    setSparar(true)
    let svar: 'ok' | 'fel' | 'utan-modell'
    if ('start' in vald) svar = (await laggTillPackrader(startmallTillPackrader(vald.start, turId))) ? 'ok' : 'fel'
    else if (harEgna && forAlla && mittId) svar = await laggTillNyaRader(mallSomGruppensLista(vald.egen.packmallrader, turId, mittId))
    else svar = (await anvandPackmall(vald.egen.id, turId)) === null ? 'fel' : 'ok'
    setSparar(false)
    if (svar === 'fel') return setFel(true)
    await onKlar(svar === 'utan-modell' ? 'Listan ligger i turen, men dina egna saker sparades inte på raderna. Tryck på Välj din.' : null)
  }

  return (
    <Panel
      etikett={namn}
      onStang={onStang}
      rubrik={
        <div>
          <h2 className="text-2xl break-words">{namn}</h2>
          <p className="text-sm text-muted-foreground">{sakerText(antal)}</p>
        </div>
      }
      fot={
        <div className="space-y-3">
          {fel && (
            <p role="alert" className="text-sm text-destructive">
              Det gick inte att lägga in listan. Kontrollera uppkopplingen och försök igen.
            </p>
          )}
          <Button className="w-full sm:w-auto" disabled={sparar} onClick={() => void anvand()}>
            {sparar ? 'Lägger in …' : 'Utgå från listan'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {harEgna && (
          <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md bg-muted p-3">
            <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-primary" checked={forAlla} aria-describedby={`${id}-hjalp`} onChange={(e) => setForAlla(e.target.checked)} />
            <span>
              <span className="block text-sm font-medium">Gör den till mall för hela gruppen</span>
              <span id={`${id}-hjalp`} className="block text-sm text-muted-foreground">
                {forAlla ? 'Alla får samma sorters saker att fylla i, till exempel Sovsäck. Dina egna är redan valda hos dig.' : 'Dina saker läggs bara på dig. De andra får bara det som är gemensamt eller som alla har var sin av.'}
              </span>
            </span>
          </label>
        )}
        {'start' in vald && <p className="text-sm text-muted-foreground">Var och en väljer sina egna saker. Det gemensamma bär ingen förrän någon tar det.</p>}
        {KATEGORIER.map((k) => {
          const i = rader.filter((r) => r.kategori === k.nyckel)
          return (
            i.length > 0 && (
              <section key={k.nyckel} aria-label={k.etikett}>
                <h3 className="font-sans text-sm font-semibold text-primary">{k.etikett}</h3>
                <ul className="divide-y divide-border">
                  {i.map((r, n) => (
                    <li key={n} className="flex min-h-10 items-center justify-between gap-3 py-1.5">
                      <span className="min-w-0 break-words">
                        {r.antal > 1 && `${r.antal} × `}
                        {r.namn}
                      </span>
                      {r.gemensam && <span className="shrink-0 text-sm text-muted-foreground">Gemensam</span>}
                    </li>
                  ))}
                </ul>
              </section>
            )
          )
        })}
      </div>
    </Panel>
  )
}
