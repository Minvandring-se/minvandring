import { useId, useState } from 'react'
import { ArrowUpDown } from 'lucide-react'
import { IkonKnapp } from '@/components/ui/ikonKnapp'
import { Forslagsfalt } from '@/moduler/turer/komponenter/Forslagsfalt'
import { kmText } from '@/moduler/turer/logik/etapper'
import { stallforslag, type Ledstallen, type Ledstracka } from '@/moduler/turer/logik/strackor'

type Ande = 'fran' | 'till'
type Andar = Record<Ande, string | null>

const FALT = [
  { ande: 'fran', namn: 'Från', exempel: 'Till exempel Kvikkjokk' },
  { ande: 'till', namn: 'Till', exempel: 'Till exempel Saltoluokta' },
] as const

const motsatt = (a: Ande): Ande => (a === 'fran' ? 'till' : 'fran')

/**
 * Från och Till i Ny tur: två stugor eller orter på samma led. När den ena är vald visar den andra vart man kan gå och
 * hur långt det är. Är en led redan vald står dess ändar i fälten, och då går det att ändra dem. Den som använder
 * komponenten byter led och ändar när onValj anropas, och glömmer dem vid onRensa.
 */
export function FranTill({ fil, led, andar, onValj, onRensa }: { fil: Ledstallen; led: string | null; andar: { fran: string; till: string } | null; onValj: (s: Ledstracka & { till: string }) => void; onRensa: () => void }) {
  const id = useId()
  const [halvt, setHalvt] = useState<Andar>({ fran: null, till: null })
  // Det man håller på att skriva. Annars står det valda i fältet.
  const [skriver, setSkriver] = useState<{ ande: Ande; text: string } | null>(null)
  const vald: Andar = andar ?? halvt
  const text = (a: Ande) => (skriver?.ande === a ? skriver.text : (vald[a] ?? ''))
  const forslagFor = (a: Ande) => {
    // Fältet får fokus med det valda markerat, och då visas allt man kan byta till.
    const t = text(a) === vald[a] ? '' : text(a)
    return stallforslag(fil, t, vald[motsatt(a)], led)
  }

  function valj(a: Ande, f: ReturnType<typeof stallforslag>[number]) {
    setSkriver(null)
    if (f.andra) {
      const ny = { [a]: f.ort, [motsatt(a)]: f.andra.ort } as Record<Ande, string>
      setHalvt({ fran: null, till: null })
      return onValj({ led: f.leder[0], ...ny, km: f.andra.km })
    }
    setHalvt({ fran: null, till: null, [a]: f.ort })
    if (andar) onRensa()
  }

  function skriv(a: Ande, t: string) {
    // Tömmer man det ena fältet är det fritt att välja igen, också från en annan led.
    if (t === '') {
      const kvar: Andar = { ...vald, [a]: null }
      setSkriver(null)
      setHalvt(kvar)
      if (andar) onRensa()
      return
    }
    setSkriver({ ande: a, text: t })
  }

  function vand() {
    setSkriver(null)
    if (andar && led) return onValj({ led, fran: andar.till, till: andar.fran, km: null })
    setHalvt({ fran: halvt.till, till: halvt.fran })
  }

  const ingen = skriver && skriver.text.trim().length > 1 && skriver.text !== vald[skriver.ande] && forslagFor(skriver.ande).length === 0 ? skriver.ande : null
  const andra = ingen && vald[motsatt(ingen)]
  return (
    <div className="space-y-2">
      <div className="flex items-center rounded-ruta border-[1.5px] border-kontroll bg-background pr-1.5">
        <div className="min-w-0 flex-1 divide-y divide-border">
          {FALT.map(({ ande, namn, exempel }, i) => (
            <div key={ande} className="relative flex items-center gap-3 pl-4 has-focus-visible:rounded-knapp has-focus-visible:outline-2 has-focus-visible:outline-ring">
              {/* Leden mellan ställena: en ring där man börjar, streckad linje och en prick där man slutar. */}
              <span className="relative flex w-3 shrink-0 self-stretch" aria-hidden>
                <span className={`absolute left-1/2 h-1/2 -translate-x-1/2 border-l-2 border-dashed border-accent ${i === 0 ? 'bottom-0' : 'top-0'}`} />
                <span className={`relative my-auto size-3 rounded-full border-[3px] border-primary ${i === 0 ? 'bg-background' : 'bg-primary'}`} />
              </span>
              <label htmlFor={`${id}-${ande}`} className="w-9 shrink-0 text-sm text-muted-foreground">
                {namn}
              </label>
              <Forslagsfalt
                id={`${id}-${ande}`}
                ram="min-w-0 flex-1"
                className="h-14 border-0 bg-transparent px-0 text-[17px] font-semibold placeholder:font-normal focus-visible:outline-none"
                placeholder={exempel}
                varde={text(ande)}
                valjForsta={skriver?.ande === ande}
                forslag={forslagFor(ande).map((f) => ({
                  ...f,
                  nyckel: `${f.ort} ${f.leder[0]}`,
                  under: f.leder.length > 2 ? `${f.leder[0]} och ${f.leder.length - 1} leder till` : f.leder.join(' och '),
                  ...(f.andra && { hoger: kmText(Math.round(f.andra.km)) }),
                }))}
                onAndra={(t) => skriv(ande, t)}
                onValj={(f) => valj(ande, f)}
              />
            </div>
          ))}
        </div>
        <IkonKnapp etikett="Byt håll" onClick={vand}>
          <ArrowUpDown className="size-5" aria-hidden />
        </IkonKnapp>
      </div>
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {ingen && (andra ? `Vi hittar ingen led mellan ${andra} och "${skriver?.text.trim()}". Töm det andra fältet om ni vill börja om.` : `Vi hittar inget ställe längs lederna som heter "${skriver?.text.trim()}".`)}
      </p>
    </div>
  )
}
